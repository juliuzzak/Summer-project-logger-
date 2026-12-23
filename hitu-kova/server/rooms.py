#!/usr/bin/env python3
"""Hitų kova – rooms for "Kova telefonais" (phone battle, Kahoot style).

The TV or laptop (the "host") creates a room and shows a QR code. Up to 4 phones join the
room. This server only passes messages along: the game itself runs in the host's browser.

  host  --POST /api/room/ABCD/send-->  server  --event stream-->  all phones
  phone --POST /api/room/ABCD/send-->  server  --event stream-->  host

The event stream is "Server-Sent Events": a normal HTTP response that never ends, in which
the server writes one "data: {...}" line per message. Browsers read it with EventSource and
reconnect by themselves when a phone's network drops.

Only Python's standard library is used, so nothing has to be installed.

  python3 rooms.py                                  # listens on 127.0.0.1:8787 (behind Nginx)
  python3 rooms.py --port 8765 --static ..          # for testing: also serves the game files
"""
import argparse
import hmac
import json
import os
import queue
import random
import re
import secrets
import sys
import threading
import time
from http.server import HTTPServer, SimpleHTTPRequestHandler
from socketserver import ThreadingMixIn
from urllib.parse import parse_qs, urlsplit

MAX_PLAYERS = 4
MAX_ROOMS = 100
MAX_BODY = 4096            # bytes; game messages are tiny
HOST_GONE = 3 * 3600       # a room whose big screen has been away this long closes (ROOM in js/core.js is a minute shorter)
ROOM_MAX_AGE = 12 * 3600   # any other room closes after 12 hours ...
ROOM_QUIET = 3600          # ... but only once nothing has happened in it for an hour: a game being played never closes
HEARTBEAT = 15             # seconds; an idle stream gets a comment line so proxies keep it open
ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'   # no I and O: easy to read from a TV and to type
ROUTE = re.compile(r'^/api/room/([A-Z]{4})/(join|events|send|leave)$')

lock = threading.Lock()    # one lock for all rooms: a few phones never make this a bottleneck
rooms = {}


def same(a, b):
    """Compare secrets in constant time, so the answer time does not leak how much matched."""
    return isinstance(a, str) and isinstance(b, str) and hmac.compare_digest(a, b)


class Stream:
    """One open event stream. Messages wait in a queue until the stream's thread writes them."""

    def __init__(self):
        self.q = queue.Queue(maxsize=200)

    def put(self, msg):
        try:
            self.q.put_nowait(msg)
        except queue.Full:   # the client stopped reading: end the stream, it will reconnect
            self.end()

    def end(self):
        try:
            self.q.put_nowait(None)
        except queue.Full:
            pass


class Room:
    def __init__(self, code):
        self.code = code
        self.key = secrets.token_urlsafe(16)
        self.host = None        # Stream of the host, or None while it is offline
        self.backlog = []       # phone messages that arrived while the host was offline
        self.players = {}       # id -> {'name', 'key', 'stream', 'hits'}
        self.order = []         # ids in the order they joined (decides the colours)
        self.state = None       # the host's last message to the phones, replayed on (re)connect
        self.state_at = 0       # when it was sent: a phone that reconnects subtracts that from its countdown
        self.seq = 0
        self.created = self.touched = self.host_seen = time.time()   # host_seen: host last connected

    def roster(self):
        return {'type': 'roster', 'players': [
            {'id': p, 'name': self.players[p]['name'], 'online': self.players[p]['stream'] is not None}
            for p in self.order]}

    def to_host(self, msg):
        if self.host:
            self.host.put(msg)
        elif msg.get('type') == 'msg':
            self.backlog = (self.backlog + [msg])[-100:]

    def to_players(self, msg):
        for p in self.players.values():
            if p['stream']:
                p['stream'].put(msg)

    def expired(self, now):
        """Is this room over? Never while people are playing in it."""
        if self.host is None and now - self.host_seen > HOST_GONE:
            return True
        return now - self.created > ROOM_MAX_AGE and now - self.touched > ROOM_QUIET

    def drop(self, pid, msg=None):
        """Remove one phone from the room (it left, or the host removed it)."""
        p = self.players.pop(pid)
        self.order.remove(pid)
        if p['stream']:
            if msg:
                p['stream'].put(msg)
            p['stream'].end()
        self.to_host(self.roster())

    def close(self):
        """End the room: every phone is told, every open stream ends. The caller forgets the room."""
        self.to_players({'type': 'closed'})
        for p in self.players.values():
            if p['stream']:
                p['stream'].end()
        if self.host:
            self.host.end()


