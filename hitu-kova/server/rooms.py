#!/usr/bin/env python3
"""Hitų kova – rooms for "Kova telefonais" (phone battle).

The TV or laptop (the "host") opens a room and shows a QR code; up to 6 phones join it. This server only
passes messages along: the game itself runs in the host's browser.

  phone --POST send: one press---------> server --answer to "anything new?"--> host
  host  --POST send: the whole screen--> server --answer to "anything new?"--> all phones

"Anything new?" is the poll request ("long polling"). The server keeps the question open for a few seconds and
answers the moment something happens, or with "nothing new" when the time is up; then the browser asks again.
Every question says what the browser already has (the number of the last press, the version of the screen), so a
connection that dies silently – bad network, a locked phone – loses nothing: the next question brings it all.
(Before, each browser held one endless stream. When it died without an error, the game froze until a reload.)

Only Python's standard library is used, so nothing has to be installed.

  python3 rooms.py                                  # listens on 127.0.0.1:8787 (behind Nginx)
  python3 rooms.py --port 8765 --static ..          # for testing: also serves the game files
"""
import argparse
import hmac
import json
import os
import random
import re
import secrets
import sys
import threading
import time
from http.server import HTTPServer, SimpleHTTPRequestHandler
from socketserver import ThreadingMixIn
from urllib.parse import urlsplit

MAX_PLAYERS = 6            # the game has six player colours (HK.COLORS in js/core.js), and its screens are made for six
MAX_ROOMS = 100
MAX_BODY = 8192            # bytes in one request (Nginx refuses more than that too); one press: MAX_PRESS
MAX_PRESS = 1000
WAIT = 5                   # seconds a question may stay open when there is no news (js/net.js asks for 4)
AWAY = 14                  # seconds without a question: that phone (or the big screen) is shown as away. It keeps its place
HOST_GONE = 3 * 3600       # a room whose big screen has been away this long closes (ROOM in js/core.js is a minute shorter)
ROOM_MAX_AGE = 12 * 3600   # any other room closes after 12 hours ...
ROOM_QUIET = 3600          # ... but only once nothing has happened in it for an hour: a game being played never closes
ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'   # no I and O: easy to read from a TV and to type
CODE = re.compile(r'^[A-HJ-NP-Z]{4}$')
ROUTE = re.compile(r'^/api/room/([A-Z]{4})/(join|me|poll|send|leave)$')

lock = threading.Lock()    # one lock for all rooms: a few phones never make this a bottleneck
rooms = {}
closed = {}                # code -> when its host closed it: phones then learn that the game is over


def same(a, b):
    """Compare secrets in constant time, so the answer time does not leak how much matched."""
    return isinstance(a, str) and isinstance(b, str) and hmac.compare_digest(a.encode(), b.encode())


def secret(key):
    """Could this be a key made by this program (before it was restarted)?"""
    return isinstance(key, str) and 16 <= len(key) <= 64


def whole(x, default=0):
    return x if isinstance(x, int) and not isinstance(x, bool) else default


def clean_name(name):
    name = re.sub(r'[\x00-\x1f\x7f]', '', name if isinstance(name, str) else '')
    return re.sub(r'\s+', ' ', name).strip()[:16].strip()


def clean_animal(k):
    return k if isinstance(k, str) and re.match(r'^[a-z]{2,16}$', k) else ''


