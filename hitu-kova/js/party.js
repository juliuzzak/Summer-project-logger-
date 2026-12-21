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
    var src = opts.src === 'timeline' ? 'timeline' : opts.src !== 'trivia' && HK.yt && HK.yt.possible() ? 'songs' : 'trivia';
    var rounds = opts.rounds || 10, limit = opts.time || 15, packs = opts.packs || [], target = opts.target || 10;
    var AUTO = 12; // po kiek sekundžių pats rodomas kitas klausimas
    var saved = ss.get('host');
    var room = null, key = null, es = null, alive = true, keep = false, recovering = false, started = false;
    var online = false, netT = null;
    var roster = [], color = {}, score = {}, animal = {}, order = [], shownTok = {};
    var phase = 'connecting', why = '', cur = null;
    var qs = [], spare = [], qi = -1, q = null, qid = Date.now(), t0 = 0, answers = {};
    var timer = null, auto = null, soonT = null, root = null;
    var tl = null, tlT = null, TLW = 7, TLPICK = 20; // Laiko juosta: kiek sekundžių kiti gali mesti iššūkį ir rinktis vietą

    /* ----- žaidėjai ----- */
    function sync() {
      var ids = {};
      roster.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(color).forEach(function (id) { if (!ids[id]) { delete color[id]; delete score[id]; delete animal[id]; } }); // išėjusiųjų spalvos atsilaisvina
      roster.forEach(function (p) {
        if (!color[p.id]) color[p.id] = freeColor();
        if (!animal[p.id]) animal[p.id] = freeAnimal();
        if (!score[p.id]) score[p.id] = {score: 0, right: 0, wrong: 0};
        if (order.indexOf(p.id) < 0) order.push(p.id);
      });
      // vedėjo nustatyta eilė (laukiamajame – tempiant); nauji – gale
      roster.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
    }
    function freeAnimal() { // kiekvienam – savas miško gyvūnas
      var used = {};
      Object.keys(animal).forEach(function (id) { used[animal[id]] = 1; });
      var free = HK.ANIMALS.filter(function (a) { return !used[a.k]; });
      return HK.shuffle(free.length ? free : HK.ANIMALS)[0].k;
    }
    function moveRoster(from, to) {
      var ids = roster.map(function (p) { return p.id; }), id = ids.splice(from, 1)[0];
      ids.splice(to, 0, id);
      order = ids.concat(order.filter(function (x) { return ids.indexOf(x) < 0; }));
      sync();
      cur = lobbyState(); send(cur); drawSlots();
    }
    function freeColor() {
      var used = {};
      Object.keys(color).forEach(function (id) { used[color[id]] = 1; });
      for (var i = 0; i < HK.COLORS.length; i++) if (!used[HK.COLORS[i]]) return HK.COLORS[i];
      return HK.COLORS[0];
    }
    function players(ranked) {
      var list = roster.map(function (p) {
        return {id: p.id, name: p.name, color: color[p.id], animal: animal[p.id], score: score[p.id] ? score[p.id].score : 0, online: !!p.online};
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
        else if (phase === 'tl') { roster.forEach(function (p) { tlEnsure(p.id); }); tlScores(); if (tl.phase === 'wait') tlTurn(); else { tlSend(); draw(); } }
        else if (cur) { cur.players = players(cur.t === 'res' || cur.t === 'end'); send(cur); }
      } else if (m.type === 'msg') { if (phase === 'tl') tlMsg(m.from, m.data || {}); else onAnswer(m.from, m.data || {}); }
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
      if (src === 'timeline') { HK.sfx('tap'); tlStart(); return; }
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
      cur = {t: 'end', players: rank, unit: src === 'timeline' ? 'kort.' : 'tšk.'};
      send(cur);
      if (rank.length && HK.saveRecords) HK.saveRecords('phones', rank, src === 'timeline' ? {target: target, packs: packs} : {rounds: qs.length, time: limit, packs: packs});
      HK.sfx('win');
      draw();
    }
    function stopRound() {
      if (timer) clearInterval(timer);
      if (auto) clearInterval(auto);
      if (soonT) clearTimeout(soonT);
      if (tlT) clearInterval(tlT);
      timer = auto = soonT = tlT = null;
      if (HK.yt && HK.yt.stop) HK.yt.stop();
    }

    /* ----- Laiko juosta per telefonus: didysis ekranas groja dainą, eilė eina per telefonus ----- */
    function tlStart() {
      var hide = !!(HK.yt && HK.yt.possible());
      var base = HK.pool(packs).filter(HK.exactYear);
      if (hide) base = base.filter(function (s) { return HK.yt.ids(s).length > 0; });
      tl = {hide: hide, deck: HK.spreadDeck(base), lines: {}, tokens: {}, who: null, phase: 'play', fails: 0};
      roster.forEach(function (p) { tlEnsure(p.id); });
      phase = 'tl';
      tlTurn();
    }
    function tlEnsure(id) { // ir vėliau prisijungęs gauna pradinę kortelę bei žetonus
      if (!tl || tl.lines[id]) return;
      tl.lines[id] = tl.deck.length ? [tl.deck.pop()] : [];
      tl.tokens[id] = HK.TL.start;
      if (!score[id]) score[id] = {score: 0, right: 0, wrong: 0};
    }
    function tlScores() { roster.forEach(function (p) { if (tl.lines[p.id] && score[p.id]) score[p.id].score = tl.lines[p.id].length; }); }
    function nameOf(id) { var p = roster.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }
    function tlOver() { return !tl.deck.length || roster.some(function (p) { return tl.lines[p.id] && tl.lines[p.id].length >= target; }); }
    function tlNextPlayer() { // kitas prisijungęs žaidėjas pagal prisijungimo eilę
      var n = roster.length, at = -1;
      roster.forEach(function (p, i) { if (p.id === tl.who) at = i; });
      for (var k = 1; k <= n; k++) { var p = roster[(at + k + n) % n]; if (p.online && tl.lines[p.id]) return p.id; }
      return null;
    }
    function tlTurn() {
      stopRound();
      tlScores();
      if (tlOver()) { finish(); return; }
      var who = tlNextPlayer();
      if (!who) { tl.phase = 'wait'; tlSend(); draw(); return; }
      tl.who = who;
      tlCard();
    }
    function tlCard(auto) { // daina skamba tik paspaudus vinilą; auto – ką tik paleista daina negrojo, todėl kita paleidžiama iš karto
      tl.card = HK.drawSpread(tl.deck, tl.lines[tl.who]); // metai – kuo toliau nuo jau turimų
      if (!tl.card) { finish(); return; }
      HK.sawSong(tl.card);
      qid++;
      tl.phase = 'play'; tl.pos = null; tl.ch = null; tl.ok = null; tl.stolen = false; tl.bonus = false;
      tl.playing = tl.played = auto === true && tl.hide;
      tl.guess = null; tl.guessOk = null; tl.gtried = false; tl.gain = null; tl.gainShown = false; // „Žinau dainą“ – pavadinimas ir atlikėjas iš eilės žaidėjo telefono
      tl.start = tl.hide ? HK.yt.clipStart(tl.card) : 0;
      tlSend(); draw();
      if (tl.playing) tlPlay();
    }
    function tlVin(on) { // vinilas sukasi, kol daina skamba; telefonams pranešam tik pasikeitus
      var ch = tl.playing !== on;
      tl.playing = on;
      if (root) HK.spinSet(root, on);
      if (ch) tlSend();
    }
    function tlSpin() { // vinilas: groti / sustabdyti (eilės žaidėjo telefone arba čia, ekrane)
      if (!tl || !tl.hide || !tl.card || tl.phase === 'wait') return;
      if (tl.playing) { HK.yt.stop(); tlVin(false); return; }
      var first = !tl.played;
      tl.played = true;
      tlVin(true); tlPlay();
      if (first) draw(); // užrašas „paleisk dainą“ → „padėk kortelę“
    }
    function tlPlay() {
      if (!tl.hide) return;
      var my = qid;
      HK.yt.clip(tl.card, {start: tl.start, dur: HK.TL.clip + 30,
        onplay: function () { if (my === qid) { tl.fails = 0; tlVin(true); } },
        onend: function () { if (my === qid) tlVin(false); },
        onerr: function (m) {
          if (my !== qid || tl.phase === 'done') return;
          if (!HK.yt.possible() || ++tl.fails >= 3) { tl.hide = false; HK.toast('Dainos negroja – toliau kortelės atverstos.'); tlSend(); draw(); return; }
          HK.toast(m + ' Imama kita daina.'); tlCard(true);
        }});
    }
    function tlState() {
      var line = tl.lines[tl.who] || [], done = tl.phase === 'done';
      return {t: 'tl', id: qid, ph: tl.phase, who: tl.who, whoName: nameOf(tl.who), target: target, hide: tl.hide, cost: HK.TL,
        line: line.map(function (c) { return {y: c.y, t: c.t, a: c.a}; }), pos: tl.pos, right: tl.right,
        ch: tl.ch ? {id: tl.ch.id, name: nameOf(tl.ch.id), pos: tl.ch.pos} : null,
        card: tl.card && (done || !tl.hide) ? {t: tl.card.t, a: tl.card.a, y: done ? tl.card.y : null} : null, // užverstos kortelės telefonams nesiunčiam
        ok: tl.ok, stolen: tl.stolen, bonus: tl.bonus, playing: !!tl.playing,
        guessed: !!(tl.guess && (tl.guess.t || tl.guess.a)), guessOk: done ? tl.guessOk : null, // ar spėjimas teisingas – tik atvertus
        guess: done && tl.gtried ? tl.guess : null, gain: done ? tl.gain : null,
        left: tl.until && (tl.phase === 'placed' || tl.phase === 'pick') ? Math.max(0, Math.round((tl.until - Date.now()) / 100) / 10) : null,
        tokens: tl.tokens, players: players()};
    }
    function tlSend() { cur = tlState(); send(cur); }
    function tlWindow(sec, onEnd) {
      if (tlT) clearInterval(tlT);
      tl.until = Date.now() + sec * 1000;
      tlT = setInterval(function () {
        var left = Math.max(0, Math.ceil((tl.until - Date.now()) / 1000)), el = root && HK.$('#tl-left', root);
        if (el) el.textContent = String(left);
        if (Date.now() >= tl.until) { clearInterval(tlT); tlT = null; onEnd(); }
      }, 250);
    }
    function tlMsg(from, d) {
      if (!tl || d.id !== qid || !tl.lines[from]) return;
      var T = HK.TL, mine = from === tl.who, k = d.k, line = tl.lines[tl.who];
      if (d.t === 'tlp' && mine && tl.phase === 'play') { // padėta – dar galima perkelti, kol nepaspausta „Atversti“
        if (typeof k !== 'number' || k !== Math.floor(k) || k < 0 || k > line.length) return;
        tl.pos = k; HK.sfx('tap'); tlSend(); draw();
      } else if (d.t === 'tla' && mine && tl.phase === 'play' && tl.pos != null) {
        tlConfirm();
      } else if (d.t === 'tls' && mine && (tl.phase === 'play' || (tl.phase === 'placed' && !tl.ch)) && tl.tokens[from] >= T.skip) {
        if (tlT) { clearInterval(tlT); tlT = null; }
        tl.tokens[from] -= T.skip; HK.sfx('tap'); if (tl.hide) HK.yt.stop(); tlCard();
      } else if (d.t === 'tlv' && mine && tl.phase !== 'done') {
        tlSpin();
      } else if (d.t === 'tlx' && !mine && tl.phase === 'placed' && !tl.ch && tl.tokens[from] >= T.challenge) {
        tl.ch = {id: from, pos: null}; tl.phase = 'pick'; HK.sfx('tick');
        tlWindow(TLPICK, function () { tl.ch = null; tlReveal(); }); tlSend(); draw();
      } else if (d.t === 'tlc' && tl.phase === 'pick' && tl.ch && from === tl.ch.id) {
        if (typeof k !== 'number' || k !== Math.floor(k) || k < 0 || k > line.length || k === tl.pos) return;
        tl.ch.pos = k; tl.tokens[from] -= T.challenge; tlReveal();
      } else if (d.t === 'tlq' && mine && tl.hide && (tl.phase === 'play' || tl.phase === 'placed' || tl.phase === 'pick')) {
        var g = {t: String(d.gt || '').slice(0, 60), a: String(d.ga || '').slice(0, 60)}; // pats spėjimas lieka paslaptis iki atvertimo
        var had = !!(tl.guess && (tl.guess.t || tl.guess.a));
        tl.guess = g;
        if (had !== !!(g.t || g.a)) { tlSend(); draw(); }
      }
    }
    function tlConfirm() { // kortelė padėta galutinai: kiti gali mesti iššūkį, kitaip – iškart atverčiama
      var T = HK.TL;
      tl.phase = 'placed';
      var rivals = roster.some(function (p) { return p.id !== tl.who && p.online && tl.tokens[p.id] >= T.challenge; });
      if (!rivals) { tlReveal(); return; }
      tlWindow(TLW, tlReveal); tlSend(); draw();
    }
    function tlReveal() {
      if (!tl || (tl.phase !== 'placed' && tl.phase !== 'pick')) return;
      if (tlT) { clearInterval(tlT); tlT = null; }
      var line = tl.lines[tl.who], y = tl.card.y;
      tl.right = 0;
      for (var k = 0; k <= line.length; k++) if (HK.tlFits(line, k, y)) { tl.right = k; break; }
      tl.ok = HK.tlFits(line, tl.pos, y);
      var g = tl.guess; // atpažinta daina (pavadinimas ir atlikėjas) – žetonas, nesvarbu, ar vieta teisinga
      tl.gtried = !!(tl.hide && g && (g.t.trim() || g.a.trim()));
      if (tl.gtried) {
        tl.guessOk = HK.guessMatch(tl.card, g.t, g.a).ok;
        if (tl.guessOk && tl.tokens[tl.who] < HK.TL.max) { tl.tokens[tl.who]++; tl.bonus = true; }
      }
      tl.gain = null;
      if (tl.ok) { line.splice(tl.pos, 0, tl.card); score[tl.who].right++; tl.gain = tl.who; HK.sfx('ok'); }
      else {
        score[tl.who].wrong++; HK.sfx('bad');
        if (tl.ch && tl.ch.pos != null && HK.tlFits(line, tl.ch.pos, y)) { tl.stolen = true; HK.tlInsert(tl.lines[tl.ch.id], tl.card); score[tl.ch.id].right++; tl.gain = tl.ch.id; }
      }
      if (tl.ch && tl.ch.pos == null) tl.ch = null; // iššūkis nebaigtas – nieko nekainavo
      tl.phase = 'done'; tlScores(); tlSend(); draw(); tlAuto();
    }
    function tlAuto() {
      var end = Date.now() + AUTO * 1000;
      if (auto) clearInterval(auto);
      auto = setInterval(function () {
        var left = Math.ceil((end - Date.now()) / 1000), b = root && HK.$('#ph-next', root);
        if (b) b.textContent = (tlOver() ? 'Rezultatai' : 'Toliau') + ' (' + Math.max(0, left) + ')';
        if (left <= 0) { clearInterval(auto); auto = null; tlTurn(); }
      }, 250);
    }
    function plHtml(id) { var p = players().filter(function (x) { return x.id === id; })[0]; return p ? '<span class="who">' + HK.av(p) + '<b>' + esc(p.name) + '</b></span>' : ''; }
    function tvTokFx(id, n) { var prev = shownTok[id], fx = null; if (prev != null && n !== prev) fx = n > prev ? {gain: n - prev} : {lost: prev - n}; shownTok[id] = n; if (fx && fx.gain) HK.coinFx(); return fx; }
    function tlHtml() {
      if (tl.phase === 'wait') return '<div class="ph-wait">' + EQ + '<p>Laukiam prisijungusių žaidėjų…</p></div>';
      var done = tl.phase === 'done', who = nameOf(tl.who), line = tl.lines[tl.who] || [];
      var gain = done && !tl.gainShown ? tl.gain : null; // kas gavo kortelę – šoktelėja vieną kartą
      if (done) tl.gainShown = true;
      var board = '<div class="board">' + players().map(function (p) {
        var n = tl.tokens[p.id] || 0;
        return '<div class="board-p' + (p.id === tl.who ? ' on' : '') + (p.id === gain ? ' gain' : '') + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<span>' + esc(p.name) + '</span><b>' + p.score + '</b>' +
          (tl.hide || n ? HK.tokenSlots(n, 'sm', tvTokFx(p.id, n)) : '') + '</div>';
      }).join('') + '</div>';
      var card = done || !tl.hide ?
        '<div class="tl-myst' + (done ? ' open' : '') + '"><div class="tm-open">' + (done ? '<b class="yr">' + tl.card.y + '</b>' : '') + '<h3>' + esc(tl.card.t) + '</h3><p>' + esc(tl.card.a) + '</p></div></div>' :
        '<div class="tl-myst"><div class="tm-back">' + HK.spinBtn(tl.playing, 'tlspin') + '<b class="tm-q">?</b></div></div>';
      var msg, chId = tl.ch && tl.ch.pos != null ? tl.ch.id : null;
      if (tl.phase === 'play') msg = 'Eilė: ' + plHtml(tl.who) + ' – ' + (tl.hide && !tl.played ? 'paleisk dainą telefone' : tl.pos != null ? 'padėjo; gali perkelti arba atversti' : 'padėk kortelę telefone') +
        (tl.guess && (tl.guess.t || tl.guess.a) ? ' · ✎ spėjimas įrašytas' : '');
      else if (tl.phase === 'placed') msg = plHtml(tl.who) + ' padėjo. Kas nesutinka – „Iššūkis“ telefone! <b id="tl-left">' + TLW + '</b>';
      else if (tl.phase === 'pick') msg = plHtml(tl.ch.id) + ' meta iššūkį – renkasi vietą telefone <b id="tl-left">' + TLPICK + '</b>';
      else msg = tl.ok ? '<b class="ok">Teisingai!</b> ' + plHtml(tl.who) + ' – ' + tl.card.y + ' m.' + (chId ? ' · ' + plHtml(chId) + ' iššūkis nepavyko' : '') :
        tl.stolen ? '<b class="ok">Iššūkis pavyko!</b> Kortelė atitenka: ' + plHtml(chId) : '<b class="bad">Ne čia</b> – ' + tl.card.y + ' m.' + (chId ? ' · ' + plHtml(chId) + ' irgi nepataikė' : '');
      var items = [], chAt = done && chId ? (tl.ok && tl.ch.pos > tl.pos ? tl.ch.pos + 1 : tl.ch.pos) : -1; // įdėjus kortelę, vietos po ja pasislenka
      for (var k = 0; k <= line.length; k++) {
        if (!done && tl.pos === k) items.push('<div class="tl-card tl-ghost"><b class="tm-q">?</b><span>' + esc(who) + '</span></div>');
        if (!done && tl.ch && tl.ch.pos === k) items.push('<div class="tl-card tl-ghost chg"><b class="tm-q">?</b><span>' + esc(nameOf(tl.ch.id)) + ' <small>iššūkis</small></span></div>');
        if (done) {
          if (!tl.ok && tl.pos === k) items.push('<div class="slot-mark bad">✗ ' + esc(who) + ' spėjo čia</div>');
          if (chAt === k) items.push('<div class="slot-mark ch ' + (tl.stolen ? 'ok' : 'bad') + '">' + (tl.stolen ? '✓ ' : '✗ ') + esc(nameOf(chId)) + ' (iššūkis)</div>');
          if (!tl.ok && tl.right === k) items.push('<div class="slot-mark ok right">✓ Čia: ' + tl.card.y + ' m.</div>');
        }
        if (k < line.length) {
          var c = line[k];
          items.push('<div class="tl-card' + (done && c === tl.card ? ' new flip' : '') + '"><b class="yr">' + c.y + '</b><h4>' + esc(c.t) + '</h4><p>' + esc(c.a) + '</p></div>');
        }
      }
      // pirmame žaidėjo ėjime – kryptis: kur senesnės, kur naujesnės
      var dir = !done && line.length === 1 ? '<p class="tl-dir"><span class="v">▲ senesnės · naujesnės ▼</span><span class="h">◀ senesnės · naujesnės ▶</span></p>' : '';
      var gres = done && tl.gtried ? '<div class="tl-gres ' + (tl.guessOk ? 'ok' : 'bad') + '"><span>' + esc(who) + ': ' + (tl.guessOk ? '✓' : '✗') + ' „' + esc(tl.guess.t || '–') + '“ – ' + esc(tl.guess.a || '–') + '</span>' +
        '<b>' + (tl.guessOk ? (tl.bonus ? '+1 žetonas' : 'atspėta') : 'neatspėta') + '</b><button class="btn ghost sm" data-act="tlgfix">' + (tl.guessOk ? 'Neįskaityti' : 'Įskaityti') + '</button></div>' : '';
      var btns = '<button class="btn ghost" data-act="quit">Baigti</button>';
      if (tl.phase === 'play' || tl.phase === 'pick') btns += '<button class="btn ghost" data-act="tlpass">' + (tl.phase === 'pick' ? 'Be iššūkio' : 'Praleisti ėjimą') + '</button>';
      if (tl.phase === 'play' && tl.pos != null) btns += '<button class="btn" data-act="tlconf">Atversti</button>';
      if (tl.phase === 'placed') btns += '<button class="btn" data-act="tlreveal">Atversti dabar</button>';
      if (done) btns += '<button class="btn pri big" data-act="next" id="ph-next" autofocus>' + (tlOver() ? 'Rezultatai' : 'Toliau') + ' (' + AUTO + ')</button>';
      return '<div class="g-top"><div><p class="kicker">' + esc(summary()) + '</p></div></div>' + board +
        '<div class="tl-wrap ph-tl"><div class="tl-top">' + card + '</div><p class="tl-msg">' + msg + '</p>' + dir +
        '<div class="tl" id="tl">' + items.join('') + '</div>' + gres + '</div><div class="row end">' + btns + '</div>';
    }

    /* ----- piešimas ----- */
    function unit(n) {
      return src === 'songs' ? n + ' ' + HK.plural(n, 'daina', 'dainos', 'dainų') : n + ' ' + HK.plural(n, 'klausimas', 'klausimai', 'klausimų');
    }
    function summary() {
      if (src === 'timeline') return 'Laiko juosta · iki ' + target + ' kort. · ' + HK.packLabel(packs);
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
      else if (phase === 'tl') h = tlHtml();
      else h = endHtml();
      root.innerHTML = h + '<p class="ph-net" id="ph-net" role="status" hidden>Ryšys su serveriu nutrūko – jungiamasi iš naujo…</p>';
      paintNet();
      if (phase === 'lobby') { paintQr(); HK.dragSort(HK.$('#ph-slots', root), 'li[data-id]', '.grip', moveRoster); } // ėjimų eilė – tempiant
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
          out += '<li class="' + (p.online ? '' : 'off') + '" data-id="' + esc(p.id) + '" style="--pc:' + p.color + '">' +
            (list.length > 1 ? '<button type="button" class="grip" aria-label="Perkelti: ' + esc(p.name) + ' (rodyklės aukštyn ir žemyn)">' + HK.GRIP + '</button>' : '') +
            HK.av(p) + '<b>' + esc(p.name) + '</b>' +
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
        return '<li style="--pc:' + p.color + '"><span class="place">' + p.place + '</span><span class="pn">' + HK.av(p) + esc(p.name) + '</span>' + tag + '<b>' + p.score + '</b></li>';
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
          return '<li style="--pc:' + p.color + '"><span class="place">' + p.place + '</span><span class="pn">' + HK.av(p) + esc(p.name) + '</span><b>' + p.score + '</b></li>';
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
        next: function () { if (phase === 'res') { stopAuto(); next(); } else if (phase === 'tl' && tl.phase === 'done') tlTurn(); },
        tlreveal: function () { if (phase === 'tl') tlReveal(); },
        tlpass: function () { if (phase === 'tl' && (tl.phase === 'play' || tl.phase === 'pick')) { if (tl.phase === 'pick') { tl.ch = null; tlReveal(); } else tlTurn(); } },
        tlspin: function () { if (phase === 'tl') tlSpin(); },
        tlconf: function () { if (phase === 'tl' && tl.phase === 'play' && tl.pos != null) tlConfirm(); },
        tlgfix: function () { // rankinis spėjimo pataisymas: „Įskaityti“ / „Neįskaityti“
          if (phase !== 'tl' || tl.phase !== 'done' || !tl.gtried) return;
          if (tl.guessOk) { tl.guessOk = false; if (tl.bonus) { tl.tokens[tl.who]--; tl.bonus = false; } }
          else { tl.guessOk = true; if (tl.tokens[tl.who] < HK.TL.max) { tl.tokens[tl.who]++; tl.bonus = true; } }
          HK.sfx('tap'); tlSend(); draw();
        },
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
    var guessOpen = {}, guessDraft = {}, gState = {}, gTimer = null, guessFocus = null, myTok = null; // „Žinau dainą“: atidaryta, tekstas, siuntimas, fokusas
    var hostOn = true, netOk = true, netT = null, retryT = null, cd = null, deadline = 0;
    var mine = {}, heard = {}, root = null, alive = true, sentTl = {}, tlSeen = '';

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
      if (st.t === 'tl') {
        deadline = st.left != null ? Date.now() + st.left * 1000 : 0;
        if (st.ph === 'play' && st.who === me.id && !heard['tl' + st.id]) { heard['tl' + st.id] = 1; buzz([40, 60, 40]); }
        if (st.ph === 'pick' && st.ch && st.ch.id === me.id && !heard['tc' + st.id]) { heard['tc' + st.id] = 1; buzz(40); }
        var seen = tlKey(st);
        if (shown === 'tl' + st.id && seen === tlSeen) { HK.spinSet(root, !!st.playing); return; } // pasikeitė tik grojimas – nepiešiam iš naujo
        tlSeen = seen;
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

    // pasikeitus tik grojimui ar „spėjimas įrašytas“ žymai, telefonas neperpiešiamas (kad neužsidarytų klaviatūra)
    function tlKey(s) { var o = {}, k; for (k in s) if (k !== 'playing' && k !== 'guessed' && Object.prototype.hasOwnProperty.call(s, k)) o[k] = s[k]; return JSON.stringify(o); }
    /* spėjimas siunčiamas po 0,6 s nuo paskutinio rašymo; didysis ekranas laiko naujausią iki atvertimo */
    function guessChanged() {
      var sid = st && st.id;
      if (!sid) return;
      gState[sid] = 'siunčiama…'; paintG();
      clearTimeout(gTimer);
      gTimer = setTimeout(function () { sendGuess(sid); }, 600);
    }
    function sendGuess(sid) {
      if (!st || st.id !== sid || st.t !== 'tl' || view !== 'live') return;
      var g = guessDraft[sid] || {t: '', a: ''};
      api('api/room/' + me.room + '/send', {id: me.id, key: me.key, data: {t: 'tlq', id: sid, gt: g.t, ga: g.a}}).then(function () {
        gState[sid] = g.t.trim() && g.a.trim() ? '✓ išsaugota' : '✓ išsaugota – dar trūksta ' + (g.t.trim() ? 'atlikėjo' : 'pavadinimo');
        paintG();
      }, function () { if (alive) { gState[sid] = 'neišsiųsta – pataisyk dar kartą'; paintG(); } });
    }
    function paintG() { var el = root && st && HK.$('#pj-gst', root); if (el) el.textContent = gState[st.id] || ''; }
    function phoneTokFx(n) { var prev = myTok, fx = null; if (prev != null && n !== prev) fx = n > prev ? {gain: n - prev} : {lost: prev - n}; myTok = n; if (fx && fx.gain) HK.coinFx(); return fx; }
    function dirSlot(k, y) { // pirmame ėjime: kuri pusė anksčiau, kuri vėliau
      var early = k === 0;
      return '<button class="slot dirs ' + (early ? 'early' : 'late') + '" data-act="tlk" data-i="' + k + '" aria-label="' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '">' +
        '<b class="dir" aria-hidden="true"><i class="v">' + (early ? '▲' : '▼') + '</i><i class="h">' + (early ? '◀' : '▶') + '</i></b>' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '</button>';
    }
    function tlSpin() { // vinilas: groti / sustabdyti dainą didžiajame ekrane (galima spausti kiek nori kartų)
      if (view !== 'live' || !st || st.t !== 'tl' || st.who !== me.id) return;
      var was = !!st.playing;
      HK.sfx('tap'); buzz(15);
      HK.spinSet(root, !was); // iš karto parodom; patvirtins didysis ekranas
      api('api/room/' + me.room + '/send', {id: me.id, key: me.key, data: {t: 'tlv', id: st.id}}).then(null, function (e) {
        if (!alive) return;
        HK.spinSet(root, was);
        if (e.status !== 429) HK.toast('Išsiųsti nepavyko – spausk dar kartą');
      });
    }
    function tlSay(kind, k, again) { // Laiko juosta: padėjimas, atvertimas, praleidimas, iššūkis (again – galima kartoti)
      if (view !== 'live' || !st || st.t !== 'tl') return;
      var key = st.id + kind;
      if (!again) { if (sentTl[key]) return; sentTl[key] = 1; }
      HK.sfx('tap'); buzz(25);
      var data = {t: kind, id: st.id};
      if (k != null) data.k = k;
      api('api/room/' + me.room + '/send', {id: me.id, key: me.key, data: data}).then(null, function (e) {
        if (!alive || e.status === 429) return;
        if (!again) delete sentTl[key];
        HK.toast('Išsiųsti nepavyko – spausk dar kartą');
      });
    }

    /* ----- piešimas ----- */
    function self() {
      var l = st && st.players ? st.players.filter(function (p) { return p.id === me.id; }) : [];
      return l[0] || null;
    }
    function meHtml() {
      var p = self();
      return '<div class="pj-me" id="pj-me" style="--pc:' + (p ? esc(p.color) : 'var(--line)') + '">' + (p ? HK.av(p) : '') + '<b>' + esc(me.name) + '</b>' +
        '<span>Kambarys ' + esc(me.room) + '</span><strong>' + (p ? p.score : 0) + ' <small>' + (st && (st.t === 'tl' || st.unit === 'kort.') ? 'kort.' : 'tšk.') + '</small></strong></div>';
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
        (p ? '<p class="pj-big">' + p.score + ' <small>' + esc(st.unit || 'tšk.') + '</small></p>' : '') +
        '<ol class="podium">' + (st.players || []).map(function (x) {
          return '<li style="--pc:' + esc(x.color) + '"><span class="place">' + x.place + '</span><span class="pn">' + HK.av(x) + esc(x.name) + '</span><b>' + x.score + '</b></li>';
        }).join('') + '</ol><p class="f-note">Jei didysis ekranas pradės iš naujo, žaidimas atsiras čia pat.</p></div>' + leaveRow();
    }
    function tickTl() {
      var el = root && HK.$('#pj-left', root);
      if (el) el.textContent = String(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }
    function tlLine(line, skip, act) { // telefone juosta stati: kortelės su metais ir „Čia“ tarp jų
      var h = '', first = act && line.length === 1;
      for (var k = 0; k <= line.length; k++) {
        if (k === skip) h += '<div class="tl-card tl-ghost"><b class="tm-q">?</b><span>' + esc(st.whoName) + '</span></div>';
        else if (act) h += first ? dirSlot(k, line[0].y) : '<button class="slot" data-act="tlk" data-i="' + k + '">Čia</button>';
        if (k < line.length) h += '<div class="tl-card"><b class="yr">' + line[k].y + '</b><h4>' + esc(line[k].t) + '</h4><p>' + esc(line[k].a) + '</p></div>';
      }
      return '<div class="tl">' + h + '</div>';
    }
    function whoP(id) { var p = (st.players || []).filter(function (x) { return x.id === id; })[0]; return p ? '<span class="who">' + HK.av(p) + esc(p.name) + '</span>' : esc(st.whoName || ''); }
    function tlHtml() {
      var T = st.cost || {skip: 2, challenge: 1, max: 3}, tok = (st.tokens || {})[me.id] || 0, mineTurn = st.who === me.id;
      var sent = function (kind) { return !!sentTl[st.id + kind]; };
      var tokOn = st.hide || tok > 0; // be muzikos žetonų užsidirbti negalima – tada jų nerodom
      var head = '<div class="pj-top"><span class="kicker">Laiko juosta · iki ' + st.target + ' kort.</span>' + HK.tlStatHtml(tokOn ? tok : null, null, 'tlhelp', tokOn ? phoneTokFx(tok) : null) + '</div>';
      var skipBtn = tokOn ? '<button class="btn ghost sm" data-act="tls"' + (tok >= T.skip ? '' : ' disabled') + '>Praleisti ' + HK.tokensHtml(T.skip, 'cost') + '</button>' : '';
      var guess = !st.hide ? '' : guessOpen[st.id] ? HK.guessFields('pj', guessDraft[st.id]) + '<p class="pj-gsent" id="pj-gst" role="status">' + esc(gState[st.id] || '') + '</p>' :
        '<button class="btn gbtn" data-act="tlgo">Žinau dainą <span class="earn">+' + HK.tokensHtml(1, 'cost') + '</span></button>';
      if (st.ph === 'wait') return head + waitHtml('Laukiam žaidėjų…', '');
      if (st.ph === 'play') {
        if (!mineTurn) return head + waitHtml('Eilė: ' + whoP(st.who), 'Klausyk dainos – gal pavyks mesti iššūkį.');
        var placed = st.pos != null && !sent('tla');
        if (sent('tla')) return head + waitHtml('Atverčiama…', 'Žiūrėk į didįjį ekraną.');
        return head + '<h2 class="pj-turn">' + (placed ? 'Padėta! Atversti?' : 'Tavo eilė! Kur ši daina?') + '</h2>' +
          (st.card ? '<p class="pj-cardt">„' + esc(st.card.t) + '“ – ' + esc(st.card.a) + '</p>' : '') +
          (st.hide ? '<div class="pj-spin">' + HK.spinBtn(!!st.playing, 'tlv') + '</div>' : '') + guess +
          tlLine(st.line, placed ? st.pos : -1, true) +
          '<div class="tl-bar">' + (placed ? '<button class="btn pri big" data-act="tla">Atversti</button>' : '') + skipBtn + '</div>';
      }
      if (st.ph === 'placed') {
        if (mineTurn) return head + waitHtml('Padėta!', 'Kiti dar gali mesti iššūkį…') + guess + (!st.ch && skipBtn ? '<div class="row">' + skipBtn + '</div>' : '');
        if (tok >= T.challenge && !sent('tlx')) return head + '<div class="pj-card center"><h2>' + whoP(st.who) + ' padėjo kortelę</h2>' +
          tlLine(st.line, st.pos, false) + '<p>Manai, kad ne ten?</p><button class="btn pri big" data-act="tlx">Iššūkis! ' + HK.tokensHtml(T.challenge, 'cost') + '</button>' +
          '<p class="pj-left"><b id="pj-left"></b> s</p></div>';
        return head + waitHtml(whoP(st.who) + ' padėjo kortelę', 'Tuoj bus atversta…');
      }
      if (st.ph === 'pick') {
        if (st.ch && st.ch.id === me.id) return head + (sent('tlc') ? waitHtml('Pasirinkta!', 'Žiūrėk į didįjį ekraną.') :
          '<h2 class="pj-turn">Iššūkis! Kur ji iš tikrųjų?</h2><p class="pj-left"><b id="pj-left"></b> s</p>' + tlLine(st.line, st.pos, true));
        if (mineTurn) return head + waitHtml(whoP(st.ch ? st.ch.id : '') + ' meta iššūkį!', 'Žiūrėk į didįjį ekraną.') + guess;
        return head + waitHtml(whoP(st.ch ? st.ch.id : '') + ' meta iššūkį!', 'Žiūrėk į didįjį ekraną.');
      }
      var c = st.card || {}, iCh = st.ch && st.ch.id === me.id, good;
      var title = mineTurn ? (st.ok ? 'Teisingai!' : 'Ne čia') :
        iCh ? (st.stolen ? 'Kortelė tavo!' : 'Iššūkis nepavyko') : whoP(st.who) + (st.ok ? ' atspėjo vietą' : ' suklydo');
      good = mineTurn ? st.ok : iCh ? st.stolen : null;
      var gain = st.gain && st.gain === me.id ? ' gain' : '';
      return head + '<div class="pj-res ' + (good === true ? 'ok' : good === false ? 'bad' : '') + gain + '"><h2>' + title + '</h2>' +
        '<p><b class="pj-yr">' + c.y + '</b><br>„' + esc(c.t) + '“<br>' + esc(c.a) + '</p>' +
        (mineTurn && st.hide && st.guess ? (st.guessOk ? '<p class="pj-tok">' + (st.bonus ? 'Atspėjai dainą: +1 žetonas' : 'Atspėjai dainą (žetonų jau daugiausia)') + '</p>' :
          '<p class="pj-miss">Tavo spėjimas: „' + esc(st.guess.t || '–') + '“ – ' + esc(st.guess.a || '–') + ' · neatspėta</p>') : '') + '</div>';
    }
    function liveHtml() {
      if (!st) return waitHtml('Prisijungei!', 'Laukiam, kol didysis ekranas pradės žaidimą…') + leaveRow();
      if (st.t === 'lobby') {
        return '<div class="pj-card center"><h2>Tu žaidime!</h2><p>' + (st.note ? esc(st.note) : 'Žiūrėk į didįjį ekraną – žaidimas tuoj prasidės.') + '</p>' + listHtml() + '</div>' + leaveRow();
      }
      if (st.t === 'get') return waitHtml('Klausyk!', 'Daina ' + st.n + ' / ' + st.of + ' tuoj skambės didžiajame ekrane.');
      if (st.t === 'q') return qHtml();
      if (st.t === 'tl') return tlHtml();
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
      if (view === 'live' && st && st.t === 'tl' && deadline) { tickTl(); cd = setInterval(tickTl, 250); }
      if (view === 'live' && st && st.t === 'tl' && HK.$('#pj-gt', root)) {
        var sid = st.id, g = guessDraft[sid] || (guessDraft[sid] = {t: '', a: ''});
        HK.mountGuess(root, 'pj', g, guessChanged);
        ['pj-gt', 'pj-ga'].forEach(function (id) {
          var el = HK.$('#' + id, root);
          el.addEventListener('focus', function () { guessFocus = {id: id, sid: sid}; });
          el.addEventListener('blur', function () { setTimeout(function () { var a = document.activeElement; if (!a || (a.id !== 'pj-gt' && a.id !== 'pj-ga')) guessFocus = null; }, 0); });
        });
        if (guessFocus && guessFocus.sid === sid) { var fe = HK.$('#' + guessFocus.id, root); HK.focus(fe); try { fe.setSelectionRange(fe.value.length, fe.value.length); } catch (e) { /* */ } }
      }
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
        tlk: function (el) { if (st && st.t === 'tl') { if (st.ph === 'pick') tlSay('tlc', +el.getAttribute('data-i')); else tlSay('tlp', +el.getAttribute('data-i'), true); } },
        tla: function () { tlSay('tla'); draw(); },
        tls: function () { tlSay('tls'); }, tlx: function () { tlSay('tlx'); }, tlv: tlSpin,
        tlgo: function () { // „Žinau dainą“ – atsidaro du laukai (pavadinimas ir atlikėjas), iškart su klaviatūra
          if (!st || st.t !== 'tl' || st.ph === 'done' || !st.hide || st.who !== me.id) return;
          guessOpen[st.id] = true; guessFocus = {id: 'pj-gt', sid: st.id}; HK.sfx('tap'); draw();
        },
        tlhelp: function () { HK.tlHelp({solo: false, hide: !!(st && st.hide)}); },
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
