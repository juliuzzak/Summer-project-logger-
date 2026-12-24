/* Hitų kova – „Kova telefonais“: kambarys didžiajame ekrane.
 * Žaidimai kambaryje – party-tl.js (Laiko juosta), party-quiz.js (Dainų spėjimas, Viktorina) ir party-snip.js (Dainos gabalėlis),
 * telefono pusė – phone.js, ryšys – net.js, serveris – server/rooms.py.
 *
 * Didysis ekranas (televizorius ar kompiuteris) yra VEDĖJAS: rodo klausimus, groja dainas, skaičiuoja taškus. Iki 6 draugų prisijungia
 * telefonais per QR kodą; telefonai siunčia tik paspaudimus.
 * Vedėjas visada siunčia PILNĄ telefonų vaizdą (ne pokyčius). Serveris paskutinį prisimena ir atiduoda telefonui, kuris grįžta
 * (perkrovus puslapį, atrakinus ekraną, dingus ryšiui), todėl niekas nepasimeta.
 *
 * Kambarys gyvena ilgiau už žaidimą. Vienas kambarys (LIVE) lieka atidarytas ir baigus žaidimą, ir išėjus į pradžią: telefonai
 * nepaleidžiami, tik laukia, kol bus parinktas kitas žaidimas. Uždaro jį tik mygtukas „Uždaryti kambarį“ (arba 3 val. be ekrano).
 * Žaidėjas, kuris trumpam išėjo (užrakino telefoną, atidarė užrašus), lieka žaidime: jo vieta, eilė ir kortelės laukia.
 * claude.ai puslapyje ir atidarius failą iš disko serverio nėra, todėl ten šis režimas paslėptas.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, N = HK.net, cap = N.cap, ss = N.ss;
  HK.games = HK.games || {};

  /* state: off – netikrinta, checking – tikrinama, ok – serveris yra, no – nėra.
     games – žaidimai kambaryje: raktas → {name, short, ico, sum(nustatymai), make(R)}; prideda party-tl.js, party-quiz.js ir party-snip.js */
  var P = HK.party = {state: 'off', max: 6, games: {}};
  var LIVE = null; // atidarytas kambarys šiame puslapyje
  var listeners = [], roomers = [];
  P.EQ = '<div class="eqz on" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
  P.PAUSE = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><rect x="5.5" y="4" width="4.6" height="16" rx="1.4"/><rect x="13.9" y="4" width="4.6" height="16" rx="1.4"/></svg>';
  P.NOTE = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.5V6l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>';

  P.on = function () { return P.state === 'checking' || P.state === 'ok'; };
  P.onChange = function (fn) { listeners.push(fn); };
  P.onRoom = function (fn) { roomers.push(fn); }; // pasikeitė atidarytas kambarys (pradžios ekrano kortelei)
  function call(list, x) { list.forEach(function (fn) { try { fn(x); } catch (e) { console.error(e); } }); }

  P.check = function () {
    if (P.state !== 'off') return;
    if (window.claude || location.protocol === 'file:' || /[?&]rooms=0/.test(location.search)) { P.state = 'no'; return; }
    P.state = 'checking';
    N.api('api/ping').then(function (r) {
      P.state = r.ok ? 'ok' : 'no';
      P.old = !(r.api >= 2); // failai atnaujinti, o serverio programa dar sukasi sena
      if (r.max) P.max = r.max;
      call(listeners, P.state);
    }, function () { P.state = 'no'; call(listeners, P.state); });
  };
  /* Kurie žaidimai galimi kambaryje: dainoms spėti reikia „YouTube“ */
  P.list = function () {
    var yt = !!HK.yt && HK.yt.possible();
    return ['songs', 'snip', 'timeline', 'trivia'].filter(function (k) { return P.games[k] && (yt || (k !== 'songs' && k !== 'snip')); });
  };

  /* QR biblioteka (qrcode-generator, MIT) įkeliama tik vedėjui – telefonams jos nereikia */
  var qrWait = null, qrCache = {};
  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    if (qrWait) return qrWait;
    qrWait = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'js/vendor/qrcode.js' + (N.VER ? '?v=' + N.VER : ''); // po atnaujinimo ir ji imama nauja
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

  /* ---------- Kambarys, kurį šis įrenginys jau turi ----------
   * sessionStorage „host“ – šio skirtuko kambarys (perkrovus puslapį grįžtam į jį patys), localStorage „room“ – kad kambarį būtų galima
   * atidaryti ir uždarius skirtuką: tiek pat, kiek serveris jį laiko be ekrano (HOST_GONE faile server/rooms.py – 3 val.). */
  function kept() {
    var r = HK.store.get('room', null);
    return r && r.room && r.key && Date.now() - r.t < 179 * 60000 ? r : null;
  }
  function lose() { ss.set('host', null); HK.store.set('room', null); }

  /* ---------- Paleidimas: ar šis puslapis turi grįžti į kambarį? ---------- */
  P.urlCode = function () { var m = /[?&]k=([A-Za-z]{4})(?:[&#]|$)/.exec(location.search); return m ? m[1].toUpperCase() : ''; };
  P.boot = function () {
    if (P.state === 'no') return null;
    var code = P.urlCode();
    if (code) return {join: code};               // nuskenuotas QR kodas
    var pj = N.seat();
    if (pj) return {join: pj.room, auto: true};  // telefonas perkrautas žaidimo metu
    var h = ss.get('host');
    if (!h || !h.room || !h.key) return null;
    if (!h.away) return {host: h.cfg || {}};     // didysis ekranas perkrautas
    LIVE = makeRoom(h.cfg || {}, null); LIVE.start(); // kambarys laukė, kol pradžios ekrane renkamas žaidimas – telefonai lieka prisijungę
    return null;
  };
  /* Pradžios ekrano kortelė „Kambarys ABCD“: {code, players, game – pristabdytas žaidimas}. Yra ir uždarius skirtuką */
  P.card = function () {
    if (LIVE) return LIVE.code() ? LIVE.card() : null;
    var r = kept(), g = r && HK.session.get(), on = g && g.m === 'phones' && g.s.room === r.room ? g.i : null; // on – nebaigtas to kambario žaidimas
    return r ? {code: r.room, players: on ? on.p : r.people || [], game: on ? on.t : ''} : null;
  };
  P.close = function () {
    if (LIVE) { LIVE.close(); return; }
    var r = kept();
    if (r) N.room(r.room, 'leave', {id: 'host', key: r.key, gone: true}).then(null, N.quiet); // gone – tik jei ekrano ten tikrai nėra (gal žaidžiama kitame lange)
    lose(); call(roomers);
  };

  /* Žaidėjo ženkliukas su taškais: didžiajame ekrane jis – mygtukas (žetonai, pašalinimas) */
  P.chip = function (p, cls, more) {
    return '<button type="button" class="board-p' + (cls || '') + (p.online ? '' : ' off') + '" data-act="player" data-id="' + esc(p.id) + '" style="--pc:' + p.color + '">' +
      HK.av(p) + '<span>' + esc(p.name) + '</span><b>' + p.score + '</b>' + (more || '') + '</button>';
  };
  /* Nugalėtojų pakyla: 2 – 1 – 3 vieta, ketvirtas – po ja */
  P.podium = function (rank, unit) {
    var step = function (p, at) {
      return p ? '<li class="s' + at + '" style="--pc:' + esc(p.color) + '">' + HK.av(p, 'big') + '<span class="pn">' + esc(p.name) + '</span>' +
        '<span class="pd"><i class="place">' + p.place + '</i><b>' + p.score + '</b> <small>' + esc(unit) + '</small></span></li>' : '';
    };
    return '<ol class="podium pod">' + step(rank[1], 2) + step(rank[0], 1) + step(rank[2], 3) + '</ol>' +
      (rank.length > 3 ? '<ol class="podium rest">' + rank.slice(3).map(function (p) {
        return '<li style="--pc:' + esc(p.color) + '"><span class="place">' + p.place + '</span><span class="pn">' + HK.av(p) + esc(p.name) + '</span><b>' + p.score + '</b></li>';
      }).join('') + '</ol>' : '');
  };

  /* ----- Bendros klausimų žaidimų dalys (party-quiz.js, party-snip.js) ----- */
  P.bar = function (word, i, n, more) { // viršus: kelintas klausimas, taškeliai ir mygtukai
    for (var k = 0, d = ''; k < n; k++) d += '<i class="' + (k < i ? 'was' : k === i ? 'now' : '') + '"></i>';
    return '<div class="ph-bar"><p class="qz-n">' + word + ' <b>' + (i + 1) + '</b> iš ' + n + '</p><div class="qz-dots" aria-hidden="true">' + d + '</div>' + more + '</div>';
  };
  P.intro = function (pic, title, more) { return '<div class="qz-card">' + pic + '<h1>' + title + '</h1>' + (more || '') + '</div>'; };
  /* Klausimo rezultatas: gains – kiek kas gavo, hot – kelintas teisingas iš eilės (ar kitas ženklas, pvz. ⚡), was ir at – taškai ir vieta prieš klausimą */
  P.tally = function (ranked) {
    var res = {gains: {}, hot: {}, was: {}, at: {}};
    ranked.forEach(function (p, i) { res.was[p.id] = p.score; res.at[p.id] = i; });
    return res;
  };
  P.board = function (l, res) { // taškų lentelė: stulpeliai paauga, eilutės susikeičia vietomis
    var max = Math.max(1, l.length ? l[0].score : 1);
    return '<ol class="ph-board' + (l.length > 4 ? ' many' : '') + '">' + l.map(function (p, i) {
      var g = res.gains[p.id], hot = res.hot[p.id], was = res.was[p.id] || 0;
      return '<li style="--pc:' + p.color + ';--d:' + ((res.at[p.id] == null ? i : res.at[p.id]) - i) + ';--w0:' + (was / max * 100).toFixed(1) + '%;--w1:' + (p.score / max * 100).toFixed(1) + '%"><span class="place">' + p.place + '</span>' +
        '<span class="pn">' + HK.av(p) + '<span>' + esc(p.name) + '</span></span>' + (hot ? '<em class="hot">' + (hot > 0 ? '🔥' : '') + hot + '</em>' : '') +
        (g > 0 ? '<em class="up">+' + g + '</em>' : '<em class="no">' + (g === 0 ? '✗' : '–') + '</em>') + '<b data-up="' + was + '">' + p.score + '</b></li>';
    }).join('') + '</ol>';
  };
  P.countUp = function (root) { HK.$$('[data-up]', root).forEach(function (el) { HK.countUp(el, +el.getAttribute('data-up'), +el.textContent, 700, 900); }); }; // taškai suskaičiuojami akyse
  P.songCard = function (s) { // kokia tai buvo daina
    return '<div class="qz-song">' + HK.vinyl(!!HK.yt && HK.yt.possible() && HK.yt.ids(s).length > 0, 'sm') + '<div><h3>„' + esc(s.t) + '“</h3><p>' + esc([s.a, HK.yearLabel(s)].filter(Boolean).join(' · ')) + '</p></div>' + HK.listenHtml(s) + '</div>';
  };

  HK.games.phones = function (opts, old) { // old – tęsiamas išsaugotas žaidimas (žr. pack)
    if (LIVE && old && old.room !== LIVE.code()) LIVE.close();
    if (LIVE) LIVE.enter(opts, !!old); else LIVE = makeRoom(opts, old);
    return LIVE.scr;
  };

  /* ======================================================================
   * KAMBARYS
   * ====================================================================== */
  function makeRoom(cfg, old) {
    var saved = old ? {room: old.room, key: old.key, people: old.people, e: old.e, last: old.last} : ss.get('host') || kept();
    var code = null, key = null, link = null, epoch = '', alive = true, started = false, recovering = false, online = true;
    var did = 0, sent = 0; // did – iki kurio telefonų paspaudimo jau įvykdyta, sent – kiek kartų siųstas telefonų vaizdas
    var roster = null, order = [], color = {}, animal = {}, shown = {}; // shown – kokie veikėjai jau parodyti laukiamajame (naujas ar pakeistas įšoka)
    /* phase: connecting, lost, taken, lobby, game, end.
       held – žaidimas pristabdytas (pauzė), cold – ką tik atkurtas iš įrašo, late – per pauzę pasikeitė žaidėjai,
       parked – kambarys atidarytas, bet ekrane – pradžia, nustatymai ar kitas žaidimas, go – grįžus tęsti iš karto */
    var phase = 'connecting', why = '', game = null, held = false, cold = false, late = false, parked = false, go = false;
    var root = null, auto = null, before = null, beat = null; // auto – „Toliau“ pats po kelių sekundžių; before – rekordai prieš žaidimo pabaigą
    var ver = {}, met = {}, stale = false, looked = 0; // telefonų puslapių versijos, kada telefonas pirmą kartą matytas; stale – pasenęs šis puslapis, looked – kada tikrinta
    var me = {};

    /* Ką kambarys duoda žaidimui */
    var R = {
      score: {}, // žaidėjo id → {score, right, wrong}
      cfg: function () { return cfg; },
      list: list,
      order: function () { return order; },
      players: players,
      inRoom: function (id) { return list().some(function (p) { return p.id === id; }); },
      here: function (id) { return list().some(function (p) { return p.id === id && p.online; }); },
      name: function (id) { var p = list().filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; },
      root: function () { return phase === 'game' && !held ? root : null; },
      send: resend, // telefonams – naujas vaizdas (žaidimo state())
      show: function () { resend(); draw(); },
      part: function (sel, html) { var r = R.root(), el = r && HK.$(sel, r); if (el) el.outerHTML = html; }, // perpiešti tik dalį – kad kitų dalių animacijos neprasidėtų iš naujo
      auto: startAuto, stopAuto: stopAuto, more: moreAuto, nextBtn: nextBtn, next: goNext, tune: tune,
      pauseBtn: function () { return '<button type="button" class="btn ghost sm hold" data-act="hold">' + P.PAUSE + '<span>Pauzė</span></button>'; },
      finish: finish,
      reopen: function () { if (phase === 'end') { phase = 'game'; HK.store.set('records', before); } } // „Atgal“ iš rezultatų
    };

    /* ----- žaidėjai ----- */
    function list() { return roster || []; }
    function sync() {
      var ids = {};
      roster.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(color).forEach(function (id) { if (!ids[id]) { delete color[id]; delete R.score[id]; delete animal[id]; delete shown[id]; } }); // išėjusiųjų spalvos atsilaisvina
      roster.forEach(function (p) {
        if (!color[p.id]) color[p.id] = freeColor();
        if (HK.animal(p.animal)) animal[p.id] = p.animal; // žaidėjo pasirinktas telefone
        else if (!animal[p.id]) animal[p.id] = freeAnimal();
        if (!R.score[p.id]) R.score[p.id] = {score: 0, right: 0, wrong: 0};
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
    function freeColor() {
      var used = {};
      Object.keys(color).forEach(function (id) { used[color[id]] = 1; });
      for (var i = 0; i < HK.COLORS.length; i++) if (!used[HK.COLORS[i]]) return HK.COLORS[i];
      return HK.COLORS[0];
    }
    function moveRoster(from, to) {
      var ids = roster.map(function (p) { return p.id; }), id = ids.splice(from, 1)[0];
      ids.splice(to, 0, id);
      order = ids.concat(order.filter(function (x) { return ids.indexOf(x) < 0; }));
      sync(); resend(); drawSlots();
    }
    function players(ranked) {
      var l = list().map(function (p) {
        return {id: p.id, name: p.name, color: color[p.id], animal: animal[p.id], score: R.score[p.id] ? R.score[p.id].score : 0, online: !!p.online};
      });
      if (ranked) {
        l.sort(function (a, b) { return b.score - a.score; });
        l.forEach(function (p, i) { p.place = i > 0 && l[i - 1].score === p.score ? l[i - 1].place : i + 1; });
      }
      return l;
    }

    /* ----- siuntimas telefonams: visada visas vaizdas -----
     * last – iki kurio paspaudimo jau įvykdyta: telefonas pagal tai žino, kad jo paspaudimas gautas, ir atrakina mygtukus */
    function state() {
      if (phase === 'game') return held ? {t: 'pause', players: players(), note: cold ? 'Didysis ekranas grįžo – tuoj tęsime.' : ''} : game.state();
      if (phase === 'end') return {t: 'end', players: players(true), unit: game.end().unit};
      return {t: 'lobby', players: players(), game: P.games[cfg.src] ? P.games[cfg.src].name : '', note: !parked ? '' : HK.$('#view .setup') ? 'Keičiami žaidimo nustatymai…' : 'Renkamas žaidimas…'};
    }
    function resend() {
      if (!link || ['lobby', 'game', 'end'].indexOf(phase) < 0) return;
      var s = state();
      s.last = did; sent++;
      s.v = N.VER; s.h = N.tab; // pagal versiją telefonas atsinaujina pats, o naujam didžiajam ekranui (h) praneša savąją
      link.show(s);
    }

    /* ----- ryšys su serveriu ----- */
    function connect() {
      phase = 'connecting'; draw();
      if (P.old) { lost('Kambarių serveris dar senos versijos. Serveryje paleisk: sudo docker restart muzikinis-rooms'); return; }
      N.api('api/room', saved ? {room: saved.room, key: saved.key, tab: N.tab, players: saved.people} : {tab: N.tab}).then(function (r) {
        var same = r.resumed || r.restored, had = !same && saved && (saved.people || []).length, g = HK.session.get(), lobby = !old;
        if (!alive) { if (!same) N.room(r.room, 'leave', {id: 'host', key: r.key}).then(null, N.quiet); return; } // kol kūrėm, ekranas jau išėjo
        if (!old && same && g && g.m === 'phones' && g.s.room === r.room) { old = g.s; me.scr.ses = {m: 'phones', c: cfg, id: g.id, n: g.n}; } // yra nebaigtas šio kambario žaidimas – laukiamajame jį bus galima tęsti
        joined(r, old ? {e: old.e, last: old.last} : saved);
        if (old && same) { restore(); if (lobby) toLobby(); return; }
        old = null;
        forget();
        if (had) HK.toast('Ankstesnis kambarys jau uždarytas – čia naujas');
        toLobby();
      }, function (e) {
        if (alive) lost(e.status === 0 || e.status === 404 || e.status >= 500 ? 'Kambarių serveris nepasiekiamas.' : cap(e.error));
      });
    }
    function lost(msg) { if (parked) { destroy(); return; } phase = 'lost'; why = msg; draw(); }
    function joined(r, was) { // resumed – tas pats kambarys, restored – serveris buvo perkrautas ir kambarį atkūrė su tomis pačiomis vietomis
      if (!r.resumed && !r.restored) { roster = null; order = []; color = {}; animal = {}; shown = {}; R.score = {}; }
      did = r.resumed && was && was.e === r.e ? was.last || 0 : r.n; // paspaudimai, atėję, kol ekrano nebuvo, įvykdomi dabar
      code = r.room; key = r.key; epoch = r.e;
      if (link) link.close();
      online = true;
      link = N.link({room: code, id: 'host', key: key, host: true, e: r.e, last: did, sv: r.sv, got: onNews, net: net, fail: onFail});
      if (roster || !saved) remember();
      if (!beat) beat = setInterval(remember, 60000); // kol kambarys atidarytas, jo įrašas nepasensta
      call(roomers);
    }
    function seats() { return roster ? roster.map(function (p) { return {id: p.id, name: p.name, animal: animal[p.id], color: color[p.id]}; }) : (saved && saved.people) || []; }
    function remember() {
      if (!code) return;
      saved = {room: code, key: key, people: seats()};
      ss.set('host', {room: code, key: key, people: saved.people, cfg: cfg, away: parked ? 1 : 0});
      HK.store.set('room', {room: code, key: key, people: saved.people, t: Date.now()});
    }
    function onFail(e) { // serveris nebeįleidžia
      link = null;
      if (!alive) return;
      if (!e.d.tab) { recover(); return; }
      if (game) { game.stop(); game = null; } // tą patį kambarį atidarė kitas skirtukas – ten ir žaidžiama
      stopAuto(); ss.set('host', null); code = null; phase = 'taken';
      if (root) draw(); else destroy();
    }
    function recover() { // kambario serveryje nebėra: jis perkrautas (tada atkuriamas tas pats kambarys) arba kambarys uždarytas
      if (!alive || recovering || !code) return;
      recovering = true; net(false);
      N.api('api/room', {room: code, key: key, tab: N.tab, players: seats()}).then(function (r) {
        recovering = false;
        if (!alive) return;
        joined(r, {e: epoch, last: did});
        net(true);
        if (r.resumed || r.restored) { resend(); return; }
        HK.toast('Kambarys sukurtas iš naujo – prisijunkite telefonais dar kartą');
        dropGame(); toLobby();
      }, function () {
        recovering = false;
        if (alive) setTimeout(recover, 2000);
      });
    }
    function net(ok) { online = ok; paintNet(); }
    /* Senas puslapis telefone: naujas pats praneša versiją, o atidarytas prieš atnaujinimą tyli arba sako kitą – prašom perkrauti */
    function oldPhones() {
      return !N.VER || stale ? [] : list().filter(function (p) { return p.online && (ver[p.id] == null ? Date.now() - met[p.id] > 6000 : ver[p.id] !== N.VER); });
    }
    function checkVer(now) { // ar serveryje jau naujesnė versija nei šis puslapis
      if (!N.VER || (!now && Date.now() - looked < 60000)) return;
      looked = Date.now();
      N.latest(function (v) { if (!alive) return; if (v && v !== N.VER) stale = true; paintNet(); });
    }
    function paintNet() { // juostelė viršuje: ryšys, pasenęs šis puslapis arba telefonai
      var el = root && HK.$('#ph-net', root), l = oldPhones(), h = '';
      if (!el) return;
      if (!online && code) h = '<span>Ryšys su serveriu nutrūko – jungiamasi iš naujo…</span>';
      else if (stale && phase === 'lobby') h = '<span>Yra naujesnė žaidimo versija</span><button type="button" class="btn sm" data-act="fresh">Atnaujinti</button>';
      else if (l.length) h = '<span>' + esc(l.map(function (p) { return p.name; }).join(', ')) + ' – perkrauk' + (l.length > 1 ? 'ite puslapį telefonuose' : ' puslapį telefone') + '</span>';
      if (el.getAttribute('data-h') === h) return;
      el.setAttribute('data-h', h); el.innerHTML = h; el.hidden = !h;
    }
    function forget() { // išsaugoto kambario žaidimo tęsti nebegalima (kitų žaidimų įrašo neliečiam)
      var g = HK.store.get('game', null);
      if (g && g.m === 'phones') HK.store.set('game', null);
      if (!parked) HK.session.clear();
    }
    function dropGame() { stopAuto(); if (game) { game.stop(); game = null; } held = cold = late = false; forget(); }
    function close() { // kambarys uždaromas visiems
      var c = code;
      dropGame(); lose(); destroy();
      if (c) N.room(c, 'leave', {id: 'host', key: key}).then(null, N.quiet);
    }
    function destroy() {
      if (!alive) return;
      alive = false; code = null;
      stopAuto(); clearInterval(beat);
      if (game) { game.stop(); game = null; }
      if (link) { link.close(); link = null; }
      if (LIVE === me) LIVE = null;
      call(roomers);
    }

    function onNews(n) {
      var was = sent;
      if (n.roster) onRoster(n.roster);
      (n.msgs || []).forEach(function (m) {
        did = m.n;
        if (m.data && m.data.t === 'ver') { ver[m.from] = String(m.data.v); if (m.data.v === N.VER) paintNet(); else checkVer(true); return; }
        if (phase === 'game') try { game.msg(m.from, m.data || {}, held); } catch (e) { console.error(e); } // vienas blogas paspaudimas neturi sustabdyti kitų
      });
      if (n.msgs && n.msgs.length && sent === was) resend(); // nieko nepasikeitė, bet telefonas turi sužinoti, kad paspaudimas gautas
    }
    function onRoster(now) { // kas nors prisijungė, išėjo, pasikeitė vardą ar gyvūną, užmigo arba atsibudo jo telefonas
      var more = roster && now.length > roster.length;
      roster = now;
      sync(); remember();
      roster.forEach(function (p) { if (p.online && !met[p.id]) { met[p.id] = Date.now(); setTimeout(paintNet, 6200); } });
      if (phase === 'game' && !held) game.roster();
      else {
        late = late || !!game;
        resend();
        if (phase === 'lobby') { if (more && !parked) HK.sfx('join'); drawSlots(); } else if (phase === 'game') draw();
      }
      if (parked) call(roomers);
    }

    /* ----- žaidimas ----- */
    function toLobby() { // pristabdytas žaidimas (jei buvo) lieka – jį iš laukiamojo dar galima tęsti
      phase = 'lobby'; checkVer();
      if (!parked && !HK.yt.busy()) HK.yt.close(); // atsakyme įjungta „Klausyti dainos“ į laukiamąjį neina; pristabdyta žaidimo daina lieka
      resend(); draw();
      if (!parked && HK.yt && HK.yt.possible()) HK.yt.warm(); // grotuvas pasiruošia, kol jungiasi telefonai
    }
    function startGame() {
      if (!list().length) { HK.toast('Pirmiausia prisijunkite telefonais – nuskenuokite QR kodą'); return; }
      if (P.list().indexOf(cfg.src) < 0) { HK.toast('„YouTube“ neveikia – rinkis kitą žaidimą'); drawPick(); return; }
      var fresh = P.games[cfg.src].make(R);
      if (!fresh.ready()) { HK.toast('Pasirinktuose paketuose per mažai dainų – pakeisk nustatymus'); return; }
      dropGame();
      roster.forEach(function (p) { R.score[p.id] = {score: 0, right: 0, wrong: 0}; });
      HK.session.use(me.scr);
      HK.sfx('tap');
      game = fresh; phase = 'game';
      game.start();
    }
    function hold() { // pauzė: laikas ir daina sustoja, telefonuose – „Pauzė“
      if (phase !== 'game' || held) return;
      if (auto) { clearInterval(auto.t); auto.left = auto.end - Date.now(); }
      game.hold(true);
      held = true;
      resend(); draw();
    }
    function goOn() {
      if (!game || !held) return;
      phase = 'game'; held = cold = false;
      HK.session.use(me.scr);
      HK.sfx('tap');
      if (auto) startAuto(auto.left / 1000);
      if (!game.hold(false)) { resend(); draw(); } // true – žaidimas jau pats parodė naują vaizdą
      if (late) { late = false; if (game && phase === 'game') game.roster(); }
    }
    function finish() {
      stopAuto(); game.stop();
      phase = 'end';
      before = HK.store.get('records', []);
      HK.session.clear(); HK.session.use(me.scr); // sužaista – tęsti nebėra ko (bet „Žaisti dar kartą“ vėl saugosim)
      var rank = players(true), rec = game.end().rec;
      rec.game = P.games[game.src].name;
      if (rank.length) HK.saveRecords('phones', rank, rec);
      HK.sfx('win');
      resend(); draw();
      if (rank.length) HK.confetti();
    }
    function goNext() { if (phase === 'game' && !held) { stopAuto(); game.next(); } }
    /* „Toliau“ pats po sec sekundžių (likęs laikas – mygtuke #ph-next) */
    function startAuto(sec) {
      if (auto) clearInterval(auto.t);
      auto = {end: Date.now() + sec * 1000, t: setInterval(tickAuto, 250)};
      tickAuto();
    }
    function moreAuto(sec) { if (auto && auto.end - Date.now() < sec * 1000) startAuto(sec); } // kažkas dar taisoma – „Toliau“ palaukia bent tiek
    function tickAuto() {
      if (Date.now() >= auto.end) { goNext(); return; }
      paintAuto();
    }
    function autoText() { return auto ? ' (' + Math.max(1, Math.ceil((auto.end - Date.now()) / 1000)) + ')' : ''; }
    function paintAuto() { var b = root && HK.$('#ph-next i', root); if (b) b.textContent = autoText(); }
    function stopAuto() { if (auto) { clearInterval(auto.t); auto = null; paintAuto(); } }
    function nextBtn() { return '<button class="btn pri big" data-act="next" id="ph-next" autofocus><span>' + (game.last() ? 'Rezultatai' : 'Toliau') + '</span><i>' + autoText() + '</i></button>'; }

    /* Išsaugojimui: tas pats kambarys, žaidėjų spalvos ir taškai, žaidimo klausimai ar kortelės */
    function pack() {
      if (!code || !game || phase === 'end') return null;
      return {room: code, key: key, e: epoch, last: did, people: seats(), src: game.src, order: order, color: color, animal: animal, score: R.score, g: game.pack()};
    }
    function restore() { // didysis ekranas grįžo: viskas atkuriama, o tęsiama paspaudus (naršyklė garsą leidžia tik žmogui paspaudus)
      var o = old;
      old = null;
      order = o.order; color = o.color; animal = o.animal; R.score = o.score;
      cfg.src = o.src;
      game = P.games[o.src].make(R);
      game.load(o.g);
      phase = 'game'; held = cold = true;
      resend(); draw();
      if (HK.yt && HK.yt.possible()) HK.yt.warm();
    }

    /* Foninė muzika: laukiamajame ir tuose žaidimuose, kurie jos patys prašo (Viktorina). Kol skamba daina ir visur kitur – tyla */
    function tune() { if (root) HK.music.play(HK.yt.on() ? '' : phase === 'lobby' ? 'lobby' : phase === 'game' && !held && game.tune ? game.tune() : ''); }

    /* ----- piešimas ----- */
    function draw() {
      if (!root) return;
      var h;
      if (phase === 'connecting') h = '<div class="ph-wait">' + P.EQ + '<p>Kuriamas kambarys…</p></div>';
      else if (phase === 'lost') {
        h = '<div class="ph-wait"><h2>Nepavyko sukurti kambario</h2><p>' + esc(why) + '</p>' +
          '<p class="f-note">Kova telefonais veikia tik žaidimo svetainėje, kurioje įjungtas kambarių serveris.</p>' +
          '<div class="row"><button class="btn" data-act="home">Atgal</button><button class="btn pri" data-act="retry" autofocus>Bandyti dar kartą</button></div></div>';
      } else if (phase === 'taken') {
        h = '<div class="ph-wait"><h2>Kambarys atidarytas kitame lange</h2><p>Žaiskite ten, o šį langą gali uždaryti.</p>' +
          '<div class="row"><button class="btn" data-act="home" autofocus>Į pradžią</button></div></div>';
      } else if (phase === 'lobby') h = lobbyHtml();
      else if (phase === 'end') h = endHtml();
      else h = held ? pausedHtml() : game.html();
      root.className = 'game ph-host at-' + (phase === 'game' ? (held ? 'pause' : game.src) : phase);
      root.innerHTML = h + '<p class="ph-net" id="ph-net" role="status" hidden></p>';
      me.scr.title = code ? 'Kambarys ' + code : 'Kova telefonais';
      HK.setHeader(me.scr.title);
      tune();
      paintNet();
      if (phase === 'lobby') { paintQr(); HK.dragSort(HK.$('#ph-slots', root), 'li[data-id]', '.grip', moveRoster); } // ėjimų eilė – tempiant
      if (phase === 'game' && !held && game.drawn) game.drawn(root);
      if (!HK.isTouch) {
        var f = HK.$('[autofocus]', root);
        if (f) HK.focus(f, {preventScroll: true});
      }
      HK.undoBtn(); HK.session.touch();
    }
    function pausedHtml() {
      return '<div class="ph-wait ph-paused"><p class="kicker">' + esc(P.games[game.src].name) + '</p><h1>' + (cold ? 'Žaidimas išsaugotas' : 'Pauzė') + '</h1><div class="board">' +
        players().map(function (p) { return P.chip(p); }).join('') + '</div><button class="btn pri big" data-act="resume" autofocus>Tęsti žaidimą</button>' +
        '<div class="row"><button class="btn" data-act="lobby">Kitas žaidimas</button><button class="btn ghost" data-act="quit">Uždaryti kambarį</button></div></div>';
    }
    /* Laukiamasis: QR kodas, žaidėjai ir žaidimo pasirinkimas – viskas viename ekrane */
    function lobbyHtml() {
      return '<div class="ph-lobby"><div class="ph-join"><div class="ph-qr" id="ph-qr"></div>' +
        '<p class="ph-code">' + esc(code) + '</p>' +
        '<p class="f-note">Nuskenuok telefonu arba įvesk kodą svetainėje <b>' + esc(location.host) + '</b></p>' +
        '<button class="btn ghost sm" data-act="quit">Uždaryti kambarį</button></div>' +
        '<div class="ph-side"><ol class="ph-slots' + (P.max > 4 ? ' many' : '') + '" id="ph-slots">' + slotsHtml() + '</ol><div id="ph-pick">' + pickHtml() + '</div></div></div>';
    }
    function slotsHtml() {
      var l = players(), out = '';
      for (var i = 0; i < Math.max(P.max, l.length); i++) {
        var p = l[i], look = p && p.animal + '|' + p.name;
        if (p) {
          out += '<li class="' + (p.online ? '' : 'off') + (shown[p.id] === look ? '' : ' pop') + '" data-id="' + esc(p.id) + '" style="--pc:' + p.color + '">' +
            (l.length > 1 ? '<button type="button" class="grip" aria-label="Perkelti: ' + esc(p.name) + ' (rodyklės į šonus)">' + HK.GRIP + '</button>' : '') +
            '<button type="button" class="ph-x" data-act="kick" data-id="' + esc(p.id) + '" aria-label="Pašalinti: ' + esc(p.name) + '">×</button>' +
            HK.av(p) + '<b>' + esc(p.name) + '</b>' + (p.online ? '' : '<small>trumpam išėjo</small>') + '</li>';
          shown[p.id] = look;
        } else out += '<li class="free"><span class="av" aria-hidden="true">+</span><b>Laisva</b></li>';
      }
      return out;
    }
    function pickHtml() {
      var ks = P.list();
      if (ks.indexOf(cfg.src) < 0) cfg.src = ks[0];
      return '<div class="ph-games" role="radiogroup" aria-label="Žaidimas">' + ks.map(function (k) {
        var g = P.games[k], on = k === cfg.src;
        return '<button type="button" role="radio" aria-checked="' + on + '" class="ph-game m-' + g.ico + (on ? ' on' : '') + '" data-act="pick" data-g="' + k + '">' + HK.icon(g.ico) +
          '<b>' + g.name + '</b><span>' + g.short + '</span></button>';
      }).join('') + '</div><p class="ph-sum"><span>' + esc(P.games[cfg.src].sum(cfg)) + '</span><button type="button" class="btn ghost sm" data-act="settings">Keisti</button></p>' +
        '<div class="row end"><button class="btn ghost" data-act="home">Į pradžią</button>' + (game && game.src === cfg.src ? // šis žaidimas pristabdytas
          '<button class="btn big" data-act="start" id="ph-start">Pradėti naują</button><button class="btn pri big" data-act="resume" autofocus>Tęsti pradėtą</button>' :
          '<button class="btn pri big" data-act="start" id="ph-start" autofocus>Pradėti</button>') + '</div>';
    }
    function drawPick() { var el = root && phase === 'lobby' && HK.$('#ph-pick', root); if (el) el.innerHTML = pickHtml(); }
    function drawSlots() {
      var el = root && HK.$('#ph-slots', root);
      if (!el) return;
      var had = el.contains(document.activeElement);
      el.innerHTML = slotsHtml();
      if (had && !HK.isTouch) HK.focus(HK.$('#ph-pick .btn.pri', root));
    }
    function paintQr() {
      var box = HK.$('#ph-qr', root), c = code;
      if (!box) return;
      loadQr().then(function () {
        if (c !== code || !document.body.contains(box)) return;
        try { box.innerHTML = qrSvg(joinUrl(c)); } catch (e) { box.innerHTML = '<p class="f-note">QR kodo nupiešti nepavyko – naudokite kambario kodą.</p>'; }
      }, function () { box.innerHTML = '<p class="f-note">QR kodo įkelti nepavyko – naudokite kambario kodą.</p>'; });
    }
    function endHtml() {
      var rank = players(true), tie = rank[1] && rank[1].score === rank[0].score;
      return '<div class="results"><p class="kicker">' + esc(P.games[game.src].name) + '</p>' +
        '<h1>' + (!rank.length ? 'Žaidimas baigtas' : tie ? 'Lygiosios!' : 'Laimėjo ' + esc(rank[0].name) + '!') + '</h1>' + P.podium(rank, game.end().unit) +
        '<div class="row"><button class="btn pri big" data-act="again" autofocus>Žaisti dar kartą</button>' +
        '<button class="btn big" data-act="lobby">Kitas žaidimas</button><button class="btn ghost" data-act="quit">Uždaryti kambarį</button></div></div>';
    }

    /* ----- valdymas ----- */
    function kick(id) {
      var name = R.name(id);
      if (!name) return;
      HK.modal('<h3>Pašalinti žaidėją „' + esc(name) + '“?</h3><p>Šis telefonas bus atjungtas, o jo vieta atsilaisvins.</p>' +
        '<div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="kick-yes">Pašalinti</button></div>');
      HK.$('#kick-yes').addEventListener('click', function () {
        HK.modalClose();
        N.room(code, 'leave', {id: 'host', key: key, kick: id}).then(null, function (e) { HK.toast(cap(e.error)); });
      });
    }
    function player(id) { // paspaustas žaidėjo ženkliukas: žetonai (jei žaidime jų yra) ir pašalinimas
      var p = players().filter(function (x) { return x.id === id; })[0], more = game && game.player ? game.player(id) : null;
      if (!p) return;
      HK.modal('<div class="pm" style="--pc:' + p.color + '">' + HK.av(p, 'big') + '<h3>' + esc(p.name) + '</h3></div>' + (more ? '<div id="pm-more">' + more.html() + '</div>' : '') +
        '<div class="row"><button class="btn ghost" id="pm-kick">Pašalinti</button><button class="btn pri" data-close autofocus>Gerai</button></div>');
      HK.$('#pm-kick').addEventListener('click', function () { HK.modalClose(); kick(id); });
      if (more) HK.$('#pm-more').addEventListener('click', function (e) {
        var b = e.target.closest('[data-d]'), d = b && b.getAttribute('data-d'), box = HK.$('#pm-more');
        if (!b || b.disabled) return;
        more.change(+d);
        box.innerHTML = more.html();
        var again = HK.$('[data-d="' + d + '"]', box); if (again && !HK.isTouch) HK.focus(again);
      });
    }
    function quit() {
      if (!code || !list().length) { close(); HK.go('home'); return; }
      HK.modal('<h3>Uždaryti kambarį?</h3><p>Visi telefonai atsijungs. Jei nori tik kito žaidimo – uždaryti nereikia.</p>' +
        '<div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="quit-yes">Uždaryti</button></div>');
      HK.$('#quit-yes').addEventListener('click', function () { HK.modalClose(); close(); HK.go('home'); });
    }

    me.scr = {
      title: 'Kova telefonais', wide: true, ytDep: true,
      render: function () { return '<section class="game ph-host" id="ph"></section>'; },
      mount: function (v) {
        root = HK.$('#ph', v);
        root.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-yt]')) stopAuto(); }); // klausoma dainos – kitas klausimas pats nebeprasideda
        N.awake(true);
        if (!started) { started = true; connect(); return; }
        if (parked) { parked = false; remember(); }
        if (go) { go = false; goOn(); return; }
        resend(); draw();
      },
      unmount: function () { // ekrane – kitas vaizdas, bet kambarys lieka
        N.awake(false);
        root = null;
        if (!alive) return;
        if (!code) { destroy(); return; }
        if (phase === 'game') hold();
        if (phase === 'end') { game.stop(); game = null; phase = 'lobby'; }
        parked = true; remember();
        setTimeout(function () { if (parked) resend(); }, 0); // tada jau žinosim, kas ekrane – nustatymai ar pradžia
      },
      acts: {
        start: function () { if (phase === 'lobby') startGame(); },
        again: function () { if (phase === 'end') startGame(); },
        pick: function (el) {
          cfg.src = el.getAttribute('data-g');
          HK.store.set('cfg.phones', cfg); HK.sfx('tap');
          drawPick(); resend(); remember();
          if (!HK.isTouch) HK.focus(HK.$('.ph-game.on', root));
        },
        settings: function () { HK.store.set('cfg.phones', cfg); HK.go('setup', 'phones'); }, // to žaidimo, kuris čia pažymėtas (neveikiant „YouTube“ – ne to, kuris įsimintas)
        hold: hold, resume: goOn,
        lobby: function () { if (phase === 'end') { game.stop(); game = null; } toLobby(); },
        next: goNext,
        player: function (el) { player(el.getAttribute('data-id')); },
        kick: function (el) { kick(el.getAttribute('data-id')); },
        quit: quit,
        retry: connect, fresh: N.refresh,
        home: function () { HK.go('home'); }
      },
      act: function (name, el) { if (phase === 'game' && !held && game.acts[name]) game.acts[name](el); }, // žaidimo mygtukai
      undo: {
        n: function () {
          if (!game || !game.undo || held) return -1;
          var n = game.undo.n();
          return phase === 'game' || (phase === 'end' && n > 0) ? n : -1;
        },
        go: function () { game.undo.go(); }
      },
      pack: pack,
      info: function () { return {t: P.games[game.src].name, p: players()}; },
      back: function () { if (phase === 'game' && !held) hold(); else HK.go('home'); }
    };
    me.code = function () { return code; };
    me.close = close;
    me.start = function () { started = parked = true; connect(); };
    me.card = function () { return {code: code, players: players(), game: game ? P.games[game.src].name : ''}; };
    me.enter = function (c, resume) { // grįžtama į atidarytą kambarį – galbūt su naujais nustatymais
      cfg = c;
      go = resume && !!game && held;
      if (!go && phase === 'game') phase = 'lobby';
    };
    return me;
  }
})(window.HK);