class Room:
    """One room. It is read and changed only by a thread that holds the lock."""

    def __init__(self, code, key=None):
        self.code = code
        self.key = key or secrets.token_urlsafe(16)
        self.epoch = secrets.token_hex(4)           # new after a restart: then the numbers below start again from zero
        self.changed = threading.Condition(lock)    # wakes the questions that are waiting in this room
        self.tab = ''           # the browser tab that is the big screen now
        self.players = {}       # id -> {'name', 'animal', 'key', 'seen', 'away', 'hits', 'mids'}, in the order they joined
        self.seq = 0            # number of the last player
        self.kicked = set()
        self.msgs = []          # the newest presses: {'n', 'from', 'data'}
        self.n = 0              # number of the last press
        self.state = None       # the host's last message to the phones
        self.state_at = 0       # when it was sent: a phone that gets it later subtracts that from its countdown
        self.v = 0              # version of the state
        self.sv = 0             # the host's own number of the state: one that was stuck on the way does not replace a newer one
        self.people = []        # the last roster() ...
        self.people_n = 0       # ... and its number
        self.host_away = False  # the big screen said it is being closed
        self.created = self.touched = self.host_seen = time.time()

    def add(self, pid, name, animal, key):
        self.players[pid] = {'name': name, 'animal': animal, 'key': key, 'seen': 0, 'away': False, 'hits': [], 'mids': []}

    def here(self, p, now):
        return not p['away'] and now - p['seen'] < AWAY

    def host_here(self, now):
        return not self.host_away and now - self.host_seen < AWAY

    def roster(self, now):
        """Who is in the room. Its number grows whenever anything in it changes."""
        people = [{'id': i, 'name': p['name'], 'animal': p['animal'], 'online': self.here(p, now)} for i, p in self.players.items()]
        if people != self.people:
            self.people = people
            self.people_n += 1
        return people

    def free_animal(self, wanted):
        """The first of these animals that nobody in the room has."""
        used = [p['animal'] for p in self.players.values()]
        return next((a for a in map(clean_animal, wanted[:20]) if a and a not in used), '')

    def news(self, who, have, now):
        """What this browser has not got yet ("have" is what it says it has). Empty: nothing new."""
        known = have.get('e') == self.epoch
        out = {}
        if who == 'host':
            people = self.roster(now)
            last = whole(have.get('last')) if known else 0
            msgs = [m for m in self.msgs if m['n'] > last]
            if msgs:
                out['msgs'] = msgs
            if not known or have.get('rn') != self.people_n:
                out['roster'] = people
        else:
            if self.state is not None and not (known and have.get('v') == self.v):
                out['state'], out['age'] = self.state, round(now - self.state_at, 1)
            if have.get('host') is not self.host_here(now):
                out['host'] = self.host_here(now)
        return out

    def answer(self, who, news, now):
        """The news and their numbers: the browser sends the numbers back with its next question."""
        if who == 'host':
            return dict(news, e=self.epoch, last=self.n, rn=self.people_n)
        return dict(news, e=self.epoch, v=self.v, host=self.host_here(now))

    def expired(self, now):
        """Is this room over? Never while people are playing in it."""
        if now - self.host_seen > HOST_GONE:
            return True
        return now - self.created > ROOM_MAX_AGE and now - self.touched > ROOM_QUIET


def new_code():
    for _ in range(1000):
        code = ''.join(random.choice(ALPHABET) for _ in range(4))
        if code not in rooms and code not in closed:
            return code
    raise RuntimeError('no free room code')


def close(room, now):
    del rooms[room.code]
    closed[room.code] = now
    room.changed.notify_all()      # every waiting question gets the answer "closed"


