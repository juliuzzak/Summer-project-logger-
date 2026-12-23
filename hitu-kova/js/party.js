/* Hitų kova – „Kova telefonais“, didysis ekranas (telefono pusė – phone.js, ryšys – net.js, serveris – server/rooms.py).
 *
 * Didysis ekranas (televizorius ar kompiuteris) yra VEDĖJAS: rodo klausimus, groja dainas, skaičiuoja taškus. Iki 4 draugų prisijungia
 * telefonais per QR kodą; telefonai siunčia tik paspaudimus.
 * Vedėjas visada siunčia PILNĄ telefonų vaizdą (ne pokyčius). Serveris paskutinį prisimena ir atiduoda telefonui, kuris grįžta
 * (perkrovus puslapį, atrakinus ekraną, dingus ryšiui), todėl niekas nepasimeta.
 * Žaidėjas, kuris trumpam išėjo iš žaidimo (užrakino telefoną, atidarė užrašus), lieka žaidime: jo vieta, eilė ir kortelės laukia.
 * claude.ai puslapyje ir atidarius failą iš disko serverio nėra, todėl ten šis režimas paslėptas.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, N = HK.net, cap = N.cap, ss = N.ss;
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

  P.check = function () {
    if (P.state !== 'off') return;
    if (window.claude || location.protocol === 'file:' || /[?&]rooms=0/.test(location.search)) { P.state = 'no'; return; }
    P.state = 'checking';
    N.api('api/ping').then(function (r) {
      P.state = r.ok ? 'ok' : 'no';
      P.old = !(r.api >= 2); // failai atnaujinti, o serverio programa dar sukasi sena
      if (r.max) P.max = r.max;
      changed();
    }, function () { P.state = 'no'; changed(); });
  };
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
  function chip(p) { return '<span class="chip" style="--pc:' + esc(p.color) + '"><i></i>' + esc(p.name) + '</span>'; }

  /* ---------- Paleidimas: ar šis puslapis turi grįžti į kambarį? ---------- */
  P.urlCode = function () { var m = /[?&]k=([A-Za-z]{4})(?:[&#]|$)/.exec(location.search); return m ? m[1].toUpperCase() : ''; };
  P.boot = function () {
    if (P.state === 'no') return null;
    var code = P.urlCode();
    if (code) return {join: code};               // nuskenuotas QR kodas
    var pj = N.seat();
    if (pj) return {join: pj.room, auto: true};  // telefonas perkrautas žaidimo metu
    var h = ss.get('host');
    if (h && h.room && h.key) return {host: h.cfg || {}}; // didysis ekranas perkrautas
    return null;
  };
  function forget() { var g = HK.store.get('game', null); if (g && g.m === 'phones') HK.session.clear(); } // kambarys uždarytas – šios kovos tęsti nebegalima
  function lastRoom() { var g = HK.session.get(); return g && g.m === 'phones' ? {room: g.s.room, key: g.s.key, people: g.s.people} : null; } // nauja kova – tame pačiame kambaryje: telefonams nereikia jungtis iš naujo
  /* Vedėjas išėjo iš nustatymų neprasidėjus naujam žaidimui – kambarį uždarom */
  P.endHosting = function () {
    var h = ss.get('host');
    if (!h) return;
    ss.set('host', null);
    forget();
    N.room(h.room, 'leave', {id: 'host', key: h.key}).then(null, N.quiet);
  };
  /* Nebaigtos kovos atsisakyta arba ją pakeitė kitas žaidimas: kambarys uždaromas, kad telefonai nelauktų grįžtančio ekrano.
     gone – tik jei didžiojo ekrano ten tikrai nėra (gal ta kova dar vyksta kitame skirtuke). */
  P.release = function (g) {
    N.room(g.s.room, 'leave', {id: 'host', key: g.s.key, gone: true}).then(null, N.quiet);
  };
  /* ======================================================================
   * VEDĖJAS – didysis ekranas
   * ====================================================================== */
  HK.games.phones = function (opts, old) { // old – tęsiama kova (žr. pack)
    var src = old ? old.src : opts.src === 'timeline' ? 'timeline' : opts.src !== 'trivia' && HK.yt && HK.yt.possible() ? 'songs' : 'trivia';
    var rounds = opts.rounds || 10, limit = opts.time || 15, packs = opts.packs || [], target = opts.target || 10;
    var AUTO = 12; // po kiek sekundžių pats rodomas kitas klausimas
    var saved = old ? {room: old.room, key: old.key, people: old.people, e: old.e, last: old.last} : ss.get('host') || lastRoom();
    var room = null, key = null, link = null, epoch = '', alive = true, keep = false, recovering = false, started = false, online = true;
    var did = 0, sent = 0; // did – iki kurio telefonų paspaudimo jau įvykdyta, sent – kiek kartų siųstas telefonų vaizdas
    var roster = [], color = {}, score = {}, animal = {}, order = [], shownTok = {};
    var phase = 'connecting', why = '', cur = null;
    var qs = [], spare = [], qi = -1, q = null, qid = Date.now(), idTop = qid, t0 = 0, answers = {};
    var timer = null, auto = null, soonT = null, root = null, asked = false; // asked – į dabartinį klausimą jau atsakyta (tęsiant – imamas kitas)
    var tl = null, tlT = null, TLW = 10, TLPICK = 20; // Laiko juosta: kiek sekundžių kiti gali apsispręsti dėl iššūkio ir rinktis vietą
    var hist = [], before = null; // „Atgal“: [ką pasakyti atšaukus, būsena prieš veiksmą]; before – rekordai prieš žaidimo pabaigą

    /* ----- žaidėjai ----- */
    function sync() {
      var ids = {};
      roster.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(color).forEach(function (id) { if (!ids[id]) { delete color[id]; delete score[id]; delete animal[id]; } }); // išėjusiųjų spalvos atsilaisvina
      roster.forEach(function (p) {
        if (!color[p.id]) color[p.id] = freeColor();
        if (HK.animal(p.animal)) animal[p.id] = p.animal; // žaidėjo pasirinktas telefone
        else if (!animal[p.id]) animal[p.id] = freeAnimal();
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

    /* ----- siuntimas telefonams: visada visas vaizdas -----
     * last – iki kurio paspaudimo jau įvykdyta: telefonas pagal tai žino, kad jo paspaudimas gautas, ir atrakina mygtukus */
    function send(state) { state.last = did; sent++; if (link) link.show(state); }
    function resend() { if (phase === 'q') sendQ(); else if (phase === 'tl') tlSend(); else if (cur) send(cur); }

    /* ----- kambarys ----- */
    function connect() {
      phase = 'connecting'; draw();
      if (P.old) { phase = 'lost'; why = 'Kambarių serveris dar senos versijos. Serveryje paleisk: sudo docker restart muzikinis-rooms'; draw(); return; }
      N.api('api/room', saved ? {room: saved.room, key: saved.key, tab: N.tab, players: saved.people} : {tab: N.tab}).then(function (r) {
        if (!alive) return;
        joined(r, saved);
        if (old && (r.resumed || r.restored)) { restore(); return; }
        if (old) { old = null; HK.toast('Kambario nebėra – prisijunkite telefonais iš naujo'); }
        toLobby();
      }, function (e) {
        if (!alive) return;
        phase = 'lost';
        why = e.status === 0 || e.status === 404 || e.status >= 500 ? 'Kambarių serveris nepasiekiamas.' : cap(e.error);
        draw();
      });
    }
    function joined(r, was) { // resumed – tas pats kambarys, restored – serveris buvo perkrautas ir kambarį atkūrė su tomis pačiomis vietomis
      if (!r.resumed && !r.restored) { roster = []; color = {}; score = {}; animal = {}; }
      did = r.resumed && was && was.e === r.e ? was.last || 0 : r.n; // paspaudimai, atėję, kol ekrano nebuvo, įvykdomi dabar
      room = r.room; key = r.key; epoch = r.e;
      remember();
      if (link) link.close();
      online = true;
      link = N.link({room: room, id: 'host', key: key, host: true, e: r.e, last: did, sv: r.sv, got: onNews, net: net, fail: onFail});
    }
    function seats() { return roster.map(function (p) { return {id: p.id, name: p.name, animal: animal[p.id]}; }); }
    function remember() { saved = {room: room, key: key, people: seats()}; ss.set('host', {room: room, key: key, people: saved.people, cfg: opts}); }
    /* Kovos būsena išsaugojimui: tas pats kambarys, žaidėjų spalvos ir taškai, klausimai arba Laiko juostos kortelės */
    function pack() {
      if (!room || ['tl', 'get', 'q', 'res', 'paused'].indexOf(phase) < 0) return null;
      var o = {room: room, key: key, e: epoch, last: did, people: seats(), src: src, order: order, color: color, animal: animal, score: score};
      if (src === 'timeline') o.tl = {all: HK.ids(tl.all), used: tl.used, said: tl.said, known: tl.known, closed: tl.closed, rv: tl.rv, now: tlSnap(), hist: hist, top: idTop};
      else { o.qs = qs.map(function (x) { return HK.slim(x, 's'); }); o.spare = HK.ids(spare.slice(0, 10)); o.qi = qi; o.asked = phase === 'paused' ? asked : phase === 'res'; }
      return o;
    }
    function restore() { // didysis ekranas grįžo: viskas atkuriama, o tęsiama paspaudus (naršyklė garsą leidžia tik žmogui paspaudus)
      var o = old, t = o.tl;
      old = null;
      order = o.order; color = o.color; animal = o.animal; score = o.score;
      if (t) {
        hist = t.hist; idTop = t.top;
        tl = {hide: t.closed && !!HK.yt && HK.yt.possible(), closed: t.closed, all: HK.songsOf(t.all), used: t.used, said: t.said, known: t.known, rv: t.rv + 1, um: '', fails: 0, lines: {}, tokens: {}};
        // iššūkių laikas jau praėjo – grįžtam prieš atvertimą
        tlLoad((t.now.phase === 'placed' || t.now.phase === 'pick') && hist.length ? hist.pop()[1] : t.now);
        tl.playing = false;
      } else { qs = o.qs.map(function (x) { return HK.fat(x, 's'); }); spare = HK.songsOf(o.spare); qi = o.qi; asked = o.asked; }
      phase = 'paused';
      cur = lobbyState('Didysis ekranas grįžo – tuoj tęsime.');
      send(cur);
      draw();
      if (HK.yt && HK.yt.possible() && src !== 'trivia') HK.yt.warm();
    }
    function goOn() {
      if (phase !== 'paused') return;
      HK.sfx('tap');
      if (src === 'timeline') {
        phase = 'tl';
        roster.forEach(function (p) { tlEnsure(p.id); }); tlScores();
        if (tl.phase === 'wait' || !tl.card) tlTurn(); else { tlSend(); draw(); }
        return;
      }
      if (!asked) qi--; // į klausimą dar neatsakyta – užduodamas iš naujo
      next();
    }
    function onFail(e) { // serveris nebeįleidžia
      link = null;
      if (!alive) return;
      if (!e.d.tab) { recover(); return; }
      stopRound(); keep = true; phase = 'taken'; draw(); // tą patį kambarį atidarė kitas skirtukas – ten ir žaidžiama
    }
    function recover() { // kambario serveryje nebėra: jis perkrautas (tada atkuriamas tas pats kambarys) arba kambarys uždarytas
      if (!alive || recovering || !room) return;
      recovering = true; net(false);
      N.api('api/room', {room: room, key: key, tab: N.tab, players: seats()}).then(function (r) {
        recovering = false;
        if (!alive) return;
        joined(r, {e: epoch, last: did});
        net(true);
        if (r.resumed || r.restored) { resend(); return; }
        HK.toast('Kambarys sukurtas iš naujo – prisijunkite telefonais dar kartą');
        toLobby();
      }, function () {
        recovering = false;
        if (alive) setTimeout(recover, 2000);
      });
    }
    function net(ok) { online = ok; paintNet(); }
    function paintNet() {
      var el = root && HK.$('#ph-net', root);
      if (el) el.hidden = online || phase === 'lost' || phase === 'connecting' || phase === 'taken';
    }
    function closeRoom() {
      ss.set('host', null);
      forget();
      if (room) N.room(room, 'leave', {id: 'host', key: key}).then(null, N.quiet);
      room = null;
    }

    function onNews(n) {
      var was = sent;
      if (n.roster) onRoster(n.roster);
      (n.msgs || []).forEach(function (m) {
        did = m.n;
        try { onMsg(m.from, m.data || {}); } catch (e) { console.error(e); } // vienas blogas paspaudimas neturi sustabdyti kitų
      });
      if (n.msgs && n.msgs.length && sent === was) resend(); // nieko nepasikeitė, bet telefonas turi sužinoti, kad paspaudimas gautas
    }
    function onRoster(list) { // kas nors prisijungė, išėjo, pasikeitė vardą ar gyvūną, užmigo arba atsibudo jo telefonas
      roster = list;
      sync();
      remember();
      if (phase === 'lobby') { cur = lobbyState(); send(cur); drawSlots(); }
      else if (phase === 'paused') { cur.players = players(); send(cur); draw(); }
      else if (phase === 'q') { sendQ(); drawWho(); if (allIn()) soon(); }
      else if (phase === 'tl') tlRoster();
      else if (cur) { cur.players = players(cur.t === 'res' || cur.t === 'end'); send(cur); }
    }
    function onMsg(from, d) { if (tl && (phase === 'tl' || phase === 'paused')) tlMsg(from, d); else onAnswer(from, d); }

    /* ----- žaidimo eiga ----- */
    function lobbyState(note) { return {t: 'lobby', players: players(), src: src, rounds: rounds, note: note || ''}; }
    function toLobby() {
      stopRound();
      forget();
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
      before = HK.store.get('records', []);
      HK.session.clear(); HK.session.use(scr); // sužaista – tęsti nebėra ko (bet „Žaisti dar kartą“ vėl saugosim)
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
      var all = HK.pool(packs).filter(HK.exactYear);
      if (hide) all = all.filter(function (s) { return HK.yt.ids(s).length > 0; });
      all = HK.spreadDeck(all);
      // all – visa kaladė, used – ištrauktų dainų id, said – spėjimai ir known – jau matytos dainos (pagal id), rv – didėja kaskart paspaudus „Atgal“
      tl = {hide: hide, closed: hide, all: all, deck: all.slice(), used: [], lines: {}, tokens: {}, said: {}, known: {}, who: null, turn: 0, phase: 'play', pos: null, chs: [], pk: null, ask: {}, fails: 0, rv: tl ? tl.rv + 1 : 0, um: ''};
      hist = [];
      roster.forEach(function (p) { tlEnsure(p.id); });
      phase = 'tl';
      tlTurn();
    }
    function tlEnsure(id) { // ir vėliau prisijungęs gauna pradinę kortelę bei žetonus
      if (!tl) return;
      if (!score[id]) score[id] = {score: 0, right: 0, wrong: 0};
      if (tl.lines[id]) return;
      var c = tl.deck.pop();
      if (c) tl.used.push(c.id);
      tl.lines[id] = c ? [c] : [];
      tl.tokens[id] = HK.TL.start;
    }

    /* „Atgal“: prieš kiekvieną veiksmą įsimenama būsena (dainos – tik id). Atšaukus grąžinama ir ji, ir klausimo numeris qid,
       o rv padidėja – telefonai supranta, kad ekraną reikia rodyti iš naujo, o vedėjas nebepriima senų paspaudimų. */
    var TLK = ['who', 'turn', 'phase', 'pos', 'chs', 'pk', 'ask', 'ok', 'stolen', 'bonus', 'guessOk', 'gtried', 'gain', 'right', 'start', 'played'];
    function tlSnap() {
      var o = {id: qid, card: tl.card ? tl.card.id : null, used: tl.used.length, tokens: tl.tokens, score: score, lines: {}};
      TLK.forEach(function (k) { o[k] = tl[k]; });
      Object.keys(tl.lines).forEach(function (id) { o.lines[id] = HK.ids(tl.lines[id]); });
      return o;
    }
    function tlLoad(o) {
      var now = tl.lines;
      tl.used = tl.used.slice(0, o.used); tl.lines = {}; tl.tokens = o.tokens; score = o.score;
      Object.keys(o.lines).forEach(function (id) { tl.lines[id] = HK.songsOf(o.lines[id]); });
      Object.keys(now).forEach(function (id) { // prisijungusio vėliau pradinė kortelė lieka ta pati
        if (!tl.lines[id] && now[id].length === 1) { tl.lines[id] = now[id]; tl.tokens[id] = HK.TL.start; tl.used.push(now[id][0].id); }
      });
      tl.deck = tl.all.filter(function (s) { return tl.used.indexOf(s.id) < 0; });
      TLK.forEach(function (k) { tl[k] = o[k]; });
      tl.card = HK.byId[o.card] || null; qid = o.id;
      tl.gainShown = true; tl.auto = false; shownTok = {}; // animacijos nesikartoja, „Toliau“ pats nebeprasideda
      roster.forEach(function (p) { tlEnsure(p.id); });
      tlScores();
    }
    function tlStep(back) {
      if ((tl.phase === 'placed' || tl.phase === 'pick') && hist.length) { hist[hist.length - 1][0] = back; return; } // iššūkių metu grįžtama prieš atvertimą
      hist.push([back, JSON.parse(JSON.stringify(tlSnap()))]);
      if (hist.length > 40) hist.shift();
    }
    function tlCanUndo() { return hist.length > 0 && hist[hist.length - 1][1].turn === tl.turn; } // telefonu – tik savo ėjimo veiksmus, didžiajame ekrane – visus
    function tlUndo() {
      if (!tl || (phase !== 'tl' && phase !== 'end') || !hist.length) return;
      var h = hist.pop(), was = tl.card;
      if (HK.modalClose) HK.modalClose();
      if (tlT) { clearInterval(tlT); tlT = null; }
      if (auto) { clearInterval(auto); auto = null; }
      if (was && tl.phase === 'done') tl.known[was.id] = 1; // daina jau matyta – ją galima pakeisti nemokamai
      if (phase === 'end') { phase = 'tl'; HK.store.set('records', before); }
      if (HK.yt && !(was && was.id === h[1].card)) HK.yt.stop(); // ta pati daina skamba toliau
      tlLoad(h[1]);
      tl.playing = !!(tl.hide && HK.yt.busy());
      tl.rv++; tl.um = h[0];
      var fx = document.getElementById('coinfx'); if (fx) fx.parentNode.removeChild(fx);
      HK.sfx('tap'); tlSend(); draw(); HK.toast(h[0]);
    }
    function tlScores() { roster.forEach(function (p) { if (tl.lines[p.id] && score[p.id]) score[p.id].score = tl.lines[p.id].length; }); }
    function nameOf(id) { var p = roster.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }
    function tlOver() { return !tl.deck.length || roster.some(function (p) { return tl.lines[p.id] && tl.lines[p.id].length >= target; }); }
    function inRoom(id) { return roster.some(function (p) { return p.id === id; }); }
    function tlRing() { // žaidėjai ratu nuo einančiojo (jis – paskutinis); order mena ir išėjusiuosius, todėl eilė nesusimaišo
      var at = order.indexOf(tl.who) + 1;
      return order.slice(at).concat(order.slice(0, at)).filter(inRoom);
    }
    function tlOrder() { return tlRing().filter(function (id) { return id !== tl.who; }); } // tokia tvarka eina iššūkiai
    /* Kito žaidėjo eilė. Telefonas gali būti užrakintas ar atidaryta kita programėlė – eilė vis tiek jo (praleidžia tik mygtukas ekrane) */
    function tlNextPlayer() { return tlRing().filter(function (id) { return tl.lines[id]; })[0] || null; }
    function here(id) { return roster.some(function (p) { return p.id === id && p.online; }); }
    function tlAsk(p) { if (p.id !== tl.who && p.online && !tl.ask[p.id] && tl.lines[p.id] && tl.tokens[p.id] >= HK.TL.challenge) tl.ask[p.id] = 'ask'; }
    function tlRoster() { // kas nors prisijungė, išėjo, užmigo ar atsibudo
      roster.forEach(function (p) { tlEnsure(p.id); });
      tlScores();
      if (tl.phase === 'wait' || (tl.phase !== 'done' && !inRoom(tl.who))) tlTurn();
      else if (tl.pk && !inRoom(tl.pk)) tlDecline(tl.pk);
      else if (tl.phase === 'placed') { roster.forEach(tlAsk); tlNext(); } // grįžęs dar spėja mesti iššūkį
      else { tlSend(); draw(); }
    }
    function tlTurn() {
      stopRound();
      tlScores();
      if (tlOver()) { finish(); return; }
      var who = tlNextPlayer();
      if (!who) { tl.phase = 'wait'; tlSend(); draw(); return; }
      tl.who = who; tl.turn++;
      tlCard();
    }
    function tlCard(auto) { // daina skamba tik paspaudus vinilą; auto – ką tik paleista daina negrojo, todėl kita paleidžiama iš karto
      if (auto === true) hist = hist.filter(function (h) { return h[1].card !== tl.card.id; }); // į negrojusią dainą „Atgal“ nebegrąžina
      tl.card = HK.drawSpread(tl.deck, tl.lines[tl.who]); // metai – kuo toliau nuo jau turimų
      if (!tl.card) { finish(); return; }
      tl.used.push(tl.card.id);
      HK.sawSong(tl.card);
      qid = ++idTop; // numeris niekada nesikartoja – telefonai pagal jį atskiria dainas
      // chs – iššūkiai [{id, pos}] eilės tvarka, pk – kas dabar renkasi vietą, ask – ar kiti mes iššūkį: ask (dar svarsto), yes, no, done
      tl.phase = 'play'; tl.pos = null; tl.chs = []; tl.pk = null; tl.ask = {}; tl.ok = null; tl.stolen = false; tl.bonus = false;
      tl.playing = tl.played = auto === true && tl.hide;
      tl.guessOk = null; tl.gtried = false; tl.gain = null; tl.gainShown = false; tl.auto = false;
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
    function tlGuess() { return (tl.card && tl.said[tl.card.id]) || null; } // „Žinau dainą“ – pavadinimas ir atlikėjas iš eilės žaidėjo telefono
    function tlState() {
      var line = tl.lines[tl.who] || [], done = tl.phase === 'done', g = tlGuess();
      return {t: 'tl', id: qid, rv: tl.rv, um: tl.um, undo: tlCanUndo(), ph: tl.phase, who: tl.who, whoName: nameOf(tl.who), target: target, hide: tl.hide, cost: HK.TL,
        line: line.map(function (c) { return {y: c.y, t: c.t, a: c.a}; }), pos: tl.pos, right: tl.right,
        chs: tl.chs || [], pk: tl.pk || null, ask: tl.ask || {}, free: !!(tl.card && tl.known[tl.card.id]),
        card: tl.card && (done || !tl.hide) ? {t: tl.card.t, a: tl.card.a, y: done ? tl.card.y : null} : null, // užverstos kortelės telefonams nesiunčiam
        ok: tl.ok, stolen: tl.stolen, bonus: tl.bonus, playing: !!tl.playing,
        guessed: !!(g && (g.t || g.a)), guessOk: done ? tl.guessOk : null, // ar spėjimas teisingas – tik atvertus
        guess: done && tl.gtried ? g : null, gain: done ? tl.gain : null,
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
      var T = HK.TL, mine = from === tl.who, k = d.k, line = tl.lines[tl.who], ch = tl.phase === 'placed' || tl.phase === 'pick', a = tl.ask[from];
      var spot = typeof k === 'number' && k === Math.floor(k) && k >= 0 && k <= line.length; // vieta juostoje
      if (d.t === 'tlq') {
        if (!mine || !tl.hide || (tl.phase !== 'play' && !ch)) return;
        var g = {t: String(d.gt || '').slice(0, 60), a: String(d.ga || '').slice(0, 60)}, had = tlGuess(); // pats spėjimas lieka paslaptis iki atvertimo
        tl.said[tl.card.id] = g;
        if (!!(had && (had.t || had.a)) !== !!(g.t || g.a) && phase === 'tl') { tlSend(); draw(); } else HK.session.touch();
        return;
      }
      if (phase !== 'tl') return;
      if (d.t === 'tlv') { if (mine && tl.phase !== 'done') tlSpin(); return; }
      if (d.rv !== tl.rv) return; // paspausta dar prieš „Atgal“ – ta būsena nebegalioja
      if (d.t === 'tlu') { if (mine && tlCanUndo()) tlUndo(); }
      else if (d.t === 'tlp' && mine && tl.phase === 'play') { // padėta – dar galima perkelti, kol nepaspausta „Atversti“
        if (!spot || k === tl.pos) return;
        tlStep(tl.pos == null ? 'Kortelė vėl nepadėta' : 'Kortelė grįžo į ankstesnę vietą');
        tl.pos = k; HK.sfx('tap'); tlSend(); draw();
      } else if (d.t === 'tla' && mine && tl.phase === 'play' && tl.pos != null) {
        tlConfirm();
      } else if (d.t === 'tls' && mine && (tl.phase === 'play' || (tl.phase === 'placed' && !tlChallenged()))) {
        var free = !!tl.known[tl.card.id];
        if (!free && tl.tokens[from] < T.skip) return;
        tlStep(free ? 'Grįžo ankstesnė daina' : 'Grįžo praleista daina ir žetonai');
        if (tlT) { clearInterval(tlT); tlT = null; }
        if (!free) tl.tokens[from] -= T.skip;
        HK.sfx('tap'); if (tl.hide) HK.yt.stop(); tlCard();
      } else if (d.t === 'tlx' && ch && a === 'ask' && tl.tokens[from] >= T.challenge) {
        tl.ask[from] = 'yes'; HK.sfx('tick'); tlNext();
      } else if (d.t === 'tln' && ch && (a === 'ask' || a === 'yes')) { // „Ne“ arba persigalvojo rinkdamasis
        tlDecline(from);
      } else if (d.t === 'tlc' && tl.phase === 'pick' && from === tl.pk) {
        if (!spot || k === tl.pos || tl.chs.some(function (c) { return c.pos === k; })) return;
        tl.chs.push({id: from, pos: k}); tl.tokens[from] -= T.challenge; tl.ask[from] = 'done'; tl.pk = null;
        HK.sfx('tap'); tlNext();
      }
    }
    function tlChallenged() { return tl.chs.length > 0 || Object.keys(tl.ask).some(function (id) { return tl.ask[id] === 'yes'; }); }
    function tlConfirm() { // kortelė padėta galutinai: kiti, turintys žetoną, gali mesti iššūkį
      tlStep('Kortelė vėl neatversta');
      tl.phase = 'placed'; tl.ask = {};
      roster.forEach(tlAsk); // kurio telefonas užmigęs, to nelaukiam
      tlNext();
    }
    /* Paklausiami visi kartu, bet vietas renkasi ratu: pirmas – kitas žaidėjas po einančiojo, tada dar kitas… Jei pirmesnis dar svarsto,
       vėlesnis palaukia. Kai norinčių (ar laisvų vietų) nebėra – kortelė atverčiama. */
    function tlNext() {
      if ((tl.phase !== 'placed' && tl.phase !== 'pick') || phase !== 'tl') return;
      if (!tl.pk) {
        var wants = function (id) { return tl.ask[id] === 'ask' || tl.ask[id] === 'yes'; };
        var id = tl.chs.length < tl.lines[tl.who].length ? tlOrder().filter(wants)[0] : null;
        if (!id) { tlReveal(); return; }
        if (tl.ask[id] === 'yes') { tl.pk = id; tl.phase = 'pick'; tlWindow(TLPICK, function () { tlDecline(id); }); }
        else if (tl.phase === 'pick' || !tlT) { tl.phase = 'placed'; tlWindow(TLW, tlNoWait); }
      }
      tlSend(); draw();
    }
    function tlDecline(id) { tl.ask[id] = 'no'; if (tl.pk === id) tl.pk = null; tlNext(); }
    function tlNoWait() { Object.keys(tl.ask).forEach(function (id) { if (tl.ask[id] === 'ask') tl.ask[id] = 'no'; }); tlNext(); } // kas nespėjo apsispręsti – be iššūkio
    function tlReveal() {
      if (!tl || (tl.phase !== 'placed' && tl.phase !== 'pick')) return;
      if (tlT) { clearInterval(tlT); tlT = null; }
      var line = tl.lines[tl.who], y = tl.card.y;
      tl.right = 0;
      for (var k = 0; k <= line.length; k++) if (HK.tlFits(line, k, y)) { tl.right = k; break; }
      tl.ok = HK.tlFits(line, tl.pos, y);
      var g = tlGuess(); // atpažinta daina (pavadinimas ir atlikėjas) – žetonas, nesvarbu, ar vieta teisinga
      tl.gtried = !!(tl.hide && g && (g.t.trim() || g.a.trim()));
      if (tl.gtried) {
        tl.guessOk = HK.guessMatch(tl.card, g.t, g.a).ok;
        if (tl.guessOk && tl.tokens[tl.who] < HK.TL.max) { tl.tokens[tl.who]++; tl.bonus = true; }
      }
      tl.gain = null; tl.pk = null;
      tl.chs.forEach(function (c) { c.fit = HK.tlFits(line, c.pos, y); });
      if (tl.ok) { line.splice(tl.pos, 0, tl.card); (score[tl.who] || {}).right++; tl.gain = tl.who; HK.sfx('ok'); }
      else {
        (score[tl.who] || {}).wrong++; HK.sfx('bad');
        var w = tl.chs.filter(function (c) { return c.fit; })[0]; // pirmas (eilės tvarka) pataikęs
        if (w) { tl.stolen = true; HK.tlInsert(tl.lines[w.id], tl.card); if (score[w.id]) score[w.id].right++; tl.gain = w.id; }
      }
      tl.phase = 'done'; tl.auto = true; tlScores(); tlSend(); draw(); tlAuto();
    }
    function tlGo() { tlStep('Grįžta į ankstesnį ėjimą'); tlTurn(); } // „Toliau“
    function tlAuto() {
      var end = Date.now() + AUTO * 1000;
      if (auto) clearInterval(auto);
      auto = setInterval(function () {
        var left = Math.ceil((end - Date.now()) / 1000), b = root && HK.$('#ph-next', root);
        if (b) b.textContent = (tlOver() ? 'Rezultatai' : 'Toliau') + ' (' + Math.max(0, left) + ')';
        if (left <= 0) { clearInterval(auto); auto = null; tlGo(); }
      }, 250);
    }
    function plHtml(id) { var p = players().filter(function (x) { return x.id === id; })[0]; return p ? '<span class="who">' + HK.av(p) + '<b>' + esc(p.name) + '</b></span>' : ''; }
    function tvTokFx(id, n) { var prev = shownTok[id], fx = null; if (prev != null && n !== prev) fx = n > prev ? {gain: n - prev} : {lost: prev - n}; shownTok[id] = n; if (fx && fx.gain) HK.coinFx(); return fx; }
    function tlQueue() { // iššūkių eilė: kas pirmesnis, kas dar svarsto (…), kas atsisakė (✕)
      var ids = tl.phase === 'placed' || tl.phase === 'pick' ? tlOrder().filter(function (id) { return tl.ask[id]; }) : [];
      if (ids.length < 2) return ''; // vienas varžovas – eilės nėra
      return '<p class="tl-queue">' + ids.map(function (id) {
        var a = tl.ask[id];
        return '<span class="' + a + (tl.pk === id ? ' now' : '') + '">' + plHtml(id) + '<i>' + (a === 'no' ? '✕' : a === 'ask' ? '…' : '✓') + '</i></span>';
      }).join('<em>→</em>') + '</p>';
    }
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
      var msg, g = tlGuess(), miss = tl.chs.filter(function (c) { return tl.ok || !c.fit; }); // miss – kam iššūkis nepavyko
      var names = function (l) { return l.map(function (c) { return plHtml(c.id); }).join(' '); };
      if (tl.phase === 'play') msg = 'Eilė: ' + plHtml(tl.who) + ' – ' + (!here(tl.who) ? 'telefonas užmigęs, laukiam' : tl.hide && !tl.played ? 'paleisk dainą telefone' : tl.pos != null ? 'padėjo; gali perkelti arba atversti' : 'padėk kortelę telefone') +
        (g && (g.t || g.a) ? ' · ✎ spėjimas įrašytas' : '');
      else if (tl.phase === 'placed') msg = (tl.chs.length ? names(tl.chs) + ' meta iššūkį. Kas dar?' : plHtml(tl.who) + ' padėjo. Kas nesutinka – „Iššūkis“ telefone!') + ' <b id="tl-left">' + TLW + '</b>';
      else if (tl.phase === 'pick') msg = plHtml(tl.pk) + ' meta iššūkį – renkasi vietą telefone <b id="tl-left">' + TLPICK + '</b>';
      else msg = tl.ok ? '<b class="ok">Teisingai!</b> ' + plHtml(tl.who) + ' – ' + tl.card.y + ' m.' + (miss.length ? '<small>✗ ' + names(miss) + ' iššūkis nepavyko</small>' : '') :
        tl.stolen ? '<b class="ok">Iššūkis pavyko!</b> Kortelė atitenka: ' + plHtml(tl.gain) + (miss.length ? '<small>✗ ' + names(miss) + ' – ne ta vieta</small>' : '') :
        '<b class="bad">Ne čia</b> – ' + tl.card.y + ' m.' + (miss.length ? '<small>✗ ' + names(miss) + ' irgi nepataikė</small>' : '');
      var items = [], at = {}; // vieta juostoje → iššūkis joje (atvertus: įdėjus kortelę, vietos po ja pasislenka)
      tl.chs.forEach(function (c) { at[done && tl.ok && c.pos > tl.pos ? c.pos + 1 : c.pos] = c; });
      for (var k = 0; k <= line.length; k++) {
        if (!done && tl.pos === k) items.push('<div class="tl-card tl-ghost"><b class="tm-q">?</b><span>' + plHtml(tl.who) + '</span></div>');
        if (!done && at[k]) items.push('<div class="tl-card tl-ghost chg"><b class="tm-q">?</b><span>' + plHtml(at[k].id) + ' <small>iššūkis</small></span></div>');
        if (done) {
          if (!tl.ok && tl.pos === k) items.push('<div class="slot-mark bad">✗ ' + esc(who) + ' spėjo čia</div>');
          if (at[k]) { var hit = !tl.ok && at[k].fit; items.push('<div class="slot-mark ch ' + (hit ? 'ok' : 'bad') + '">' + (hit ? '✓ ' : '✗ ') + esc(nameOf(at[k].id)) + ' (iššūkis)</div>'); }
          if (!tl.ok && tl.right === k) items.push('<div class="slot-mark ok right">✓ Čia: ' + tl.card.y + '&nbsp;m.</div>');
        }
        if (k < line.length) {
          var c = line[k];
          items.push('<div class="tl-card' + (done && c === tl.card ? ' new flip' : '') + '"><b class="yr">' + c.y + '</b><h4>' + esc(c.t) + '</h4><p>' + esc(c.a) + '</p></div>');
        }
      }
      // pirmame žaidėjo ėjime – kryptis: kur senesnės, kur naujesnės
      var dir = !done && line.length === 1 ? '<p class="tl-dir"><span class="v">▲ senesnės · naujesnės ▼</span><span class="h">◀ senesnės · naujesnės ▶</span></p>' : '';
      var gres = done && tl.gtried ? '<div class="tl-gres ' + (tl.guessOk ? 'ok' : 'bad') + '"><span>' + esc(who) + ': ' + (tl.guessOk ? '✓' : '✗') + ' „' + esc(g.t || '–') + '“ – ' + esc(g.a || '–') + '</span>' +
        '<b>' + (tl.guessOk ? (tl.bonus ? '+1 žetonas' : 'atspėta') : 'neatspėta') + '</b><button class="btn ghost sm" data-act="tlgfix">' + (tl.guessOk ? 'Neįskaityti' : 'Įskaityti') + '</button></div>' : '';
      var btns = '<button class="btn ghost" data-act="quit">Baigti</button>';
      if (tl.phase === 'play' || tl.phase === 'pick') btns += '<button class="btn ghost" data-act="tlpass">' + (tl.phase === 'pick' ? 'Be iššūkio' : 'Praleisti ėjimą') + '</button>';
      if (tl.phase === 'play' && tl.pos != null) btns += '<button class="btn" data-act="tlconf">Atversti</button>';
      if (tl.phase === 'placed') btns += '<button class="btn" data-act="tlreveal">Nebelaukti</button>';
      if (done) btns += '<button class="btn pri big" data-act="next" id="ph-next" autofocus>' + (tlOver() ? 'Rezultatai' : 'Toliau') + (tl.auto ? ' (' + AUTO + ')' : '') + '</button>';
      return '<div class="g-top"><div><p class="kicker">' + esc(summary()) + '</p></div></div>' + board +
        '<div class="tl-wrap ph-tl"><div class="tl-top">' + card + '</div><p class="tl-msg">' + msg + '</p>' + tlQueue() + dir +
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
      } else if (phase === 'taken') {
        h = '<div class="ph-wait"><h2>Kambarys atidarytas kitame lange</h2><p>Žaiskite ten, o šį langą gali uždaryti.</p>' +
          '<div class="row"><button class="btn" data-act="home" autofocus>Į pradžią</button></div></div>';
      } else if (phase === 'lobby') h = lobbyHtml();
      else if (phase === 'get' || phase === 'q') h = askHtml();
      else if (phase === 'res') h = resHtml();
      else if (phase === 'tl') h = tlHtml();
      else if (phase === 'paused') h = pausedHtml();
      else h = endHtml();
      root.innerHTML = h + '<p class="ph-net" id="ph-net" role="status" hidden>Ryšys su serveriu nutrūko – jungiamasi iš naujo…</p>';
      paintNet();
      if (phase === 'lobby') { paintQr(); HK.dragSort(HK.$('#ph-slots', root), 'li[data-id]', '.grip', moveRoster); } // ėjimų eilė – tempiant
      if (phase === 'q') tickQ();
      if (!HK.isTouch) {
        var f = HK.$('[autofocus]', root);
        if (f) HK.focus(f, {preventScroll: true});
      }
      HK.undoBtn(); HK.session.touch();
    }
    function pausedHtml() {
      return '<div class="ph-wait ph-paused"><p class="kicker">' + esc(summary()) + '</p><h1>Žaidimas išsaugotas</h1><div class="board">' + players().map(function (p) {
        return '<div class="board-p' + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<span>' + esc(p.name) + '</span><b>' + p.score + '</b></div>';
      }).join('') + '</div><button class="btn pri big" data-act="resume" autofocus>Tęsti žaidimą</button><button class="btn ghost" data-act="quit">Baigti</button></div>';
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
            '<span>' + (p.online ? 'prisijungė' : 'trumpam išėjo') + '</span>' +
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
        N.room(room, 'leave', {id: 'host', key: key, kick: id}).then(null, function (e) { HK.toast(cap(e.error)); });
      });
    }
    function quit() {
      if (phase === 'lost' || phase === 'connecting' || phase === 'taken' || (phase === 'lobby' && !roster.length)) { HK.go('home'); return; }
      HK.modal('<h3>Baigti kovą?</h3><p>Kambarys bus uždarytas, o telefonai atsijungs.</p>' +
        '<div class="row"><button class="btn" data-close autofocus>Tęsti</button><button class="btn pri" id="quit-yes">Baigti</button></div>');
      HK.$('#quit-yes').addEventListener('click', function () { HK.modalClose(); HK.go('home'); });
    }

    var scr = {
      title: 'Kova telefonais',
      render: function () { return '<section class="game ph-host" id="ph"></section>'; },
      mount: function (v) {
        root = HK.$('#ph', v);
        // pažiūrėti dainos vaizdo klipą – tada kitas klausimas pats nebeprasideda
        root.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-yt]')) stopAuto(); });
        if (started) { draw(); return; } // perpiešta iš naujo – žaidimas tęsiasi
        started = true;
        N.awake(true);
        connect();
      },
      unmount: function () {
        alive = false;
        stopRound();
        N.awake(false);
        if (link) { link.close(); link = null; }
        if (!keep) closeRoom();
      },
      acts: {
        start: function () { if (phase === 'lobby') startGame(); },
        again: function () { if (phase === 'end') startGame(); },
        resume: goOn,
        next: function () { if (phase === 'res') { stopAuto(); next(); } else if (phase === 'tl' && tl.phase === 'done') tlGo(); },
        tlreveal: function () { if (phase === 'tl' && tl.phase === 'placed') tlNoWait(); },
        tlpass: function () {
          if (phase !== 'tl') return;
          if (tl.phase === 'pick') tlDecline(tl.pk); else if (tl.phase === 'play') { tlStep('Grįžta į praleistą ėjimą'); tlTurn(); }
        },
        tlspin: function () { if (phase === 'tl') tlSpin(); },
        tlconf: function () { if (phase === 'tl' && tl.phase === 'play' && tl.pos != null) tlConfirm(); },
        tlgfix: function () { // rankinis spėjimo pataisymas: „Įskaityti“ / „Neįskaityti“
          if (phase !== 'tl' || tl.phase !== 'done' || !tl.gtried) return;
          tlStep('Pataisymas atšauktas');
          if (tl.guessOk) { tl.guessOk = false; if (tl.bonus) { tl.tokens[tl.who]--; tl.bonus = false; } }
          else { tl.guessOk = true; if (tl.tokens[tl.who] < HK.TL.max) { tl.tokens[tl.who]++; tl.bonus = true; } }
          HK.sfx('tap'); tlSend(); draw();
        },
        skip: function () { if (phase === 'get') swap('Daina praleista.'); },
        quit: quit,
        kick: function (el) { kick(el.getAttribute('data-id')); },
        settings: function () { keep = true; send(lobbyState('Keičiami žaidimo nustatymai…')); HK.go('setup', 'phones'); },
        retry: function () { if (!old) saved = ss.get('host'); connect(); },
        home: function () { HK.go('home'); }
      },
      undo: {n: function () { return src === 'timeline' && (phase === 'tl' || (phase === 'end' && hist.length)) ? hist.length : -1; }, go: tlUndo},
      pack: pack,
      info: function () { return {t: src === 'timeline' ? 'Laiko juosta' : src === 'songs' ? 'Dainos iš klausos' : 'Viktorina', p: players()}; },
      back: quit
    };
    return scr;
  };

})(window.HK);