def new_code():
    for _ in range(1000):
        code = ''.join(random.choice(ALPHABET) for _ in range(4))
        if code not in rooms:
            return code
    raise RuntimeError('no free room code')


def clean_name(name):
    name = re.sub(r'[\x00-\x1f\x7f]', '', str(name or '')).strip()
    return name[:16] or 'Žaidėjas'


def sweep():
    """Every minute: forget rooms nobody uses any more."""
    while True:
        time.sleep(60)
        now = time.time()
        with lock:
            for code in list(rooms):
                if rooms[code].expired(now):
                    rooms[code].close()
                    del rooms[code]


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True          # one thread per connection; they end with the program
    allow_reuse_address = True


class Handler(SimpleHTTPRequestHandler):
    server_version = 'HituKova/1'
    static = None                  # folder with the game files, only with --static (for testing)

    # ---- small helpers ----
    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = -1
        if n < 0 or n > MAX_BODY:
            return None
        try:
            data = json.loads(self.rfile.read(n).decode('utf-8') or '{}') if n else {}
        except ValueError:
            return None
        return data if isinstance(data, dict) else None

    def log_message(self, fmt, *args):   # one short line per request, without the client address
        sys.stderr.write('%s %s\n' % (time.strftime('%H:%M:%S'), fmt % args))

    # ---- routing ----
    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == '/api/ping':
            return self.reply(200, {'ok': True, 'max': MAX_PLAYERS})
        m = ROUTE.match(url.path)
        if m and m.group(2) == 'events':
            return self.events(m.group(1), parse_qs(url.query))
        if url.path.startswith('/api/'):
            return self.reply(404, {'error': 'nežinomas adresas'})
        if self.static:
            return SimpleHTTPRequestHandler.do_GET(self)
        self.reply(404, {'error': 'čia tik žaidimo kambariai'})

    def do_HEAD(self):
        if self.static and not self.path.startswith('/api/'):
            return SimpleHTTPRequestHandler.do_HEAD(self)
        self.send_response(405)
        self.end_headers()

    def do_POST(self):
        url = urlsplit(self.path)
        data = self.body()
        if data is None:
            return self.reply(400, {'error': 'netinkama užklausa'})
        m = ROUTE.match(url.path)
        if url.path != '/api/room' and (not m or m.group(2) == 'events'):
            return self.reply(404, {'error': 'nežinomas adresas'})
        with lock:                                     # decide under the lock ...
            if url.path == '/api/room':
                status, obj = self.create(data)
            else:
                room = rooms.get(m.group(1))
                if not room:
                    status, obj = 404, {'error': 'tokio kambario nėra'}
                else:
                    room.touched = time.time()
                    status, obj = getattr(self, m.group(2))(room, data)
        self.reply(status, obj)                        # ... and write the answer after releasing it

    def translate_path(self, path):   # --static: serve files from that folder only
        path = urlsplit(path).path
        full = os.path.realpath(os.path.join(self.static, path.lstrip('/')))
        return full if full == self.static or full.startswith(self.static + os.sep) else self.static

    # ---- actions ----
    def create(self, data):
        """New room, or the same room again for a host that reloaded its page (same code + key)."""
        old = rooms.get(str(data.get('room', '')))
        if old and same(data.get('key'), old.key):
            old.touched = time.time()
            return 200, {'room': old.code, 'key': old.key, 'resumed': True}
        if len(rooms) >= MAX_ROOMS:
            return 503, {'error': 'per daug kambarių, pabandyk vėliau'}
        room = Room(new_code())
        rooms[room.code] = room
        return 200, {'room': room.code, 'key': room.key, 'resumed': False}

    def join(self, room, data):
        pid, key = data.get('id'), data.get('key')
        p = room.players.get(pid) if isinstance(pid, str) else None
        if p and same(key, p['key']):                  # the same phone again (reload, lost signal)
            return 200, {'id': pid, 'key': p['key'], 'name': p['name']}
        if len(room.players) >= MAX_PLAYERS:
            return 409, {'error': 'kambarys pilnas (daugiausia %d)' % MAX_PLAYERS}
        room.seq += 1
        pid = 'p%d' % room.seq
        room.players[pid] = {'name': clean_name(data.get('name')), 'key': secrets.token_urlsafe(16),
                             'stream': None, 'hits': []}
        room.order.append(pid)
        room.to_host(room.roster())
        return 200, {'id': pid, 'key': room.players[pid]['key'], 'name': room.players[pid]['name']}

    def send(self, room, data):
        who, key, msg = data.get('id'), data.get('key'), data.get('data')
        if not isinstance(msg, dict):
            return 400, {'error': 'nėra žinutės'}
        if who == 'host' and same(key, room.key):
            room.state, room.state_at = msg, time.time()
            room.to_players({'type': 'state', 'data': msg})
            return 200, {'ok': True}
        p = room.players.get(who) if isinstance(who, str) else None
        if not p or not same(key, p['key']):
            return 403, {'error': 'ne tavo kambarys'}
        now = time.time()
        p['hits'] = [t for t in p['hits'] if now - t < 2] + [now]
        if len(p['hits']) > 20:                        # more than 20 messages in 2 s: ignore
            return 429, {'error': 'per greitai'}
        room.to_host({'type': 'msg', 'from': who, 'data': msg})
        return 200, {'ok': True}

    def leave(self, room, data):
        who, key, kick = data.get('id'), data.get('key'), data.get('kick')
        if who == 'host' and same(key, room.key):
            if kick is not None:                       # the host removes one phone, e.g. one that went away
                if not isinstance(kick, str) or kick not in room.players:
                    return 404, {'error': 'tokio žaidėjo nėra'}
                room.drop(kick, {'type': 'kicked'})
                return 200, {'ok': True}
            if data.get('gone') and room.host:         # "close it if the big screen is away" – but it is here, in another tab
                return 200, {'ok': False}
            room.close()                               # the host ends the game: the room closes
            del rooms[room.code]
            return 200, {'ok': True}
        p = room.players.get(who) if isinstance(who, str) else None
        if not p or not same(key, p['key']):
            return 403, {'error': 'ne tavo kambarys'}
        room.drop(who)
        return 200, {'ok': True}

    def events(self, code, qs):
        who, key = (qs.get('id') or [''])[0], (qs.get('key') or [''])[0]
        stream = Stream()
        with lock:
            room = rooms.get(code)
            refuse = None
            if not room:
                refuse = (404, {'error': 'tokio kambario nėra'})
            elif who == 'host' and same(key, room.key):
                if room.host:
                    room.host.end()                    # an older tab of the host stops
                room.host = stream
                room.host_seen = time.time()
                stream.put(room.roster())
                for m in room.backlog:
                    stream.put(m)
                room.backlog = []
                room.to_players({'type': 'host', 'online': True})
            elif who in room.players and same(key, room.players[who]['key']):
                p = room.players[who]
                if p['stream']:
                    p['stream'].end()
                p['stream'] = stream
                stream.put({'type': 'hello', 'id': who, 'name': p['name'], 'host': room.host is not None})
                if room.state is not None:
                    stream.put({'type': 'state', 'data': room.state, 'age': round(time.time() - room.state_at, 1)})
                room.to_host(room.roster())
            else:
                refuse = (403, {'error': 'ne tavo kambarys'})
            if room:
                room.touched = time.time()
        if refuse:
            return self.reply(*refuse)

        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Accel-Buffering', 'no')    # tells Nginx to pass each line on at once
        self.end_headers()
        try:
            self.wfile.write(b'retry: 2000\n\n')       # reconnect after 2 s if the line drops
            self.wfile.flush()
            while True:
                try:
                    msg = stream.q.get(timeout=HEARTBEAT)
                except queue.Empty:
                    self.wfile.write(b': ping\n\n')     # a comment line: keeps the connection alive
                    self.wfile.flush()
                    continue
                if msg is None:
                    break
                self.wfile.write(('data: ' + json.dumps(msg, ensure_ascii=False) + '\n\n').encode('utf-8'))
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
            pass                                       # the phone went away; it will reconnect
        finally:
            with lock:
                room = rooms.get(code)
                if room and who == 'host' and room.host is stream:
                    room.host = None
                    room.host_seen = time.time()
                    room.to_players({'type': 'host', 'online': False})
                elif room and who in room.players and room.players[who]['stream'] is stream:
                    room.players[who]['stream'] = None
                    room.to_host(room.roster())
                if room:
                    room.touched = time.time()


def main():
    ap = argparse.ArgumentParser(description='Hitų kova rooms server')
    ap.add_argument('--host', default='127.0.0.1', help='address to listen on (default: only this machine)')
    ap.add_argument('--port', type=int, default=8787)
    ap.add_argument('--static', help='also serve the game files from this folder (for testing without Nginx)')
    a = ap.parse_args()
    if a.static:
        Handler.static = os.path.realpath(a.static)
    threading.Thread(target=sweep, daemon=True).start()
    srv = Server((a.host, a.port), Handler)
    print('Hitų kova rooms: http://%s:%d/api/ping' % (a.host, a.port), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