def sweep():
    """Every minute: forget rooms nobody uses any more."""
    while True:
        time.sleep(60)
        now = time.time()
        with lock:
            for room in list(rooms.values()):
                if room.expired(now):
                    close(room, now)
            for code in [c for c, t in closed.items() if now - t > ROOM_QUIET]:
                del closed[code]


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True          # one thread per connection; they end with the program
    allow_reuse_address = True
    request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    server_version = 'HituKova/2'
    timeout = 30                   # a connection that sends nothing for this long is closed
    static = None                  # folder with the game files, only with --static (for testing)

    # ---- small helpers ----
    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        try:
            self.send_response(code)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)
        except OSError:            # the browser is gone; it will ask again
            pass

    def body(self):
        n = whole(int(self.headers.get('Content-Length') or 0)) if re.match(r'^\d*$', self.headers.get('Content-Length') or '') else -1
        if n < 0 or n > MAX_BODY:
            return None
        try:
            data = json.loads(self.rfile.read(n).decode('utf-8') or '{}') if n else {}
        except (ValueError, OSError):
            return None
        return data if isinstance(data, dict) else None

    def log_request(self, code='-', size='-'):   # questions and presses that went well are not logged: there are thousands
        if code != 200 or not re.search(r'/(poll|send) ', self.requestline):
            super().log_request(code, size)

    def log_message(self, fmt, *args):   # one short line per request, without the client address
        sys.stderr.write('%s %s\n' % (time.strftime('%H:%M:%S'), fmt % args))

    # ---- routing ----
    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/api/ping':
            return self.reply(200, {'ok': True, 'max': MAX_PLAYERS, 'api': 2})
        if path.startswith('/api/'):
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
        path = urlsplit(self.path).path
        data = self.body()
        if data is None:
            return self.reply(400, {'error': 'netinkama užklausa'})
        m = ROUTE.match(path)
        if path != '/api/room' and not m:
            return self.reply(404, {'error': 'nežinomas adresas'})
        with lock:                                     # decide under the lock ...
            if m:
                status, obj = self.in_room(m.group(1), m.group(2), data)
            else:
                status, obj = self.create(data, time.time())
        self.reply(status, obj)                        # ... and write the answer after releasing it

    def translate_path(self, path):   # --static: serve files from that folder only
        path = urlsplit(path).path
        full = os.path.realpath(os.path.join(self.static, path.lstrip('/')))
        return full if full == self.static or full.startswith(self.static + os.sep) else self.static

    # ---- actions: each returns (status, answer) ----
    def create(self, data, now):
        """A new room; or the same one again, for a host that reloaded its page (same code and key)."""
        code, key = data.get('room'), data.get('key')
        room = rooms.get(code) if isinstance(code, str) else None
        resumed = bool(room) and same(key, room.key)
        restored = False
        if not resumed:
            if len(rooms) >= MAX_ROOMS:
                return 503, {'error': 'per daug kambarių, pabandyk vėliau'}
            # This program was restarted, but the big screen remembers its room: build it again, with the same code,
            # key and places. The phones then find their places by themselves.
            restored = not room and isinstance(code, str) and bool(CODE.match(code)) and code not in closed and secret(key)
            room = Room(code, key) if restored else Room(new_code())
            rooms[room.code] = room
            for p in (data.get('players') or [])[:MAX_PLAYERS] if restored and isinstance(data.get('players'), list) else []:
                if isinstance(p, dict) and re.match(r'^p\d{1,6}$', str(p.get('id'))):
                    room.add(p['id'], clean_name(p.get('name')) or 'Žaidėjas', clean_animal(p.get('animal')), None)
                    room.seq = max(room.seq, int(p['id'][1:]))
        room.tab = str(data.get('tab') or '')[:24]
        room.touched = room.host_seen = now
        room.host_away = False
        room.changed.notify_all()
        return 200, {'room': room.code, 'key': room.key, 'resumed': resumed, 'restored': restored,
                     'e': room.epoch, 'n': room.n, 'sv': room.sv}

    def in_room(self, code, action, data):
        now = time.time()
        room = rooms.get(code)
        if not room:
            return self.no_room(code)
        room.touched = now
        if action == 'join':
            return self.join(room, data, now)
        who = data.get('id') if isinstance(data.get('id'), str) else ''
        if who == 'host' and same(data.get('key'), room.key):
            if action in ('poll', 'send'):
                if str(data.get('tab') or '')[:24] != room.tab:
                    return self.other_tab()
                room.host_seen = now
                room.host_away = data.get('away') is True
                room.changed.notify_all()
        elif who in room.players and same(data.get('key'), room.players[who]['key']):
            p = room.players[who]
            p['seen'] = now
            p['away'] = data.get('away') is True       # the player is looking at another app
            room.changed.notify_all()
        else:
            return 403, {'error': 'ne tavo kambarys', 'kicked': who in room.kicked}
        return getattr(self, action)(room, who, data, now)

    @staticmethod
    def no_room(code):
        return (410, {'error': 'kambarys uždarytas'}) if code in closed else (404, {'error': 'tokio kambario nėra'})

    @staticmethod
    def other_tab():
        return 409, {'error': 'kambarys atidarytas kitame lange', 'tab': True}

    def join(self, room, data, now):
        pid, key = data.get('id'), data.get('key')
        p = room.players.get(pid) if isinstance(pid, str) else None
        if p and p['key'] is None and secret(key):     # a place kept from before a restart of this program
            p['key'] = key
        if not (p and same(key, p['key'])):
            name = clean_name(data.get('name')) or 'Žaidėjas'
            # The same name and nobody is using that place: the player came back with another phone or a private tab.
            pid = next((i for i, q in room.players.items() if q['name'].lower() == name.lower() and now - q['seen'] > AWAY), None)
            if pid is None:
                if len(room.players) >= MAX_PLAYERS:
                    return 409, {'error': 'kambarys pilnas (daugiausia %d)' % MAX_PLAYERS}
                room.seq += 1
                pid = 'p%d' % room.seq
                room.add(pid, name, '', None)
            p = room.players[pid]
            p['key'] = secrets.token_urlsafe(16)
        if not p['animal'] and isinstance(data.get('animals'), list):
            p['animal'] = room.free_animal(data['animals'])
        p['seen'], p['away'] = now, False
        room.changed.notify_all()
        return 200, {'id': pid, 'key': p['key'], 'name': p['name'], 'animal': p['animal']}

    def me(self, room, who, data, now):
        """A player changes the name or the animal."""
        if who == 'host':
            return 400, {'error': 'tik žaidėjams'}
        p, animal = room.players[who], clean_animal(data.get('animal'))
        taken = [q['name'] for i, q in room.players.items() if i != who and q['animal'] == animal]
        if animal and taken:
            return 409, {'error': 'šį gyvūną jau turi ' + taken[0]}
        p['animal'] = animal or p['animal']
        p['name'] = clean_name(data.get('name')) or p['name']
        return 200, {'name': p['name'], 'animal': p['animal']}

    def poll(self, room, who, data, now):
        """Anything new? Waits until there is something, or until the time is up."""
        wait = data.get('wait')
        end = now + (max(0, min(WAIT, wait)) if isinstance(wait, (int, float)) else WAIT)
        while True:
            news = room.news(who, data, now)
            if news or now >= end:
                return 200, room.answer(who, news, now)
            room.changed.wait(min(1, end - now))       # releases the lock while it sleeps; at least once a second we look who is away
            now = time.time()
            if rooms.get(room.code) is not room:
                return self.no_room(room.code)
            if who == 'host':
                if str(data.get('tab') or '')[:24] != room.tab:
                    return self.other_tab()
                room.host_seen = now
            elif who not in room.players:
                return 403, {'error': 'ne tavo kambarys', 'kicked': who in room.kicked}
            else:
                room.players[who]['seen'] = now

    def send(self, room, who, data, now):
        """The host: a new screen for the phones. A phone: one press for the host. The answer brings the news too."""
        msg = data.get('data')
        if not isinstance(msg, dict):
            return 400, {'error': 'nėra žinutės'}
        if who == 'host':
            sv = whole(data.get('sv'), room.sv + 1)
            if sv > room.sv:                           # an older screen that was stuck on the way is ignored
                room.state, room.state_at, room.sv = msg, now, sv
                room.v += 1
            return 200, dict(room.answer(who, room.news(who, data, now), now), ok=True)
        p, mid = room.players[who], data.get('mid')
        if len(json.dumps(msg)) > MAX_PRESS:
            return 400, {'error': 'per ilga žinutė'}
        n = next((k for m, k in p['mids'] if m == mid), 0) if isinstance(mid, str) else 0
        if not n:                                      # a repeated press (the answer got lost on the way) counts once
            p['hits'] = [t for t in p['hits'] if now - t < 2] + [now]
            if len(p['hits']) > 20:                    # more than 20 presses in 2 s: ignore
                return 429, {'error': 'per greitai'}
            room.n += 1
            n = room.n
            room.msgs = (room.msgs + [{'n': n, 'from': who, 'data': msg}])[-100:]
            p['mids'] = (p['mids'] + [(mid, n)])[-40:]
        return 200, dict(room.answer(who, room.news(who, data, now), now), ok=True, n=n)

    def leave(self, room, who, data, now):
        kick = data.get('kick')
        if who == 'host' and kick is None:
            if data.get('gone') and room.host_here(now):   # "close it if the big screen is away" – but it is here, in another tab
                return 200, {'ok': False}
            close(room, now)                               # the host ends the game: the room closes
            return 200, {'ok': True}
        if who == 'host':                                  # the host removes one player
            if not isinstance(kick, str) or kick not in room.players:
                return 404, {'error': 'tokio žaidėjo nėra'}
            room.kicked.add(kick)
            who = kick
        del room.players[who]
        room.changed.notify_all()
        return 200, {'ok': True}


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
