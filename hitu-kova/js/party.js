/* Hitų kova – „Kova telefonais“: iki 4 draugų prisijungia savo telefonais per QR kodą.
 *
 * Didysis ekranas (televizorius ar kompiuteris) yra VEDĖJAS: rodo klausimus, groja dainas, skaičiuoja taškus.
 * Telefonai – pulteliai su keturiais mygtukais. Žinutes tarp jų perduoda mažas serveris (server/rooms.py):
 *   vedėjas   --POST api/room/KODAS/send-->  serveris  --nuolatinis srautas (EventSource)-->  telefonai
 *   telefonas --POST api/room/KODAS/send-->  serveris  --nuolatinis srautas-->                 vedėjas
 * Vedėjas visada siunčia PILNĄ būseną (ne pokyčius). Serveris paskutinę prisimena ir atiduoda telefonui,
 * kuris prisijungia iš naujo (perkrovus puslapį ar dingus ryšiui), todėl niekas nepasimeta.
 * claude.ai puslapyje ir atidarius failą iš disko serverio nėra, todėl ten šis režimas paslėptas.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;
  HK.games = HK.games || {};

  var P = HK.party = {state: 'off', max: 4}; // off – netikrinta, checking – tikrinama, ok – serveris yra, no – nėra
  var listeners = [];
  // versija iš <script src="js/party.js?v=…">, kad po atnaujinimo ir QR biblioteka būtų imama nauja
  var VER = (/[?&]v=([^&#]+)/.exec(document.currentScript ? document.currentScript.src : '') || [])[1] || '';
  var LETTERS = ['A', 'B', 'C', 'D'];
  var EQ = '<div class="eqz on" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';

  P.on = function () { return P.state === 'checking' || P.state === 'ok'; };
  P.onChange = function (fn) { listeners.push(fn); };
  function changed() { listeners.forEach(function (fn) { try { fn(P.state); } catch (e) { /* */ } }); }
  function cap(s) { s = String(s || 'Klaida'); return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.'); }

  /* ---------- Ryšys su serveriu ---------- */
  // XMLHttpRequest, o ne fetch – veikia ir senose televizorių naršyklėse
  function api(path, body) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open(body ? 'POST' : 'GET', path, true);
      x.timeout = 10000;
      if (body) x.setRequestHeader('Content-Type', 'application/json');
      x.onload = function () {
        var d = null;
        try { d = JSON.parse(x.responseText); } catch (e) { d = null; }
        if (x.status >= 200 && x.status < 300 && d) res(d);
        else rej({status: x.status, error: d && d.error ? d.error : 'serveris atsakė klaida ' + x.status});
      };
      x.onerror = x.ontimeout = function () { rej({status: 0, error: 'nėra ryšio su serveriu'}); };
      x.send(body ? JSON.stringify(body) : null);
    });
  }
  P.check = function () {
    if (P.state !== 'off') return;
    if (window.claude || location.protocol === 'file:' || /[?&]rooms=0/.test(location.search) || !window.EventSource) { P.state = 'no'; return; }
    P.state = 'checking';
    api('api/ping').then(function (r) {
      P.state = r.ok ? 'ok' : 'no';
      if (r.max) P.max = r.max;
      changed();
    }, function () { P.state = 'no'; changed(); });
  };
  /* Nuolatinis srautas: serveris rašo žinutes, o naršyklė, dingus ryšiui, prisijungia iš naujo pati.
     Jei serveris atsako klaida (kambario nebėra), EventSource užsidaro visam laikui (readyState 2) – tada gone(). */
  function listen(room, id, key, on) {
    var es;
    try {
      es = new EventSource('api/room/' + room + '/events?id=' + encodeURIComponent(id) + '&key=' + encodeURIComponent(key));
    } catch (e) {
      setTimeout(on.gone, 0);
      return {close: function () { /* */ }};
    }
    es.onmessage = function (e) {
      var m = null;
      try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m) on.msg(m);
    };
    es.onopen = function () { on.state(true); };
    es.onerror = function () {
      if (es.readyState === 2) { es.close(); on.gone(); } else on.state(false);
    };
    return es;
  }

  /* sessionStorage – kiekvienam naršyklės skirtukui atskirai; išlieka perkrovus puslapį */
  var ss = {
    get: function (k) { try { var v = window.sessionStorage.getItem('hk.' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set: function (k, v) {
      try { if (v == null) window.sessionStorage.removeItem('hk.' + k); else window.sessionStorage.setItem('hk.' + k, JSON.stringify(v)); } catch (e) { /* */ }
    }
  };

  /* Ekranas neužgęsta, kol žaidžiama (jei naršyklė leidžia) */
  var wakeWanted = false, wakeLock = null, wakeAsking = false;
  function wake(on) {
    wakeWanted = on;
    try {
      if (on && !wakeLock && !wakeAsking && navigator.wakeLock && document.visibilityState === 'visible') {
        wakeAsking = true;
        navigator.wakeLock.request('screen').then(function (l) {
          wakeAsking = false;
          if (!wakeWanted) { l.release(); return; }
          wakeLock = l;
          l.addEventListener('release', function () { wakeLock = null; });
        }, function () { wakeAsking = false; });
      } else if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
    } catch (e) { wakeAsking = false; }
  }
  document.addEventListener('visibilitychange', function () { if (wakeWanted && document.visibilityState === 'visible') wake(true); });
  function buzz(p) { // naršyklės leidžia vibruoti tik žmogui jau palietus puslapį
    try {
      var ua = navigator.userActivation;
      if (navigator.vibrate && (!ua || ua.hasBeenActive)) navigator.vibrate(p);
    } catch (e) { /* */ }
  }

  /* QR biblioteka (qrcode-generator, MIT) įkeliama tik vedėjui – telefonams jos nereikia */
  var qrWait = null, qrCache = {};
  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    if (qrWait) return qrWait;
    qrWait = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'js/vendor/qrcode.js' + (VER ? '?v=' + VER : '');
      s.onload = function () { if (window.qrcode) res(); else { qrWait = null; rej(); } };
      s.onerror = function () { qrWait = null; rej(); };
      document.head.appendChild(s);
    });
    return qrWait;
  }
  function qrSvg(text) {
    if (qrCache[text]) return qrCache[text];
    var q = window.qrcode(0, 'M'); // 0 – dydį parenka pati; M – atlaiko ~15 % pažeistų taškų
    q.addData(text);
    q.make();
    return (qrCache[text] = q.createSvgTag({cellSize: 4, margin: 16, scalable: true, title: 'QR kodas prisijungti telefonu'}));
  }
  function joinUrl(code) { return location.protocol + '//' + location.host + location.pathname + '?k=' + code; }
  function codeOf(s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
  function chip(p) { return '<span class="chip" style="--pc:' + esc(p.color) + '"><i></i>' + esc(p.name) + '</span>'; }

  /* ---------- Paleidimas: ar šis puslapis turi grįžti į kambarį? ---------- */
  function savedJoin() {
    var j = HK.store.get('pj', null);
    return j && j.room && j.id && j.key && Date.now() - (j.t || 0) < 3 * 3600 * 1000 ? j : null;
  }
  P.urlCode = function () { var m = /[?&]k=([A-Za-z]{4})(?:[&#]|$)/.exec(location.search); return m ? m[1].toUpperCase() : ''; };
  P.boot = function () {
    if (P.state === 'no') return null;
    var code = P.urlCode();
    if (code) return {join: code};               // nuskenuotas QR kodas
    var pj = savedJoin();
    if (pj) return {join: pj.room, auto: true};  // telefonas perkrautas žaidimo metu
    var h = ss.get('host');
    if (h && h.room && h.key) return {host: h.cfg || {}}; // didysis ekranas perkrautas
    return null;
  };
  /* Vedėjas išėjo iš nustatymų neprasidėjus naujam žaidimui – kambarį uždarom */
  P.endHosting = function () {
    var h = ss.get('host');
    if (!h) return;
    ss.set('host', null);
    api('api/room/' + h.room + '/leave', {id: 'host', key: h.key}).then(null, function () { /* */ });
  };
  function cleanUrl() {
    if (!/[?&]k=/.test(location.search) || !window.history || !history.replaceState) return;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* */ }
  }

  /* ======================================================================
   * VEDĖJAS – didysis ekranas
   * ====================================================================== */
  HK.games.phones = function (opts) {
    var src = opts.src !== 'trivia' && HK.yt && HK.yt.possible() ? 'songs' : 'trivia';
    var rounds = opts.rounds || 10, limit = opts.time || 15, packs = opts.packs || [];
    var AUTO = 12; // po kiek sekundžių pats rodomas kitas klausimas
    var saved = ss.get('host');
    var room = null, key = null, es = null, alive = true, keep = false, recovering = false, started = false;
    var online = false, netT = null;
    var roster = [], color = {}, score = {};
    var phase = 'connecting', why = '', cur = null;
    var qs = [], spare = [], qi = -1, q = null, qid = Date.now(), t0 = 0, answers = {};
    var timer = null, auto = null, soonT = null, root = null;

    /* ----- žaidėjai ----- */
    function sync() {
      var ids = {};
      roster.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(color).forEach(function (id) { if (!ids[id]) { delete color[id]; delete score[id]; } }); // išėjusiųjų spalvos atsilaisvina
      roster.forEach(function (p) {
        if (!color[p.id]) color[p.id] = freeColor();
        if (!score[p.id]) score[p.id] = {score: 0, right: 0, wrong: 0};
      });
    }
    function freeColor() {
      var used = {};
      Object.keys(color).forEach(function (id) { used[color[id]] = 1; });
      for (var i = 0; i < HK.COLORS.length; i++) if (!used[HK.COLORS[i]]) return HK.COLORS[i];
      return HK.COLORS[0];
    }
    function players(ranked) {
      var list = roster.map(function (p) {
        return {id: p.id, name: p.name, color: color[p.id], score: score[p.id] ? score[p.id].score : 0, online: !!p.online};
      });
      if (ranked) {
        list.sort(function (a, b) { return b.score - a.score; });
        list.forEach(function (p, i) { p.place = i > 0 && list[i - 1].score === p.score ? list[i - 1].place : i + 1; });
      }
      return list;
    }

    /* ----- siuntimas telefonams: po vieną, o laukiant lieka tik naujausia būsena ----- */
    var busy = false, queued = null;
    function send(state) { queued = state; pump(); }
    function pump() {
      if (busy || !queued || !room) return;
      var s = queued;
      queued = null; busy = true;
      api('api/room/' + room + '/send', {id: 'host', key: key, data: s}).then(function () {
        busy = false; pump();
      }, function (e) {
        busy = false;
        if (!queued) queued = s;
        if (!alive && !keep) return;
        if (e.status === 404 || e.status === 403) recover(); else setTimeout(pump, 1500);
      });
    }

    /* ----- kambarys ----- */
    function connect() {
      phase = 'connecting'; draw();
      api('api/room', saved ? {room: saved.room, key: saved.key} : {}).then(function (r) {
        if (!alive) return;
        joined(r);
        toLobby();
      }, function (e) {
        if (!alive) return;
        phase = 'lost';
        why = e.status === 0 || e.status === 404 || e.status >= 500 ? 'Kambarių serveris nepasiekiamas.' : cap(e.error);
        draw();
      });
    }
    function joined(r) {
      room = r.room; key = r.key; saved = {room: room, key: key};
      ss.set('host', {room: room, key: key, cfg: opts});
      if (!r.resumed) { roster = []; color = {}; score = {}; }
      openStream();
    }
    function openStream() {
      if (es) es.close();
      es = listen(room, 'host', key, {
        msg: onMsg,
        state: net,
        gone: function () { es = null; net(false); recover(); }
      });
    }
    function recover() { // serveris nebeturi kambario arba neįleido – bandom atkurti tą patį
      if (!alive || recovering || !room) return;
      recovering = true;
      api('api/room', {room: room, key: key}).then(function (r) {
        recovering = false;
        if (!alive) return;
        joined(r);
        if (r.resumed) { pump(); return; }
        // kambarys dingo (pvz., perkrautas serveris): naujas kodas, telefonai turi prisijungti iš naujo
        HK.toast('Kambarys sukurtas iš naujo – prisijunkite telefonais dar kartą');
        toLobby();
      }, function () {
        recovering = false;
        if (alive) setTimeout(recover, 3000);
      });
    }
    function net(ok) {
      online = ok;
      clearTimeout(netT);
      if (ok) paintNet(); else netT = setTimeout(paintNet, 2500); // trumpo trūkčiojimo nerodom
    }
    function paintNet() {
      var el = root && HK.$('#ph-net', root);
      if (el) el.hidden = online || phase === 'lost' || phase === 'connecting';
    }
    function closeRoom() {
      ss.set('host', null);
      if (room) api('api/room/' + room + '/leave', {id: 'host', key: key}).then(null, function () { /* */ });
      room = null;
    }

    function onMsg(m) {
      if (m.type === 'roster') {
        roster = m.players || [];
        sync();
        if (phase === 'lobby') { cur = lobbyState(); send(cur); drawSlots(); }
        else if (phase === 'q') { sendQ(); drawWho(); if (allIn()) soon(); }
        else if (cur) { cur.players = players(cur.t === 'res' || cur.t === 'end'); send(cur); }
      } else if (m.type === 'msg') onAnswer(m.from, m.data || {});
    }

    /* ----- žaidimo eiga ----- */
    function lobbyState(note) { return {t: 'lobby', players: players(), src: src, rounds: rounds, note: note || ''}; }
    function toLobby() {
      stopRound();
      phase = 'lobby';
      cur = lobbyState();
      send(cur);
      draw();
      if (src === 'songs') HK.yt.warm(); // grotuvas pasiruošia, kol jungiasi telefonai
    }
    function startGame() {
      if (!roster.length) { HK.toast('Pirmiausia prisijunkite telefonais – nuskenuokite QR kodą'); return; }
      if (src === 'songs' && !(HK.yt && HK.yt.possible())) { src = 'trivia'; HK.toast('„YouTube“ neveikia – žaisime viktoriną'); }
      roster.forEach(function (p) { score[p.id] = {score: 0, right: 0, wrong: 0}; });
      if (src === 'songs') {
        var pool = HK.freshSongs(HK.yt.songs(packs));
        qs = pool.slice(0, rounds).map(HK.songQ);
        spare = pool.slice(qs.length); // atsarginės dainos, jei kurios nors įrašas negroja
      } else { qs = HK.makeQuestions(rounds, packs); spare = []; }
      qi = -1;
      HK.sfx('tap');
      next();
    }
    function next() {
      stopRound();
      if (src === 'songs' && !HK.yt.possible()) { // „YouTube“ dingo žaidimo viduryje – likusieji klausimai viktorinos
        src = 'trivia';
        qs = qs.slice(0, qi + 1).concat(HK.makeQuestions(Math.max(0, qs.length - qi - 1), packs));
        HK.toast('„YouTube“ neveikia – toliau viktorina');
      }
      qi++;
      if (qi >= qs.length) { finish(); return; }
      q = qs[qi]; qid++; answers = {};
      if (src !== 'songs') { begin(); return; }
      phase = 'get';
      cur = {t: 'get', id: qid, n: qi + 1, of: qs.length, players: players()};
      send(cur);
      draw();
      var my = qid;
      HK.yt.clip(q.s, {start: HK.yt.clipStart(q.s, 'quick'), dur: limit + AUTO + 3, // skamba ir rodant atsakymą
        onplay: function () { if (my === qid && phase === 'get') begin(); },
        onerr: function (msg) { if (my === qid && phase === 'get') swap(msg); }
      });
    }
    function swap(msg) { // daina negroja – imam atsarginę, o jei jų nebėra, šį klausimą praleidžiam
      if (spare.length) { HK.toast(msg + ' Imama kita daina.'); qs[qi] = HK.songQ(spare.shift()); }
      else { HK.toast(msg); qs.splice(qi, 1); }
      qi--;
      next();
    }
    function begin() {
      phase = 'q'; t0 = Date.now();
      sendQ();
      draw();
      timer = setInterval(tickQ, 100);
    }
    function sendQ() {
      var left = Math.max(0, limit - (Date.now() - t0) / 1000);
      cur = {t: 'q', id: qid, n: qi + 1, of: qs.length, src: src, q: q.q, x: q.x || '', o: q.o, dur: limit, left: Math.round(left * 10) / 10,
        done: Object.keys(answers), players: players()};
      send(cur);
    }
    function tickQ() {
      var left = limit - (Date.now() - t0) / 1000;
      var bar = HK.$('#ph-bar', root), sec = HK.$('#ph-sec', root);
      if (bar) bar.style.width = Math.max(0, left / limit * 100) + '%';
      if (sec) sec.textContent = String(Math.max(0, Math.ceil(left)));
      if (left <= 0) reveal();
    }
    function onAnswer(from, d) {
      // tik dabartiniam klausimui, tik pirmas atsakymas, tik šio kambario žaidėjui
      if (d.t !== 'a' || phase !== 'q' || d.id !== qid || !score[from] || answers[from]) return;
      var i = d.i;
      if (typeof i !== 'number' || i !== Math.floor(i) || i < 0 || i >= q.o.length) return;
      answers[from] = {i: i, ms: Date.now() - t0};
      HK.sfx('tick');
      sendQ();
      drawWho();
      if (allIn()) soon();
    }
    function allIn() { // visi prisijungę (ir jau atsakę, bet atsijungę) atsakė
      var list = roster.filter(function (p) { return p.online || answers[p.id]; });
      return list.length > 0 && list.every(function (p) { return !!answers[p.id]; });
    }
    function soon() {
      if (soonT) return;
      var my = qid;
      soonT = setTimeout(function () { soonT = null; if (phase === 'q' && my === qid) reveal(); }, 700);
    }
    function reveal() {
      if (phase !== 'q') return;
      clearInterval(timer); timer = null;
      phase = 'res';
      var picks = {}, gains = {};
      roster.forEach(function (p) {
        var a = answers[p.id], s = score[p.id];
        if (!a || !s) return;
        picks[p.id] = a.i;
        if (a.i === q.a) { // 100 taškų ir iki 100 papildomų už greitį
          var g = 100 + Math.round(100 * Math.max(0, limit - a.ms / 1000) / limit);
          s.score += g; s.right++; gains[p.id] = g;
        } else { s.wrong++; gains[p.id] = 0; }
      });
      cur = {t: 'res', id: qid, n: qi + 1, of: qs.length, a: q.a, text: q.o[q.a], by: src === 'songs' && q.s ? q.s.a : '',
        picks: picks, gains: gains, last: qi + 1 >= qs.length, players: players(true)};
      send(cur);
      HK.sfx('reveal');
      draw();
      startAuto();
    }
    function startAuto() {
      var end = Date.now() + AUTO * 1000;
      auto = setInterval(function () {
        var left = Math.ceil((end - Date.now()) / 1000);
        var b = HK.$('#ph-next', root);
        if (b) b.textContent = nextLabel() + ' (' + Math.max(0, left) + ')';
        if (left <= 0) next();
      }, 250);
    }
    function stopAuto() {
      if (!auto) return;
      clearInterval(auto); auto = null;
      var b = HK.$('#ph-next', root);
      if (b) b.textContent = nextLabel();
    }
    function nextLabel() { return qi + 1 >= qs.length ? 'Rezultatai' : 'Toliau'; }
    function finish() {
      stopRound();
      phase = 'end';
      var rank = players(true);
      cur = {t: 'end', players: rank};
      send(cur);
      if (rank.length && HK.saveRecords) HK.saveRecords('phones', rank, {rounds: qs.length, time: limit, packs: packs});
      HK.sfx('win');
      draw();
    }
    function stopRound() {
      if (timer) clearInterval(timer);
      if (auto) clearInterval(auto);
      if (soonT) clearTimeout(soonT);
      timer = auto = soonT = null;
      if (HK.yt && HK.yt.stop) HK.yt.stop();
    }

    /* ----- piešimas ----- */
    function unit(n) {
      return src === 'songs' ? n + ' ' + HK.plural(n, 'daina', 'dainos', 'dainų') : n + ' ' + HK.plural(n, 'klausimas', 'klausimai', 'klausimų');
    }
    function summary() {
      return (src === 'songs' ? 'Dainos iš klausos' : 'Viktorina') + ' · ' + unit(rounds) + ' · ' + limit + ' s · ' + HK.packLabel(packs);
    }
    function draw() {
      if (!root) return;
      var h;
      if (phase === 'connecting') h = '<div class="ph-wait">' + EQ + '<p>Kuriamas kambarys…</p></div>';
      else if (phase === 'lost') {
        h = '<div class="ph-wait"><h2>Nepavyko sukurti kambario</h2><p>' + esc(why) + '</p>' +
          '<p class="f-note">Kova telefonais veikia tik žaidimo svetainėje, kurioje įjungtas kambarių serveris.</p>' +
          '<div class="row"><button class="btn" data-act="home">Atgal</button><button class="btn pri" data-act="retry" autofocus>Bandyti dar kartą</button></div></div>';
      } else if (phase === 'lobby') h = lobbyHtml();
      else if (phase === 'get' || phase === 'q') h = askHtml();
      else if (phase === 'res') h = resHtml();
      else h = endHtml();
      root.innerHTML = h + '<p class="ph-net" id="ph-net" role="status" hidden>Ryšys su serveriu nutrūko – jungiamasi iš naujo…</p>';
      paintNet();
      if (phase === 'lobby') paintQr();
      if (phase === 'q') tickQ();
      if (!HK.isTouch) {
        var f = HK.$('[autofocus]', root);
        if (f) HK.focus(f, {preventScroll: true});
      }
    }
    function lobbyHtml() {
      return '<div class="ph-lobby"><div class="ph-join"><div class="ph-qr" id="ph-qr"></div>' +
        '<p class="ph-code-l">Kambario kodas</p><p class="ph-code">' + esc(room) + '</p>' +
        '<p class="f-note">Nuskenuok QR kodą telefono kamera arba atsidaryk <b>' + esc(location.host) + '</b>, spausk „Prisijungti prie kambario“ ir įvesk kodą.</p></div>' +
        '<div class="ph-side"><p class="kicker">' + esc(summary()) + '</p><h1>Prisijunkite telefonais!</h1>' +
        '<ol class="ph-slots" id="ph-slots">' + slotsHtml() + '</ol>' +
        '<div class="row"><button class="btn ghost" data-act="quit">Baigti</button>' +
        '<button class="btn pri big" data-act="start" id="ph-start" autofocus>Pradėti žaidimą</button></div></div></div>';
    }
    function slotsHtml() {
      var list = players(), out = '';
      for (var i = 0; i < Math.max(P.max, list.length); i++) {
        var p = list[i];
        if (p) {
          out += '<li class="' + (p.online ? '' : 'off') + '" style="--pc:' + p.color + '"><b>' + esc(p.name) + '</b>' +
            '<span>' + (p.online ? 'prisijungė' : 'ryšys nutrūko') + '</span>' +
            '<button class="btn ghost x" data-act="kick" data-id="' + esc(p.id) + '" aria-label="Pašalinti: ' + esc(p.name) + '">×</button></li>';
        } else out += '<li class="free"><b>Laisva vieta</b></li>';
      }
      return out;
    }
    function drawSlots() {
      var el = root && HK.$('#ph-slots', root);
      if (!el) return;
      var had = el.contains(document.activeElement);
      el.innerHTML = slotsHtml();
      if (had && !HK.isTouch) HK.focus(HK.$('#ph-start', root));
    }
    function paintQr() {
      var box = HK.$('#ph-qr', root), code = room;
      if (!box) return;
      loadQr().then(function () {
        if (code !== room || !document.body.contains(box)) return;
        try { box.innerHTML = qrSvg(joinUrl(code)); } catch (e) { box.innerHTML = '<p class="f-note">QR kodo nupiešti nepavyko – naudokite kambario kodą.</p>'; }
      }, function () { box.innerHTML = '<p class="f-note">QR kodo įkelti nepavyko – naudokite kambario kodą.</p>'; });
    }
    function head(res) {
      var left = phase === 'q' ? Math.max(0, Math.ceil(limit - (Date.now() - t0) / 1000)) : limit;
      return '<div class="g-top"><div><p class="kicker">' + (src === 'songs' ? 'Daina ' : 'Klausimas ') + (qi + 1) + ' / ' + qs.length + '</p>' +
        '<h2 class="ph-q">' + HK.qHtml(q) + '</h2></div>' +
        (res ? '' : '<div class="g-score"><b id="ph-sec">' + left + '</b><span>sek.</span></div>') + '</div>' +
        (res ? '' : '<div class="timer"><i id="ph-bar"></i></div>');
    }
    function optsHtml(res) {
      var list = res ? players() : [];
      return '<div class="ph-opts">' + q.o.map(function (o, k) {
        var cls = 'ph-o oc' + k + (res ? (k === q.a ? ' right' : ' dim') : '');
        var who = list.filter(function (p) { return cur.picks && cur.picks[p.id] === k; });
        return '<div class="' + cls + '"><span class="ph-l">' + LETTERS[k] + '</span>' +
          '<span class="ph-t">' + (phase === 'get' ? '…' : esc(o)) + '</span>' + (res && k === q.a ? '<span class="ph-ok" aria-label="teisingas">✓</span>' : '') +
          (who.length ? '<span class="ph-picks">' + who.map(chip).join('') + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    function whoHtml() {
      var n = Object.keys(answers).length;
      return '<div class="ph-who" id="ph-who">' + players().map(function (p) {
        var did = !!answers[p.id];
        return '<span class="ph-p' + (did ? ' did' : '') + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '"><i></i>' + esc(p.name) + (did ? ' ✓' : '') + '</span>';
      }).join('') + '<span class="ph-cnt">Atsakė ' + n + ' iš ' + roster.length + '</span></div>';
    }
    function drawWho() {
      var el = root && HK.$('#ph-who', root);
      if (el) el.outerHTML = whoHtml();
    }
    function askHtml() {
      var stage = '';
      if (src === 'songs') {
        stage = '<div class="ph-stage">' + HK.vinyl(phase === 'q', 'sm') + '<div class="eqz' + (phase === 'q' ? ' on' : '') + '" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
          '<p>' + (phase === 'q' ? 'Klausykitės ir spauskite telefonuose!' : 'Daina tuoj prasidės…') + '</p></div>';
      }
      return head(false) + stage + optsHtml(false) + whoHtml() +
        (phase === 'get' ? '<div class="row end"><button class="btn ghost" data-act="skip">Praleisti dainą</button></div>' : '');
    }
    function resHtml() {
      var s = q.s, info;
      if (src === 'songs') info = '<p class="kicker">Skambėjo</p><h3>„' + esc(s.t) + '“</h3><p class="by">' + esc(s.a) + '</p>' + (q.fact ? '<p class="fact">' + esc(q.fact) + '</p>' : '');
      else info = '<p class="kicker">Teisingas atsakymas</p><h3>' + esc(q.o[q.a]) + '</h3>' + (q.f ? '<p class="fact">' + esc(q.f) + '</p>' : '');
      if (s) info += HK.listenHtml(s);
      var board = '<ol class="ph-board">' + cur.players.map(function (p) {
        var g = cur.gains[p.id];
        var tag = g > 0 ? '<em class="up">+' + g + '</em>' : g === 0 ? '<em class="no">✗</em>' : '<em class="no">–</em>';
        return '<li style="--pc:' + p.color + '"><span class="place">' + p.place + '</span><span class="pn">' + esc(p.name) + '</span>' + tag + '<b>' + p.score + '</b></li>';
      }).join('') + '</ol>';
      return head(true) + optsHtml(true) + '<div class="ph-res"><div class="reveal">' + info + '</div>' + board + '</div>' +
        '<div class="row end"><button class="btn ghost" data-act="quit">Baigti</button>' +
        '<button class="btn pri big" data-act="next" id="ph-next" autofocus>' + nextLabel() + ' (' + AUTO + ')</button></div>';
    }
    function endHtml() {
      var rank = cur.players, tie = rank[1] && rank[1].score === rank[0].score;
      return '<div class="results"><p class="kicker">Kova telefonais · ' + esc(summary()) + '</p>' +
        '<h1>' + (!rank.length ? 'Žaidimas baigtas' : tie ? 'Lygiosios!' : 'Laimėjo ' + esc(rank[0].name) + '!') + '</h1>' +
        '<ol class="podium">' + rank.map(function (p) {
          return '<li style="--pc:' + p.color + '"><span class="place">' + p.place + '</span><span class="pn">' + esc(p.name) + '</span><b>' + p.score + '</b></li>';
        }).join('') + '</ol>' +
        '<div class="row"><button class="btn pri big" data-act="again" autofocus>Žaisti dar kartą</button>' +
        '<button class="btn" data-act="settings">Keisti nustatymus</button><button class="btn ghost" data-act="quit">Baigti</button></div></div>';
    }

    /* ----- valdymas ----- */
    function kick(id) {
      var p = roster.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      HK.modal('<h3>Pašalinti žaidėją „' + esc(p.name) + '“?</h3><p>Šis telefonas bus atjungtas, o jo vieta atsilaisvins.</p>' +
        '<div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="kick-yes">Pašalinti</button></div>');
      HK.$('#kick-yes').addEventListener('click', function () {
        HK.modalClose();
        api('api/room/' + room + '/leave', {id: 'host', key: key, kick: id}).then(null, function (e) { HK.toast(cap(e.error)); });
      });
    }
    function quit() {
      if (phase === 'lost' || phase === 'connecting' || (phase === 'lobby' && !roster.length)) { HK.go('home'); return; }
      HK.modal('<h3>Baigti kovą?</h3><p>Kambarys bus uždarytas, o telefonai atsijungs.</p>' +
        '<div class="row"><button class="btn" data-close autofocus>Tęsti</button><button class="btn pri" id="quit-yes">Baigti</button></div>');
      HK.$('#quit-yes').addEventListener('click', function () { HK.modalClose(); HK.go('home'); });
    }

    return {
      title: 'Kova telefonais',
      render: function () { return '<section class="game ph-host" id="ph"></section>'; },
      mount: function (v) {
        root = HK.$('#ph', v);
        // pažiūrėti dainos vaizdo klipą – tada kitas klausimas pats nebeprasideda
        root.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-yt]')) stopAuto(); });
        if (started) { draw(); return; } // perpiešta iš naujo – žaidimas tęsiasi
        started = true;
        wake(true);
        connect();
      },
      unmount: function () {
        alive = false;
        stopRound();
        clearTimeout(netT);
        wake(false);
        if (es) { es.close(); es = null; }
        if (!keep) closeRoom();
      },
      acts: {
        start: function () { if (phase === 'lobby') startGame(); },
        again: function () { if (phase === 'end') startGame(); },
        next: function () { if (phase === 'res') { stopAuto(); next(); } },
        skip: function () { if (phase === 'get') swap('Daina praleista.'); },
        quit: quit,
        kick: function (el) { kick(el.getAttribute('data-id')); },
        settings: function () { keep = true; send(lobbyState('Keičiami žaidimo nustatymai…')); HK.go('setup', 'phones'); },
        retry: function () { saved = ss.get('host'); connect(); },
        home: function () { HK.go('home'); }
      },
      back: quit
    };
  };

  /* ======================================================================
   * TELEFONAS – pultelis
   * ====================================================================== */
  HK.partyJoin = function (code0, autoJoin) {
    var pj = savedJoin(), code = codeOf(code0) || (pj ? pj.room : '');
    if (pj && pj.room !== code) { // nuskenuotas kito kambario kodas – iš senojo išeinam
      api('api/room/' + pj.room + '/leave', {id: pj.id, key: pj.key}).then(null, function () { /* */ });
      HK.store.set('pj', null);
      pj = null;
    }
    var nameV = HK.store.get('pname', '') || '';
    var me = null, es = null, st = null, view = pj ? 'joining' : 'form', err = '', shown = '';
    var hostOn = true, netOk = true, netT = null, retryT = null, cd = null, deadline = 0;
    var mine = {}, heard = {}, root = null, alive = true;

    function join(name, creds) {
      view = 'joining'; err = ''; draw();
      var body = {name: name};
      if (creds) { body.id = creds.id; body.key = creds.key; }
      api('api/room/' + code + '/join', body).then(function (r) {
        if (!alive) return;
        me = {room: code, id: r.id, key: r.key, name: r.name, t: Date.now()};
        pj = me;
        HK.store.set('pj', me);
        HK.store.set('pname', name);
        cleanUrl();
        view = 'live';
        wake(true);
        open();
        draw();
      }, function (e) {
        if (!alive) return;
        if (creds && e.status !== 0) { HK.store.set('pj', null); pj = null; } // vieta dingo; be ryšio – dar bandysim su ja
        if (creds && autoJoin && e.status === 404) { HK.go('home'); HK.toast('Ankstesnis kambarys jau uždarytas'); return; }
        err = e.status === 404 ? 'Kambario ' + code + ' nėra. Patikrink kodą didžiajame ekrane.' :
          e.status === 409 ? 'Kambarys pilnas – jame jau ' + P.max + ' žaidėjai.' :
          e.status === 0 ? 'Nėra ryšio su serveriu. Patikrink internetą ir bandyk dar kartą.' : cap(e.error);
        view = 'form'; draw();
      });
    }
    function open() {
      if (es) es.close();
      es = listen(me.room, me.id, me.key, {
        msg: onMsg,
        state: net,
        gone: function () { es = null; net(false); recheck(); }
      });
    }
    function recheck() { // serveris neįleido: gal kambarys uždarytas, o gal mus pašalino?
      if (!alive || view !== 'live') return;
      api('api/room/' + me.room + '/join', {name: me.name, id: me.id, key: me.key}).then(function (r) {
        if (!alive || view !== 'live') return;
        me.id = r.id; me.key = r.key; me.t = Date.now();
        HK.store.set('pj', me);
        retryT = setTimeout(open, 1000);
      }, function (e) {
        if (!alive || view !== 'live') return;
        if (e.status === 404) ended('closed'); else retryT = setTimeout(recheck, 3000);
      });
    }
    function net(ok) {
      netOk = ok;
      clearTimeout(netT);
      if (ok) paintNet(); else netT = setTimeout(paintNet, 2500);
    }
    function paintNet() {
      var el = root && HK.$('#pj-net', root);
      if (!el) return;
      var msg = view !== 'live' ? '' : !netOk ? 'Ryšys nutrūko – jungiamasi iš naujo…' : !hostOn ? 'Didysis ekranas atsijungė – palauk, kol jis vėl prisijungs.' : '';
      el.textContent = msg;
      el.hidden = !msg;
    }
    function onMsg(m) {
      if (m.type === 'hello') { hostOn = !!m.host; paintNet(); }
      else if (m.type === 'host') { hostOn = !!m.online; paintNet(); }
      else if (m.type === 'state' && m.data) { st = m.data; onState(); }
      else if (m.type === 'closed') ended('closed');
      else if (m.type === 'kicked') ended('kicked');
    }
    function onState() {
      if (st.t === 'q') {
        deadline = Date.now() + (typeof st.left === 'number' ? st.left : st.dur) * 1000;
        var did = (st.done || []).indexOf(me.id) >= 0;
        if (did && mine[st.id] == null) mine[st.id] = -1; // atsakyta prieš perkraunant – kuris, nebežinom
        // tas pats klausimas (kažkas atsakė): nepiešiam iš naujo, kad nepradingtų paspaudimas
        if (shown === 'q' + st.id && !(did && HK.$('.pj-o:not([disabled])', root))) { paintMe(); return; }
        if (!heard['q' + st.id]) { heard['q' + st.id] = 1; buzz(30); }
      }
      if (st.t === 'res' && !heard['r' + st.id]) {
        heard['r' + st.id] = 1;
        var g = st.gains ? st.gains[me.id] : undefined;
        if (g > 0) { HK.sfx('ok'); buzz([40, 60, 40]); } else if (g === 0) { HK.sfx('bad'); buzz(150); }
      }
      draw();
    }
    function ended(kind) {
      if (es) { es.close(); es = null; }
      HK.store.set('pj', null);
      pj = null;
      cleanUrl();
      wake(false);
      view = kind;
      draw();
    }
    function leave() {
      if (me) api('api/room/' + me.room + '/leave', {id: me.id, key: me.key}).then(null, function () { /* */ });
      view = 'left';
      if (es) { es.close(); es = null; }
      HK.store.set('pj', null);
      cleanUrl();
      HK.go('home');
    }
    function answer(i) {
      if (view !== 'live' || !st || st.t !== 'q' || mine[st.id] != null) return;
      var qid = st.id;
      mine[qid] = i;
      HK.sfx('tap'); buzz(25);
      draw();
      api('api/room/' + me.room + '/send', {id: me.id, key: me.key, data: {t: 'a', id: qid, i: i}}).then(null, function (e) {
        if (!alive || e.status === 429) return;
        if (st && st.t === 'q' && st.id === qid && (st.done || []).indexOf(me.id) < 0) {
          delete mine[qid]; draw();
          HK.toast('Atsakymo išsiųsti nepavyko – spausk dar kartą');
        }
      });
    }

    /* ----- piešimas ----- */
    function self() {
      var l = st && st.players ? st.players.filter(function (p) { return p.id === me.id; }) : [];
      return l[0] || null;
    }
    function meHtml() {
      var p = self();
      return '<div class="pj-me" id="pj-me" style="--pc:' + (p ? esc(p.color) : 'var(--line)') + '"><b>' + esc(me.name) + '</b>' +
        '<span>Kambarys ' + esc(me.room) + '</span><strong>' + (p ? p.score : 0) + ' <small>tšk.</small></strong></div>';
    }
    function paintMe() { var el = root && HK.$('#pj-me', root); if (el) el.outerHTML = meHtml(); }
    function waitHtml(title, text) {
      return '<div class="pj-card center">' + EQ + '<h2>' + title + '</h2>' + (text ? '<p>' + text + '</p>' : '') + '</div>';
    }
    function listHtml() { return st && st.players && st.players.length ? '<p class="pj-list">' + st.players.map(chip).join('') + '</p>' : ''; }
    function leaveRow() { return '<div class="row"><button class="btn ghost" data-act="leave">Išeiti iš kambario</button></div>'; }
    function formHtml() {
      return '<h1>Prisijunk prie kovos</h1><p>Įvesk kambario kodą iš didžiojo ekrano ir savo vardą.</p>' +
        '<label class="f-lab" for="pj-code">Kambario kodas</label>' +
        '<input id="pj-code" class="pj-code" type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="' + esc(code) + '">' +
        '<label class="f-lab" for="pj-name">Tavo vardas</label>' +
        '<input id="pj-name" type="text" maxlength="16" autocomplete="nickname" enterkeyhint="go" placeholder="pvz., Ona" value="' + esc(nameV) + '">' +
        '<p class="pj-err" role="alert">' + esc(err) + '</p>' +
        '<div class="row"><button class="btn ghost" data-act="home">Atgal</button><button class="btn pri big" data-act="join">Prisijungti</button></div>';
    }
    function qHtml() {
      var t = String(st.q || '').split('\n'), picked = mine[st.id], done = picked != null;
      var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      return '<div class="pj-top"><span class="kicker">' + (st.src === 'songs' ? 'Daina ' : 'Klausimas ') + st.n + ' / ' + st.of + '</span><b id="pj-sec">' + left + '</b></div>' +
        '<div class="timer"><i id="pj-bar"></i></div>' +
        '<p class="pj-qt">' + esc(t[0]) + (t[1] ? '<span class="q-emoji">' + esc(t[1]) + '</span>' : '') +
        (st.x ? '<span class="q-x">' + esc(st.x) + '</span>' : '') + '</p>' +
        '<div class="pj-opts">' + (st.o || []).map(function (o, k) {
          return '<button type="button" class="pj-o oc' + k + (done ? (k === picked ? ' picked' : ' dim') : '') + '" data-act="ans" data-i="' + k + '"' + (done ? ' disabled' : '') + '>' +
            '<span class="ph-l">' + LETTERS[k] + '</span><span>' + esc(o) + '</span></button>';
        }).join('') + '</div>' +
        (done ? '<p class="pj-sent">Atsakyta! Laukiam kitų…</p>' : '');
    }
    function resHtml() {
      var p = self(), g = st.gains ? st.gains[me.id] : undefined, n = st.players ? st.players.length : 0;
      var cls = g > 0 ? 'ok' : g === 0 ? 'bad' : '', title = g > 0 ? 'Teisingai!' : g === 0 ? 'Neteisingai' : 'Neatsakei laiku';
      return '<div class="pj-res ' + cls + '"><h2>' + title + '</h2>' + (g > 0 ? '<p class="pj-gain">+' + g + '</p>' : '') +
        '<p>Teisingas atsakymas: <b>' + (st.by ? '„' + esc(st.text) + '“' : esc(st.text)) + '</b>' + (st.by ? '<br>' + esc(st.by) : '') + '</p>' +
        (p && n > 1 ? '<p class="pj-place">Tu – ' + p.place + ' vieta iš ' + n + '</p>' : '') +
        (st.last ? '<p class="f-note">Tuoj paaiškės nugalėtojas!</p>' : '') + '</div>';
    }
    function endHtml() {
      var p = self(), n = st.players ? st.players.length : 0;
      return '<div class="pj-card center"><p class="kicker">Žaidimas baigtas</p>' +
        '<h2>' + (p ? (p.place === 1 ? (n > 1 ? 'Tu laimėjai!' : 'Puikiai sužaista!') : 'Tu – ' + p.place + ' vieta') : 'Ačiū, kad žaidei!') + '</h2>' +
        (p ? '<p class="pj-big">' + p.score + ' <small>tšk.</small></p>' : '') +
        '<ol class="podium">' + (st.players || []).map(function (x) {
          return '<li style="--pc:' + esc(x.color) + '"><span class="place">' + x.place + '</span><span class="pn">' + esc(x.name) + '</span><b>' + x.score + '</b></li>';
        }).join('') + '</ol><p class="f-note">Jei didysis ekranas pradės iš naujo, žaidimas atsiras čia pat.</p></div>' + leaveRow();
    }
    function liveHtml() {
      if (!st) return waitHtml('Prisijungei!', 'Laukiam, kol didysis ekranas pradės žaidimą…') + leaveRow();
      if (st.t === 'lobby') {
        return '<div class="pj-card center"><h2>Tu žaidime!</h2><p>' + (st.note ? esc(st.note) : 'Žiūrėk į didįjį ekraną – žaidimas tuoj prasidės.') + '</p>' + listHtml() + '</div>' + leaveRow();
      }
      if (st.t === 'get') return waitHtml('Klausyk!', 'Daina ' + st.n + ' / ' + st.of + ' tuoj skambės didžiajame ekrane.');
      if (st.t === 'q') return qHtml();
      if (st.t === 'res') return resHtml();
      return endHtml();
    }
    function draw() {
      if (!root) return;
      clearInterval(cd); cd = null;
      var h;
      if (view === 'form') h = formHtml();
      else if (view === 'joining') h = waitHtml('Jungiamasi…', 'Kambarys ' + esc(code));
      else if (view === 'closed') {
        h = '<div class="pj-card center"><h2>Žaidimas baigtas</h2><p>Didysis ekranas uždarė kambarį. Ačiū, kad žaidei!</p></div>' +
          '<div class="row"><button class="btn pri" data-act="home">Į pradžią</button><button class="btn ghost" data-act="again">Prisijungti prie kito kambario</button></div>';
      } else if (view === 'kicked') {
        h = '<div class="pj-card center"><h2>Tave pašalino iš kambario</h2><p>Vedėjas atlaisvino tavo vietą. Gali prisijungti iš naujo.</p></div>' +
          '<div class="row"><button class="btn pri" data-act="again">Prisijungti iš naujo</button><button class="btn ghost" data-act="home">Į pradžią</button></div>';
      } else if (view === 'live') h = meHtml() + liveHtml();
      else h = '';
      root.innerHTML = h + '<p class="pj-net" id="pj-net" role="status" hidden></p>';
      shown = view === 'live' && st ? st.t + (st.id || '') : view;
      paintNet();
      if (view === 'live' && st && st.t === 'q') { tickCd(); cd = setInterval(tickCd, 100); }
      if (view === 'form' && !HK.isTouch) HK.focus(HK.$(code.length === 4 ? '#pj-name' : '#pj-code', root));
    }
    function tickCd() {
      var dur = st && st.dur ? st.dur : 15, left = Math.max(0, (deadline - Date.now()) / 1000);
      var b = HK.$('#pj-bar', root), s = HK.$('#pj-sec', root);
      if (b) b.style.width = Math.min(100, left / dur * 100) + '%';
      if (s) s.textContent = String(Math.ceil(left));
    }

    return {
      title: 'Kova telefonais',
      render: function () { return '<section class="game pj" id="pj"></section>'; },
      mount: function (v) {
        root = HK.$('#pj', v);
        if (pj && view === 'joining' && !me) { draw(); join(pj.name, pj); return; } // grįžtam į tą patį kambarį
        draw();
      },
      unmount: function () {
        alive = false;
        clearInterval(cd); clearTimeout(netT); clearTimeout(retryT);
        if (es) { es.close(); es = null; }
        wake(false);
      },
      acts: {
        join: function () {
          var c = codeOf(HK.$('#pj-code', root).value), n = HK.$('#pj-name', root).value.replace(/\s+/g, ' ').trim();
          code = c; nameV = n;
          if (c.length !== 4) { err = 'Kambario kodas – 4 raidės.'; draw(); return; }
          if (!n) { err = 'Įrašyk savo vardą.'; draw(); return; }
          HK.sfx('tap');
          join(n, pj && pj.room === c ? pj : null);
        },
        ans: function (el) { answer(+el.getAttribute('data-i')); },
        leave: function () { this.back(); },
        again: function () { code = view === 'kicked' ? code : ''; err = ''; view = 'form'; draw(); },
        home: function () { HK.go('home'); }
      },
      key: function (e, typing) {
        if (view === 'form' && typing && e.key === 'Enter') { this.acts.join.call(this); return true; }
        if (view === 'live' && st && st.t === 'q' && !typing) {
          var k = ['1', '2', '3', '4'].indexOf(e.key);
          if (k < 0) k = ['a', 'b', 'c', 'd'].indexOf(String(e.key).toLowerCase());
          if (k >= 0 && k < (st.o || []).length) { answer(k); return true; }
        }
        return false;
      },
      back: function () {
        if (view !== 'live') { HK.go('home'); return; }
        HK.modal('<h3>Išeiti iš kambario?</h3><p>Tavo taškai dings, o vieta atsilaisvins kitam žaidėjui.</p>' +
          '<div class="row"><button class="btn" data-close autofocus>Likti</button><button class="btn pri" id="pj-leave">Išeiti</button></div>');
        HK.$('#pj-leave').addEventListener('click', function () { HK.modalClose(); leave(); });
      }
    };
  };
})(window.HK);
