/* Hitų kova – „Mano muzika“: vartotojo garso failai (lieka tik jo naršyklėje) ir garso režimai.
 *  a-short  – Trumpiausias klipas (Songless/Heardle): 0,5 → 1 → 2 → 4 → 8 → 16 s
 *  a-layers – Sluoksniai (Bandle): bosas → instrumentai be vokalo → prislopintas mišinys → visas mišinys
 *  a-quick  – Greitas raundas (SongTrivia): fragmentas + 4 variantai, greitis = taškai */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;

  HK.AUDIO_MODES = {
    'a-short': {name: 'Trumpiausias klipas', short: 'Atpažink iš pusės sekundės',
      team: 'players', opts: ['rounds'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5}},
    'a-layers': {name: 'Sluoksniai', short: 'Nuo boso iki visos dainos',
      team: 'players', opts: ['rounds'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5}},
    'a-quick': {name: 'Greitas raundas', short: 'Rink iš keturių',
      team: 'players', opts: ['rounds', 'time'], rounds: [5, 10, 15], roundsLabel: 'Dainų kiekvienam', times: [10, 15, 20], def: {rounds: 10, time: 15}}
  };
  HK.audioGames = {};

  /* ---------------- Žymų (ID3 / MP4) skaitymas ---------------- */
  function readBuf(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsArrayBuffer(blob);
    });
  }
  function dec(bytes, enc) {
    try { return new TextDecoder(enc).decode(bytes); } catch (e) {
      var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return s;
    }
  }
  function clean(s) { return String(s || '').replace(/\u0000/g, '').replace(/^\uFEFF/, '').trim(); }
  function id3Text(d) {
    var enc = d[0], b = d.subarray(1);
    if (enc === 0) return clean(dec(b, 'iso-8859-1'));
    if (enc === 1) {
      if (b[0] === 0xFE && b[1] === 0xFF) return clean(dec(b.subarray(2), 'utf-16be'));
      if (b[0] === 0xFF && b[1] === 0xFE) return clean(dec(b.subarray(2), 'utf-16le'));
      return clean(dec(b, 'utf-16le'));
    }
    if (enc === 2) return clean(dec(b, 'utf-16be'));
    return clean(dec(b, 'utf-8'));
  }
  function u32(b, o) { return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]; }
  function syncsafe(b, o) { return (b[o] & 127) << 21 | (b[o + 1] & 127) << 14 | (b[o + 2] & 127) << 7 | (b[o + 3] & 127); }
  HK.parseID3 = function (buf) {
    var b = new Uint8Array(buf);
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return null;
    var ver = b[3], flags = b[5], size = syncsafe(b, 6), off = 10, out = {};
    if (flags & 0x40 && ver >= 3) off += ver === 4 ? syncsafe(b, 10) : u32(b, 10) + 4;
    var end = Math.min(10 + size, b.length);
    var T = ver === 2 ? {TT2: 'title', TP1: 'artist', TYE: 'year'} : {TIT2: 'title', TPE1: 'artist', TYER: 'year', TDRC: 'year'};
    while (off + (ver === 2 ? 6 : 10) <= end) {
      var id, fsz, hl;
      if (ver === 2) { id = String.fromCharCode(b[off], b[off + 1], b[off + 2]); fsz = (b[off + 3] << 16) + (b[off + 4] << 8) + b[off + 5]; hl = 6; }
      else { id = String.fromCharCode(b[off], b[off + 1], b[off + 2], b[off + 3]); fsz = ver === 4 ? syncsafe(b, off + 4) : u32(b, off + 4); hl = 10; }
      if (!/^[A-Z0-9]{3,4}$/.test(id) || fsz <= 0) break;
      if (T[id] && !out[T[id]]) out[T[id]] = id3Text(b.subarray(off + hl, Math.min(off + hl + fsz, b.length)));
      off += hl + fsz;
    }
    if (out.year) out.year = parseInt(out.year, 10) || null;
    return out;
  };
  HK.parseID3v1 = function (buf) {
    var b = new Uint8Array(buf);
    if (b.length < 128 || b[0] !== 0x54 || b[1] !== 0x41 || b[2] !== 0x47) return null;
    var s = function (a, n) { return clean(dec(b.subarray(a, a + n), 'iso-8859-1')); };
    return {title: s(3, 30), artist: s(33, 30), year: parseInt(s(93, 4), 10) || null};
  };
  HK.parseMP4 = function (buf) {
    var b = new Uint8Array(buf), out = {};
    function walk(start, end, depth) {
      var o = start;
      while (o + 8 <= end && depth < 8) {
        var sz = u32(b, o), type = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]);
        if (sz < 8 || o + sz > end) break;
        if (type === 'moov' || type === 'udta' || type === 'ilst' || type === 'trak') walk(o + 8, o + sz, depth + 1);
        else if (type === 'meta') walk(o + 12, o + sz, depth + 1);
        else if (type === '\u00a9nam' || type === '\u00a9ART' || type === '\u00a9day') {
          var d = o + 8;
          if (u32(b, d) > 16 && String.fromCharCode(b[d + 4], b[d + 5], b[d + 6], b[d + 7]) === 'data') {
            var val = clean(dec(b.subarray(d + 16, d + u32(b, d)), 'utf-8'));
            if (type === '\u00a9nam') out.title = val; else if (type === '\u00a9ART') out.artist = val; else out.year = parseInt(val, 10) || null;
          }
        }
        o += sz;
      }
    }
    try { walk(0, b.length, 0); } catch (e) { /* netaisyklingas failas */ }
    return out.title || out.artist ? out : null;
  };
  HK.parseName = function (name) {
    var base = name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,3}[\s.\-)]+/, '').trim();
    var parts = base.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) return {artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim()};
    return {artist: '', title: base};
  };
  HK.readTags = function (file) {
    var isMp4 = /\.(m4a|mp4|aac|alac)$/i.test(file.name) || /mp4|m4a/.test(file.type);
    var head = isMp4 ? file : file.slice(0, 512 * 1024);
    return readBuf(head).then(function (buf) {
      var t = isMp4 ? HK.parseMP4(buf) : HK.parseID3(buf);
      if (t && t.title) return t;
      return readBuf(file.slice(Math.max(0, file.size - 128))).then(function (tail) {
        return HK.parseID3v1(tail) || t || {};
      });
    }).catch(function () { return {}; }).then(function (t) {
      var fn = HK.parseName(file.name);
      return {title: (t && t.title) || fn.title, artist: (t && t.artist) || fn.artist, year: (t && t.year) || null};
    });
  };
  /* Atpažinti dainą iš duomenų bazės */
  HK.matchSong = function (title, artist) {
    var nt = HK.norm(title), na = HK.norm(artist), best = null, bestScore = 0;
    if (!nt) return null;
    HK.SONGS.forEach(function (s) {
      var st = HK.norm(s.t), sa = HK.norm(s.a), score = 0;
      if (st === nt) score += 4; else if (nt.indexOf(st) >= 0 && st.length > 3 || st.indexOf(nt) >= 0 && nt.length > 3) score += 2;
      if (na && (sa.indexOf(na) >= 0 || na.indexOf(sa) >= 0)) score += 3;
      else if (na && sa.split(' ').some(function (w) { return w.length > 3 && na.indexOf(w) >= 0; })) score += 1;
      if (!na && st === nt) score += 1;
      if (score > bestScore) { bestScore = score; best = s; }
    });
    return bestScore >= 5 ? best : null;
  };

  /* ---------------- Biblioteka (IndexedDB, jei leidžiama) ---------------- */
  var lib = HK.lib = {tracks: [], ready: false, persistent: false};
  var idb = null;
  function openDB() {
    return new Promise(function (res) {
      try {
        if (!window.indexedDB) { res(null); return; }
        var rq = indexedDB.open('hitu-kova', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('tracks', {keyPath: 'id'}); };
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = function () { res(null); };
        rq.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function tx(mode, fn) {
    return new Promise(function (res) {
      if (!idb) { res(null); return; }
      try {
        var t = idb.transaction('tracks', mode), st = t.objectStore('tracks'), r = fn(st);
        t.oncomplete = function () { res(r && r.result !== undefined ? r.result : true); };
        t.onerror = t.onabort = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function songOf(tr) {
    var base = tr.match && HK.byId[tr.match];
    if (base) {
      var s = {}; for (var k in base) s[k] = base[k];
      s.track = tr.id; return s;
    }
    return {id: 'u-' + tr.id, t: tr.title || 'Be pavadinimo', a: tr.artist || 'Nežinomas atlikėjas', y: tr.year || null, ya: true,
      dec: '', g: '', l: '', d: 2, e: '🎵', f: '', track: tr.id, custom: true};
  }
  function refreshCustom() {
    HK.customSongs = lib.tracks.filter(function (t) { return !t.match; }).map(songOf);
  }
  lib.init = function () {
    if (lib.ready) return Promise.resolve();
    return openDB().then(function (db) {
      idb = db;
      if (!db) { lib.ready = true; return; }
      return tx('readonly', function (st) { return st.getAll(); }).then(function (all) {
        lib.tracks = (all || []).sort(function (a, b) { return a.added - b.added; });
        lib.persistent = true; lib.ready = true; refreshCustom();
      });
    });
  };
  lib.add = function (files) {
    var list = Array.prototype.slice.call(files).filter(function (f) { return /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i.test(f.name); });
    var added = 0;
    return list.reduce(function (p, f) {
      return p.then(function () {
        if (lib.tracks.some(function (t) { return t.name === f.name && t.size === f.size; })) return;
        return HK.readTags(f).then(function (tags) {
          var m = HK.matchSong(tags.title, tags.artist);
          var tr = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: f.name, size: f.size, type: f.type,
            title: tags.title, artist: tags.artist, year: tags.year, match: m ? m.id : null, added: Date.now(), blob: f};
          lib.tracks.push(tr); added++;
          return tx('readwrite', function (st) { return st.put(tr); }).then(function (ok) { if (!ok) lib.persistent = false; });
        });
      });
    }, Promise.resolve()).then(function () { refreshCustom(); return {added: added, skipped: list.length === 0 ? files.length : 0}; });
  };
  lib.update = function (tr) { refreshCustom(); return tx('readwrite', function (st) { return st.put(tr); }); };
  lib.remove = function (id) {
    lib.tracks = lib.tracks.filter(function (t) { return t.id !== id; });
    refreshCustom(); player.forget(id);
    return tx('readwrite', function (st) { return st.delete(id); });
  };
  lib.clear = function () {
    lib.tracks = []; refreshCustom(); player.forget();
    return tx('readwrite', function (st) { return st.clear(); });
  };
  lib.songs = function () { return lib.tracks.map(songOf); };
  lib.get = function (id) { return lib.tracks.filter(function (t) { return t.id === id; })[0]; };

  /* ---------------- Grotuvas (Web Audio) ---------------- */
  var player = HK.player = {cache: {}, order: [], src: null, nodes: [], timer: null, onstop: null};
  function decode(ctx, ab) {
    return new Promise(function (res, rej) {
      var p = ctx.decodeAudioData(ab, res, rej);
      if (p && p.then) p.then(res, rej);
    });
  }
  player.load = function (trackId) {
    var ctx = HK.audioCtx();
    if (!ctx) return Promise.reject(new Error('Ši naršyklė negroja garso'));
    if (player.cache[trackId]) return Promise.resolve(player.cache[trackId]);
    var tr = lib.get(trackId);
    if (!tr) return Promise.reject(new Error('Failas nerastas'));
    return readBuf(tr.blob).then(function (ab) { return decode(ctx, ab); }).then(function (buf) {
      player.cache[trackId] = buf; player.order.push(trackId);
      while (player.order.length > 3) delete player.cache[player.order.shift()];
      return buf;
    });
  };
  player.forget = function (id) {
    if (id) { delete player.cache[id]; player.order = player.order.filter(function (x) { return x !== id; }); }
    else { player.cache = {}; player.order = []; }
  };
  player.firstSound = function (buf) {
    var d = buf.getChannelData(0), step = Math.max(1, Math.floor(buf.sampleRate / 200));
    for (var i = 0; i < d.length; i += step) if (Math.abs(d[i]) > 0.03) return Math.max(0, i / buf.sampleRate - 0.05);
    return 0;
  };
  player.stop = function () {
    if (player.timer) { clearTimeout(player.timer); player.timer = null; }
    if (player.src) { try { player.src.onended = null; player.src.stop(); } catch (e) { /* jau sustojo */ } }
    player.nodes.forEach(function (n) { try { n.disconnect(); } catch (e) { /* */ } });
    player.src = null; player.nodes = [];
    var cb = player.onstop; player.onstop = null;
    if (cb) cb();
  };
  /* layer: 0 – visas mišinys, 1 – bosas, 2 – bosas + šonai (be vokalo), 3 – prislopintas mišinys */
  player.play = function (buf, start, dur, layer, onstop) {
    player.stop();
    var ctx = HK.audioCtx();
    var src = ctx.createBufferSource(); src.buffer = buf;
    var out = ctx.createGain(); out.gain.value = 0.9;
    var fade = ctx.createGain();
    var t0 = ctx.currentTime + 0.02;
    fade.gain.setValueAtTime(0.0001, t0); fade.gain.exponentialRampToValueAtTime(1, t0 + 0.04);
    fade.gain.setValueAtTime(1, t0 + Math.max(0.05, dur - 0.08)); fade.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    out.connect(fade); fade.connect(ctx.destination);
    var nodes = [out, fade];
    function lp(f) { var n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = 0.7; nodes.push(n); return n; }
    function g(v) { var n = ctx.createGain(); n.gain.value = v; nodes.push(n); return n; }
    if (!layer) src.connect(out);
    if (layer === 1 || layer === 2) { var b = lp(160), bg = g(1.8); src.connect(b); b.connect(bg); bg.connect(out); }
    if (layer === 2 || layer === 3) {
      if (buf.numberOfChannels > 1) {
        var sp = ctx.createChannelSplitter(2), gl = g(0.9), gr = g(-0.9), side = g(1.6);
        nodes.push(sp); src.connect(sp); sp.connect(gl, 0); sp.connect(gr, 1); gl.connect(side); gr.connect(side); side.connect(out);
      } else { var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; nodes.push(hp); src.connect(hp); hp.connect(out); }
    }
    if (layer === 3) { var m = lp(800), mg = g(1.1); src.connect(m); m.connect(mg); mg.connect(out); }
    src.start(t0, Math.max(0, Math.min(start, buf.duration - 0.1)), dur);
    player.src = src; player.nodes = nodes; player.onstop = onstop || null;
    player.startedAt = t0;
    src.onended = function () { if (player.src === src) player.stop(); };
    return t0;
  };

  /* ---------------- Ekranas „Mano muzika“ ---------------- */
  HK.musicScreen = function () {
    var busy = false;
    function libHtml() {
      var tr = lib.tracks;
      if (!lib.ready) return '<p class="empty">Kraunama…</p>';
      if (!tr.length) return '<p class="empty">Kol kas tuščia.</p>';
      var known = tr.filter(function (t) { return t.match; }).length;
      return '<p class="lib-sum"><b>' + tr.length + '</b> ' + HK.plural(tr.length, 'daina', 'dainos', 'dainų') + ' · atpažinta ' + known +
        (lib.persistent ? '' : ' · <span class="warn">neišsaugoma – po perkrovimo įkelk iš naujo</span>') + '</p>' +
        '<ul class="lib-list">' + tr.map(function (t) {
          var s = songOf(t);
          return '<li><div><b>' + esc(s.t) + '</b><span>' + esc(s.a) + '</span><small>' + (t.match ? 'Atpažinta' : 'Nauja') + ' · ' + esc(t.name) + '</small></div>' +
            '<button class="btn ghost" data-act="edit" data-id="' + t.id + '">Taisyti</button><button class="btn ghost x" data-act="del" data-id="' + t.id + '" aria-label="Pašalinti">×</button></li>';
        }).join('') + '</ul><div class="row"><button class="btn ghost" data-act="clear">Išvalyti biblioteką</button></div>';
    }
    function modesHtml() {
      var n = lib.tracks.length;
      return Object.keys(HK.AUDIO_MODES).map(function (k) {
        var m = HK.AUDIO_MODES[k];
        return '<button class="mode m-' + k + '" data-act="play" data-m="' + k + '"' + (n ? '' : ' disabled') + '>' + (HK.icon ? HK.icon(k) : '') + '<b>' + m.name + '</b><span>' + m.short + '</span>' +
          (n ? '' : '<em>Pirma pridėk dainų</em>') + '</button>';
      }).join('');
    }
    function draw() {
      var l = HK.$('#lib'), m = HK.$('#amodes');
      if (l) l.innerHTML = libHtml();
      if (m) m.innerHTML = modesHtml();
    }
    function addFiles(files) {
      if (busy || !files || !files.length) return;
      busy = true; HK.toast('Skaitomi failai…');
      lib.add(files).then(function (r) {
        busy = false; draw();
        HK.toast(r.added ? 'Pridėta: ' + r.added + ' ' + HK.plural(r.added, 'daina', 'dainos', 'dainų') : 'Naujų garso failų nerasta');
      }, function () { busy = false; HK.toast('Nepavyko perskaityti failų'); });
    }
    return {
      title: 'Mano muzika',
      render: function () {
        return '<section class="music"><div class="setup-head"><div><h1>Mano muzika</h1><p>Failai lieka tik šioje naršyklėje</p></div></div>' +
          '<label class="drop" id="drop"><input type="file" id="afiles" accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac" multiple>' +
          '<b>Pridėti dainų</b><span>arba nutempk failus čia</span></label>' +
          '<h2 class="sec">Žaidimai</h2><div class="modes" id="amodes">' + modesHtml() + '</div>' +
          '<h2 class="sec">Biblioteka</h2><div id="lib">' + libHtml() + '</div>' +
          '<p class="f-note">Failą pavadink „Atlikėjas - Pavadinimas“ – taip daina bus atpažinta.</p>' +
          '<div class="row"><button class="btn" data-act="home">Atgal</button></div></section>';
      },
      mount: function (v) {
        var inp = HK.$('#afiles', v), drop = HK.$('#drop', v);
        inp.addEventListener('change', function () { addFiles(inp.files); inp.value = ''; });
        ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
        drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer) addFiles(e.dataTransfer.files); });
        if (!lib.ready) lib.init().then(draw, draw);
      },
      acts: {
        home: function () { HK.go('home'); },
        play: function (el) {
          var m = el.getAttribute('data-m');
          HK.audioCtx();
          HK.show(HK.setupScreen(m, {back: 'music', note: 'Bibliotekoje: ' + lib.tracks.length + ' ' + HK.plural(lib.tracks.length, 'daina', 'dainos', 'dainų') + '. Dainos nesikartoja.'}));
        },
        del: function (el) { lib.remove(el.getAttribute('data-id')).then(draw); },
        clear: function () {
          HK.modal('<h3>Išvalyti biblioteką?</h3><p>Failai bus pašalinti iš žaidimo (tavo kompiuteryje jie liks).</p><div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="lclr">Išvalyti</button></div>');
          HK.$('#lclr').addEventListener('click', function () { lib.clear().then(function () { HK.modalClose(); draw(); }); });
        },
        edit: function (el) {
          var tr = lib.get(el.getAttribute('data-id'));
          if (!tr) return;
          HK.modal('<h3>Dainos duomenys</h3><p class="f-note">' + esc(tr.name) + '</p>' +
            '<label class="f-lab" for="e-t">Pavadinimas</label><input id="e-t" type="text" value="' + esc(tr.title || '') + '">' +
            '<label class="f-lab" for="e-a">Atlikėjas</label><input id="e-a" type="text" value="' + esc(tr.artist || '') + '">' +
            '<div class="row"><button class="btn" data-close>Atšaukti</button><button class="btn pri" id="e-ok">Išsaugoti</button></div>');
          HK.$('#e-ok').addEventListener('click', function () {
            tr.title = HK.$('#e-t').value.trim(); tr.artist = HK.$('#e-a').value.trim();
            var m = HK.matchSong(tr.title, tr.artist); tr.match = m ? m.id : null;
            lib.update(tr).then(function () { HK.modalClose(); draw(); HK.toast(m ? 'Atpažinta: ' + m.t : 'Išsaugota'); });
          });
        }
      },
      back: function () { HK.go('home'); }
    };
  };

  /* ---------------- Garso žaidimai ----------------
   * Tie patys žaidimai veikia su dviem šaltiniais:
   *   a-…  – tavo failai (Web Audio, galima filtruoti: bosas, be vokalo…)
   *   y-…  – „YouTube“ įrašai iš dainų sąrašo (filtruoti negalima, todėl „Sluoksnių“ ten nėra) */
  var SHORT = [0.5, 1, 2, 4, 8, 16];
  // „Dainos gabalėlis“ kaip „Songless“: ilgis dvigubėja. Trumpiau nei 0,5 s „YouTube“ grotuvas tiksliai nesustabdo
  var SHORT_YT = [0.5, 1, 2, 4, 8, 15];
  var LAYERS = [
    {layer: 1, dur: 12, label: 'Tik bosas ir ritmas'},
    {layer: 2, dur: 12, label: 'Instrumentai be vokalo'},
    {layer: 3, dur: 12, label: 'Prislopintas mišinys'},
    {layer: 0, dur: 6, label: 'Visas mišinys'},
    {layer: 0, dur: 15, label: 'Ilgesnis fragmentas'},
    {layer: 0, dur: 15, label: 'Fragmentas + atlikėjas', hint: true}
  ];
  function fmtSec(s) { return (s < 1 ? String(s).replace('.', ',') : s) + ' s'; }
  function modeOf(kind) { return kind.charAt(0) === 'y' ? HK.YT_MODES[kind] : HK.AUDIO_MODES[kind]; }

  function guessGame(kind, opts, saved) {
    var yt = kind.charAt(0) === 'y';
    var steps = yt ? SHORT_YT : SHORT;
    var match = new HK.Match(opts.players || ['Tu']);
    var need = (opts.rounds || 5) * match.players.length;
    // „YouTube“ – tik hitai (iš pusės sekundės atpažįstama tik labai žinoma daina) ir 5 atsarginės, jei kuri negros
    var deck = saved ? HK.songsOf(saved.deck) : yt ? HK.freshSongs(HK.yt.hits(HK.yt.songs(opts.packs), need + 5)) : HK.shuffle(lib.songs());
    var total = saved ? saved.total : Math.min(deck.length, need);
    var spare = deck.slice(total); // atsarginės dainos, jei kurios nors įrašas negroja
    var done = 0, st = null, root = null, ac = null, raf = null, wait = false; // wait – rodomas eilės ekranas
    var candidates = yt ? HK.SONGS : HK.SONGS.concat(HK.customSongs || []);
    if (saved) { match.load(saved.match); done = saved.done; wait = saved.wait; st = saved.st && HK.fat(saved.st, 'song'); }

    function busy() { return yt ? HK.yt.busy() : !!player.src; }
    function halt() { if (yt) HK.yt.stop(); else player.stop(); }
    function clipInfo() {
      if (kind !== 'a-layers') { var d = steps[Math.min(st.att, 6) - 1]; return {start: st.start, dur: d, layer: 0, label: 'Klipas: ' + fmtSec(d)}; }
      var L = LAYERS[Math.min(st.att, 6) - 1];
      return {start: st.start, dur: L.dur, layer: L.layer, label: L.label};
    }
    function stopAnim() { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    function playClip(full) {
      if (!st.ready) return;
      if (yt && full) { HK.yt.show(st.song, {start: st.start}); return; } // po spėjimo – matomas grotuvas
      var c = full ? {start: st.start, dur: Math.min(30, st.buf.duration - st.start), layer: 0} : clipInfo();
      var btn = HK.$('#play', root), bar = HK.$('#pbar', root), lab = HK.$('.clip-lab', root), vin = HK.$('.vin', root);
      if (busy()) { halt(); return; }
      btn.classList.add('on'); btn.setAttribute('aria-label', 'Stabdyti');
      function spin(on) { if (vin) { if (on) vin.classList.add('on'); else vin.classList.remove('on'); } } // plokštelė sukasi, kol skamba
      function reset() { stopAnim(); spin(false); btn.classList.remove('on'); btn.setAttribute('aria-label', 'Groti'); if (bar) bar.style.width = '0%'; }
      var elapsed;
      if (yt) {
        if (lab && !full) lab.textContent = 'Įsijungia…';
        HK.yt.clip(st.song, {start: c.start, dur: c.dur,
          onplay: function () { if (lab) lab.textContent = c.label; spin(true); },
          onend: reset,
          onerr: function (msg) { reset(); unplayable(msg); }});
        elapsed = HK.yt.elapsed;
      } else {
        var ctx = HK.audioCtx(), t0 = player.play(st.buf, c.start, c.dur, c.layer, reset);
        spin(true);
        elapsed = function () { return ctx.currentTime - t0; };
      }
      (function tick() {
        var p = Math.min(1, Math.max(0, elapsed() / c.dur));
        if (bar) bar.style.width = (p * 100) + '%';
        if (p < 1) raf = requestAnimationFrame(tick);
      })();
    }
    /* „YouTube“ įrašas negroja: dar nespėtą dainą pakeičiam kita, kitaip – raundas neįskaitomas */
    function unplayable(msg) {
      if (!st || st.over) return;
      if (!st.marks.length && spare.length) {
        HK.toast(msg + ' Imama kita daina.');
        deck[done] = spare.shift();
        newRound();
        return;
      }
      st.over = true; st.ok = false; st.void = msg;
      draw();
    }
    function draw() {
      var s = st.song, p = match.cur(), c = clipInfo();
      var pips = [0, 1, 2, 3, 4, 5].map(function (i) { var m = st.marks[i]; return '<i class="pip ' + (m || (i === st.marks.length && !st.over ? 'cur' : '')) + '"></i>'; }).join('');
      var stepList = (kind !== 'a-layers' ? steps.map(fmtSec) : LAYERS.map(function (L) { return L.label; })).map(function (lab, i) {
        return '<li class="' + (i < st.att || st.over ? 'on' : '') + (i === st.att - 1 && !st.over ? ' now' : '') + '">' + esc(lab) + '</li>';
      }).join('');
      var tries = st.marks.map(function (m, i) { return m === 'ok' ? '' : '<li class="' + m + '">' + (m === 'skip' ? 'Praleista' : esc(st.labels[i] || '')) + '</li>'; }).join('');
      var side;
      if (!st.over) {
        side = '<div class="guess"><label for="guess-in">Kokia tai daina?</label><div class="ac"><input id="guess-in" type="text" autocomplete="off" spellcheck="false" placeholder="Rašyk pavadinimą arba atlikėją…">' +
          '<button type="button" class="btn ghost ac-all" data-act="all">Visos</button><div class="ac-list" role="listbox"></div></div>' +
          '<div class="row"><button class="btn" data-act="skip">Praleisti <small>' + (st.att < 6 ? '+ ilgiau' : '') + '</small></button></div>' +
          '<p class="hint">Dabar spėjus – <b>' + HK.pts(7 - st.att) + '</b></p></div>';
      } else {
        side = '<div class="reveal ' + (st.ok ? 'ok' : 'bad') + '"><p class="kicker">' + (st.ok ? 'Atspėta! +' + HK.pts(7 - st.marks.length) : st.void ? 'Daina neįskaityta' : 'Neatspėta') + '</p>' +
          '<h3>' + esc(s.t) + '</h3><p class="by">' + esc(s.a) + (s.y ? ' · ' + esc(HK.yearLabel(s)) : '') + '</p>' +
          (st.void ? '<p class="fact">' + esc(st.void) + '</p>' : (st.fact == null ? (st.fact = HK.fact(s)) : st.fact) ? '<p class="fact">' + esc(st.fact) + '</p>' : '') +
          '<div class="row">' + (st.void ? '' : '<button class="btn" data-act="full">' + (yt ? '▶ Klausyti dainos' : 'Klausyti 30 s') + '</button>') +
          '<button class="btn pri big" data-act="next" autofocus>' + (done + 1 >= total ? 'Rezultatai' : 'Kita daina') + '</button></div></div>';
      }
      var hint = (!st.over && kind === 'a-layers' && st.att >= 6) ? '<p class="ahint">Užuomina: <b>' + esc(s.a) + '</b>' + (s.y ? ' · ' + esc(HK.yearLabel(s)) : '') + '</p>' : '';
      var label = st.err ? esc(st.err) : !st.ready ? 'Kraunama…' : st.over ? (yt ? 'Spausk – skambės visa daina' : 'Visa daina') : esc(c.label);
      root.innerHTML = '<div class="g-top"><div><p class="kicker">Daina ' + (Math.floor(done / match.players.length) + 1) + ' iš ' + Math.ceil(total / match.players.length) + '</p>' +
        (match.solo() ? '' : HK.chip(p)) + '</div><div class="g-score"><b>' + p.score + '</b><span>tšk.</span></div></div>' + HK.scoreboard(match, match.turn % match.players.length) +
        '<div class="clue-main"><div class="player-box"><div class="vin-play">' + HK.vinyl(false) +
        '<button class="playbtn" id="play" data-act="playc" aria-label="Groti"' + (st.ready && !st.void ? '' : ' disabled') + '><span></span></button></div>' +
        '<p class="clip-lab">' + label + '</p><div class="pbar"><i id="pbar"></i></div>' +
        '<ol class="steps">' + stepList + '</ol>' + hint + '</div>' +
        '<div class="clue-side"><div class="pips">' + pips + '</div>' + side + (tries ? '<ul class="tries">' + tries + '</ul>' : '') + '</div></div>';
      if (!st.over) {
        ac = HK.autocomplete(HK.$('#guess-in', root), HK.$('.ac-list', root), candidates, guess, function (c) { return !!st.wrong[c.id]; });
      }
      var f = st.over ? HK.$('[data-act="next"]', root) : HK.$('#play', root);
      if (f && !HK.isTouch) HK.focus(f);
      HK.session.touch();
    }
    function step(mark, label) {
      halt();
      st.marks.push(mark); st.labels[st.marks.length - 1] = label || '';
      if (mark === 'ok') { st.over = true; st.ok = true; }
      else if (st.marks.length >= 6) { st.over = true; st.ok = false; }
      else st.att++;
      if (st.over) {
        var p = match.cur();
        if (st.ok) { p.score += 7 - st.marks.length; p.right++; } else p.wrong++;
      }
      draw();
      if (!st.over) setTimeout(function () { if (st && !st.over && !busy()) playClip(); }, 250);
    }
    function guess(c) {
      if (st.over) return;
      var ok = c.track ? c.track === st.song.track : (c.id === st.song.id);
      if (ok) { HK.sfx('ok'); step('ok'); } else { HK.sfx('bad'); st.wrong[c.id] = 1; step('bad', c.t + ' – ' + c.a); }
    }
    function newRound() {
      var song = deck[done];
      wait = false;
      st = {song: song, att: 1, marks: [], labels: [], wrong: {}, over: false, ok: false, buf: null, start: 0, ready: false};
      if (yt) { // „YouTube“ nereikia iš anksto įkelti – klipas prasideda iš karto
        st.start = HK.yt.clipStart(song, 'hook'); // visada ta pati vieta prie priedainio, ilgėja tik klipas
        st.ready = true;
        draw(); playClip();
        return;
      }
      draw();
      player.load(song.track).then(function (buf) {
        if (!st || st.song !== song) return;
        st.buf = buf; st.ready = true;
        if (kind === 'a-short') st.start = player.firstSound(buf);
        else st.start = Math.max(0, Math.min(buf.duration - 20, buf.duration * (0.3 + Math.random() * 0.2)));
        draw(); playClip();
      }, function (e) { st.err = 'Nepavyko atidaryti failo: ' + (e && e.message ? e.message : 'klaida'); draw(); });
    }
    function next() {
      halt(); if (yt) HK.yt.close();
      done++;
      if (done >= total) { HK.finish({mode: kind, match: match, opts: opts}); return; }
      match.next();
      start();
    }
    function start() {
      if (match.solo()) { newRound(); return; }
      wait = true; root.innerHTML = '';
      HK.turnSplash(root, match, 'Klausosi', newRound);
      HK.session.touch();
    }
    var scr = {
      title: modeOf(kind).name,
      render: function () { return '<section class="game clue audio" id="g"></section>'; },
      mount: function (v) {
        root = HK.$('#g', v);
        if (!total) { HK.go(yt ? 'listen' : 'music'); return; }
        if (st && !wait) draw(); else start(); // draw – tęsiamas žaidimas (dainą paleidžia pats žaidėjas)
      },
      unmount: function () { stopAnim(); halt(); },
      info: function () { return match.info('Daina ' + (Math.floor(done / match.players.length) + 1) + ' iš ' + Math.ceil(total / match.players.length)); },
      acts: {
        playc: function () { playClip(st.over); },
        full: function () { playClip(true); },
        skip: function () { if (!st.over) { HK.sfx('reveal'); step('skip'); } },
        next: next,
        all: function () { if (ac) { ac.open(true); var f = HK.$('.ac-opt', root); if (f) HK.focus(f); } }
      },
      key: function (e, typing) {
        if (!typing && (e.key === ' ' || e.key === 'p') && st && st.ready && !st.void) { playClip(st.over); return true; }
        return false;
      },
      back: function () { HK.confirmQuit(); }
    };
    if (yt) scr.pack = function () { return st || wait ? {deck: HK.ids(deck.slice(0, total).concat(spare)), total: total, match: match.pack(), done: done, wait: wait, st: st && HK.slim(st, 'song')} : null; };
    return scr;
  }
  HK.audioGames['a-short'] = function (o) { return guessGame('a-short', o); };
  HK.audioGames['a-layers'] = function (o) { return guessGame('a-layers', o); };
  HK.audioGames['y-short'] = function (o, saved) { return guessGame('y-short', o, saved); };

  function quickGame(kind, opts, saved) {
    var yt = kind.charAt(0) === 'y';
    var match = new HK.Match(opts.players || ['Tu']);
    var songs = saved ? HK.songsOf(saved.songs) : yt ? HK.freshSongs(HK.yt.songs(opts.packs)) : HK.shuffle(lib.songs());
    var total = saved ? saved.total : Math.min(songs.length, (opts.rounds || 10) * match.players.length);
    var spare = songs.slice(total);
    var limit = opts.time || 15;
    var i = 0, st = null, root = null, timer = null;
    if (saved) { match.load(saved.match); i = saved.i; }
    function clear() { if (timer) { clearInterval(timer); timer = null; } if (yt) HK.yt.stop(); else player.stop(); }
    function options(s) {
      var pool = HK.decoys(s).filter(function (o) { return o.id !== s.id; }); // jau sumaišyta (kalėdinei – pirmiau kalėdinės)
      if (!yt) pool = HK.shuffle(lib.songs().filter(function (o) { return o.track !== s.track; }).concat(pool));
      var labels = [s.t + ' – ' + s.a], seen = {};
      seen[HK.norm(s.t)] = 1;
      pool.forEach(function (o) { if (labels.length < 4 && !seen[HK.norm(o.t)]) { seen[HK.norm(o.t)] = 1; labels.push(o.t + ' – ' + o.a); } });
      var sh = HK.shuffle(labels);
      return {o: sh, a: sh.indexOf(labels[0])};
    }
    /* klipas tikrai skamba – leidžiam atsakinėti ir paleidžiam laikmatį */
    function begin(me) {
      if (st !== me || st.done) return;
      st.live = true; st.t0 = Date.now();
      HK.$('#qlab', root).textContent = 'Klausyk ir rinkis!';
      HK.$$('.quick-top .vin, .quick-top .eqz', root).forEach(function (el) { el.classList.add('on'); }); // garsas tikrai skamba
      HK.$$('.opt', root).forEach(function (b) { b.disabled = false; });
      var bar = HK.$('#tbar', root);
      timer = setInterval(function () {
        var left = limit - (Date.now() - st.t0) / 1000;
        bar.style.width = Math.max(0, left / limit * 100) + '%';
        if (left <= 0) answer(-1);
      }, 100);
    }
    function draw() {
      var s = songs[i], p = match.cur(), q = options(s);
      var me = st = {q: q, done: false, live: false, t0: 0, s: s};
      HK.session.touch();
      root.innerHTML = '<div class="g-top"><div><p class="kicker">Daina ' + (Math.floor(i / match.players.length) + 1) + ' iš ' + Math.ceil(total / match.players.length) + '</p>' +
        (match.solo() ? '' : HK.chip(p)) + '</div><div class="g-score"><b>' + p.score + '</b><span>tšk.</span></div></div>' + HK.scoreboard(match, match.turn % match.players.length) +
        '<div class="timer"><i id="tbar"></i></div><div class="quick-top">' + HK.vinyl(false, 'sm') +
        '<div class="eqz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><p class="clip-lab" id="qlab">' + (yt ? 'Įsijungia…' : 'Kraunama…') + '</p></div>' +
        '<div class="opts">' + q.o.map(function (o, k) { return '<button class="opt" data-act="ans" data-i="' + k + '" disabled><kbd>' + (k + 1) + '</kbd><span>' + esc(o) + '</span></button>'; }).join('') + '</div>' +
        '<div class="after" id="after"></div>';
      if (yt) {
        HK.yt.clip(s, {start: HK.yt.clipStart(s, 'quick'), dur: limit + 2,
          onplay: function () { begin(me); },
          onerr: function (msg) {
            if (st !== me || st.done) return;
            if (spare.length) { HK.toast(msg + ' Imama kita daina.'); songs[i] = spare.shift(); draw(); return; }
            HK.$('#qlab', root).textContent = msg; st.void = true; answer(-1);
          }});
        return;
      }
      player.load(s.track).then(function (buf) {
        if (st !== me) return;
        var start = Math.max(0, Math.min(buf.duration - limit - 1, buf.duration * (0.25 + Math.random() * 0.35)));
        player.play(buf, start, Math.min(limit, buf.duration), 0);
        begin(me);
      }, function () { HK.$('#qlab', root).textContent = 'Nepavyko atidaryti failo'; answer(-1); });
    }
    function answer(k) {
      if (!st || st.done) return;
      st.done = true; if (timer) { clearInterval(timer); timer = null; }
      var p = match.cur(), ok = k === st.q.a, gain = 0;
      if (ok) { gain = 100 + Math.round(100 * Math.max(0, limit - (Date.now() - st.t0) / 1000) / limit); p.score += gain; p.right++; HK.sfx('ok'); }
      else if (!st.void) { p.wrong++; HK.sfx('bad'); }
      HK.$$('.opt', root).forEach(function (b, j) { b.disabled = true; if (j === st.q.a) b.classList.add('right'); else if (j === k) b.classList.add('wrong'); });
      HK.$$('.quick-top .vin, .quick-top .eqz', root).forEach(function (el) { el.classList.remove('on'); });
      HK.$('#after', root).innerHTML = '<p class="verdict ' + (ok ? 'ok' : 'bad') + '">' + (ok ? 'Teisingai! +' + gain : st.void ? 'Daina neįskaityta' : k < 0 ? 'Laikas baigėsi' : 'Neteisingai') + '</p>' +
        '<div class="row">' + (yt && !st.void ? '<button class="btn" data-yt="' + esc(st.s.id) + '">▶ Klausyti dainos</button>' : '') +
        '<button class="btn pri big" data-act="next">' + (i + 1 >= total ? 'Rezultatai' : 'Toliau') + '</button></div>';
      var nb = HK.$('[data-act="next"]', root); if (nb && !HK.isTouch) HK.focus(nb);
      HK.session.touch();
    }
    function next() {
      clear(); if (yt) HK.yt.close();
      i++;
      if (i >= total) { HK.finish({mode: kind, match: match, opts: opts}); return; }
      match.next();
      start();
    }
    function start() {
      st = null;
      if (match.solo()) { draw(); return; }
      root.innerHTML = '';
      HK.turnSplash(root, match, 'Klausosi', draw);
      HK.session.touch();
    }
    var scr = {
      title: modeOf(kind).name,
      render: function () { return '<section class="game trivia audio" id="g"></section>'; },
      mount: function (v) { root = HK.$('#g', v); if (!total) { HK.go(yt ? 'listen' : 'music'); return; } if (saved && saved.over) next(); else start(); },
      unmount: clear,
      info: function () { return match.info('Daina ' + (Math.floor(i / match.players.length) + 1) + ' iš ' + Math.ceil(total / match.players.length)); },
      acts: { ans: function (el) { if (st && st.live) answer(+el.getAttribute('data-i')); }, next: function () { if (st && st.done) next(); } },
      key: function (e, typing) {
        if (typing || !st || st.done || !st.live) return false;
        if (/^[1-4]$/.test(e.key)) { answer(+e.key - 1); return true; }
        return false;
      },
      back: function () { HK.confirmQuit(); }
    };
    if (yt) scr.pack = function () { return {songs: HK.ids(songs.slice(0, total).concat(spare.slice(0, 10))), total: total, match: match.pack(), i: i, over: !!(st && st.done)}; }; // over – į šią dainą jau atsakyta
    return scr;
  }
  HK.audioGames['a-quick'] = function (o) { return quickGame('a-quick', o); };
  HK.audioGames['y-quick'] = function (o, saved) { return quickGame('y-quick', o, saved); };

  // biblioteką paruošiame iš anksto, kad pasiūlymuose būtų ir tavo dainos
  lib.init();
})(window.HK);
