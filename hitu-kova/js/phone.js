/* Hitų kova – „Kova telefonais“, telefono pusė: pultelis (didysis ekranas – party.js, ryšys – net.js).
 *
 * Telefonas rodo tai, ką atsiuntė didysis ekranas (būsena st), ir siunčia tik paspaudimus. Paspaudus mygtukas iškart pasikeičia,
 * o kai didysis ekranas patvirtina gavęs (st.last), rodoma tikra būsena – todėl joks mygtukas negali likti „užstrigęs“.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, N = HK.net, cap = N.cap, codeOf = N.codeOf, buzz = N.buzz, wake = N.awake;
  var LETTERS = ['A', 'B', 'C', 'D'];
  var EQ = '<div class="eqz on" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
  function chip(p) { return '<span class="chip" style="--pc:' + esc(p.color) + '"><i></i>' + esc(p.name) + '</span>'; }
  function cleanUrl() { // „?k=ABCD“ adrese nebereikalingas
    if (!/[?&]k=/.test(location.search) || !window.history || !history.replaceState) return;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* */ }
  }

  HK.partyJoin = function (code0, autoJoin) {
    var pj = N.seat(), code = codeOf(code0) || (pj ? pj.room : '');
    if (pj && pj.room !== code) { // nuskenuotas kito kambario kodas – iš senojo išeinam
      N.room(pj.room, 'leave', {id: pj.id, key: pj.key}).then(null, N.quiet);
      HK.store.set('pj', null);
      pj = null;
    }
    var nameV = HK.store.get('pname', '') || '';
    var me = null, link = null, st = null, view = pj ? 'joining' : 'form', err = '', shown = '';
    var guessOpen = {}, guessDraft = {}, gState = {}, gTimer = null, guessFocus = null, myTok = null; // „Žinau dainą“: atidaryta, tekstas, siuntimas, fokusas
    var lag = 0; // prieš kiek sekundžių išsiųsta ši būsena (grįžus iš kitos programėlės) – tiek mažiau liko ir laiko
    var hostOn = true, netOk = true, retryT = null, cd = null, deadline = 0;
    var pend = [], pendT = null; // išsiųsti paspaudimai, kurių didysis ekranas dar nepatvirtino
    var mine = {}, heard = {}, root = null, alive = true, sentTl = {}, tlSeen = '', rv = null; // rv – kiek kartų vedėjas atšaukė veiksmą
    var pg = HK.store.get('pg', null); // perkrovus telefoną savo rašytas spėjimas nedingsta
    if (pg && pg.g) { guessDraft[pg.id] = pg.g; guessOpen[pg.id] = true; }

    function join(name, creds) {
      view = 'joining'; err = ''; draw();
      N.room(code, 'join', seat(name, creds)).then(function (r) {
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
        if (creds && autoJoin && (e.status === 404 || e.status === 410)) { HK.go('home'); HK.toast('Ankstesnis kambarys jau uždarytas'); return; }
        err = e.status === 404 || e.status === 410 ? 'Kambario ' + code + ' nėra. Patikrink kodą didžiajame ekrane.' :
          e.status === 409 ? 'Kambarys pilnas – jame jau ' + HK.party.max + ' žaidėjai.' :
          e.status === 0 ? 'Nėra ryšio su serveriu. Patikrink internetą ir bandyk dar kartą.' : cap(e.error);
        view = 'form'; draw();
      });
    }
    function seat(name, creds) { // animals – kokio gyvūno norėčiau: pirma tas pats kaip praeitą kartą; serveris duoda pirmą laisvą
      var b = {name: name, animals: [HK.store.get('panimal', '') || ''].concat(HK.shuffle(HK.ANIMALS).map(function (a) { return a.k; }))};
      if (creds) { b.id = creds.id; b.key = creds.key; }
      return b;
    }
    function open() {
      if (link) link.close();
      pend = []; sentTl = {};
      link = N.link({room: me.room, id: me.id, key: me.key, got: onNews, net: function (ok) { netOk = ok; paintNet(); }, fail: function (e) {
        link = null;
        if (!alive || view !== 'live') return;
        if (e.status === 410) ended('closed'); else if (e.d.kicked) ended('kicked'); else back(Date.now());
      }});
    }
    /* Serveris kambario (ar mūsų vietos) nebežino – greičiausiai jis buvo perkrautas. Kambarį per kelias sekundes atkuria didysis ekranas,
       todėl iki minutės bandom atsiimti savo vietą */
    function back(since) {
      if (!alive || view !== 'live') return;
      netOk = false; paintNet();
      N.room(me.room, 'join', seat(me.name, me)).then(function (r) {
        if (!alive || view !== 'live') return;
        me.id = r.id; me.key = r.key; me.t = Date.now();
        HK.store.set('pj', me);
        netOk = true; open(); paintNet();
      }, function (e) {
        if (!alive || view !== 'live') return;
        if (e.status === 410 || (e.status >= 400 && e.status < 500 && Date.now() - since > 60000)) ended('closed');
        else retryT = setTimeout(function () { back(since); }, 1500);
      });
    }
    /* Paspaudimas. mark – kuris mygtukas pažymėtas kaip paspaustas: žymė nuimama, kai didysis ekranas patvirtina gavęs (tada matoma
       tikra būsena) arba kai jis tyli per ilgai – kad mygtukas neliktų užrakintas. */
    function act(data, mark, done) {
      var p = {n: 0, at: Date.now(), mark: mark};
      if (!link) return;
      pend.push(p);
      if (!pendT) pendT = setInterval(settle, 500);
      link.press(data, function (e, n) {
        p.n = n || 0;
        if (e) { unmark(p); draw(); }
        if (done) done(e);
      });
    }
    function unmark(p) { pend = pend.filter(function (x) { return x !== p; }); if (p.mark) delete sentTl[p.mark]; }
    function settle() { // grąžina, ar nuimta bent viena žymė (tada ekraną reikia perpiešti)
      var last = (st && st.last) || 0, now = Date.now(), got = false, late = false;
      pend.slice().forEach(function (p) {
        if (p.n && p.n <= last) { got = got || !!p.mark; unmark(p); }
        else if (p.mark && now - p.at > 7000) { delete sentTl[p.mark]; p.mark = null; late = true; }
      });
      if (!pend.length && pendT) { clearInterval(pendT); pendT = null; }
      paintNet();
      if (late) draw();
      return got;
    }
    function paintNet() {
      var el = root && HK.$('#pj-net', root), old = pend[0] ? Date.now() - pend[0].at : 0;
      if (!el) return;
      var msg = view !== 'live' ? '' : !netOk ? 'Silpnas ryšys – jungiamasi…' : !hostOn ? 'Didysis ekranas atsijungė – palauk' :
        old > 7000 ? 'Didysis ekranas neatsako…' : old > 1500 ? 'Siunčiama…' : '';
      if (el.getAttribute('data-m') === msg) return;
      el.setAttribute('data-m', msg);
      el.innerHTML = '<span>' + esc(msg) + '</span>' + (msg && netOk && !hostOn ? '<button class="btn sm" data-act="leave">Išeiti</button>' : '');
      el.hidden = !msg;
    }
    function onNews(n) {
      if (me && Date.now() - me.t > 60000) { me.t = Date.now(); HK.store.set('pj', me); } // kol žaidžiama, vieta nepasensta
      if (n.host != null) hostOn = n.host;
      if (n.state) { st = n.state; lag = n.age; onState(settle()); }
      paintNet();
    }
    function onState(undone) { // undone – patvirtintas paspaudimas: mygtukų žymes reikia perpiešti
      if (st.t === 'q') {
        deadline = Date.now() + ((typeof st.left === 'number' ? st.left : st.dur) - lag) * 1000;
        var did = (st.done || []).indexOf(me.id) >= 0;
        if (did && mine[st.id] == null) mine[st.id] = -1; // atsakyta prieš perkraunant – kuris, nebežinom
        // tas pats klausimas (kažkas atsakė): nepiešiam iš naujo, kad nepradingtų paspaudimas
        if (shown === 'q' + st.id && !(did && HK.$('.pj-o:not([disabled])', root))) { paintMe(); return; }
        if (!heard['q' + st.id]) { heard['q' + st.id] = 1; buzz(30); }
      }
      if (st.t === 'tl') {
        deadline = st.left != null ? Date.now() + (st.left - lag) * 1000 : 0;
        if (st.rv !== rv) { // kažkas paspaudė „Atgal“ – parodom, kas pasikeitė; grąžintos monetos nekrinta
          if (rv != null && st.um) HK.toast('↶ ' + st.um);
          rv = st.rv; myTok = null;
        }
        if (st.ph === 'play' && st.who === me.id && !heard['tl' + st.id]) { heard['tl' + st.id] = 1; buzz([40, 60, 40]); }
        var call = st.ph === 'pick' && st.pk === me.id ? 'tc' : st.ph === 'placed' && (st.ask || {})[me.id] === 'ask' ? 'ta' : ''; // laukiama šio žaidėjo iššūkio
        if (call && !heard[call + tlId()]) { heard[call + tlId()] = 1; buzz(call === 'tc' ? [40, 60, 40] : 30); }
        var seen = tlKey(st);
        if (shown === 'tl' + st.id && seen === tlSeen && !undone) { HK.spinSet(root, !!st.playing); return; } // pasikeitė tik grojimas – nepiešiam iš naujo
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
      if (link) { link.close(); link = null; }
      HK.store.set('pj', null);
      pj = null;
      cleanUrl();
      wake(false);
      view = kind;
      draw();
    }
    function leave() {
      if (me) N.room(me.room, 'leave', {id: me.id, key: me.key}).then(null, N.quiet);
      view = 'left';
      if (link) { link.close(); link = null; }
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
      act({t: 'a', id: qid, i: i}, null, function (e) {
        if (!alive || !e) return;
        if (st && st.t === 'q' && st.id === qid && (st.done || []).indexOf(me.id) < 0) {
          delete mine[qid]; draw();
          HK.toast('Atsakymo išsiųsti nepavyko – spausk dar kartą');
        }
      });
    }

    function tlId() { return st.id + '.' + st.rv; } // po „Atgal“ tą patį mygtuką vėl galima spausti
    // pasikeitus tik grojimui, „spėjimas įrašytas“ žymai ar paspaudimų numeriui, telefonas neperpiešiamas (kad neužsidarytų klaviatūra)
    function tlKey(s) { var o = {}, k; for (k in s) if (k !== 'playing' && k !== 'guessed' && k !== 'last' && Object.prototype.hasOwnProperty.call(s, k)) o[k] = s[k]; return JSON.stringify(o); }
    /* spėjimas siunčiamas po 0,6 s nuo paskutinio rašymo; didysis ekranas laiko naujausią iki atvertimo */
    function guessChanged() {
      var sid = st && st.id;
      if (!sid) return;
      gState[sid] = 'siunčiama…'; paintG();
      HK.store.set('pg', {id: sid, g: guessDraft[sid]});
      clearTimeout(gTimer);
      gTimer = setTimeout(function () { sendGuess(sid); }, 600);
    }
    function sendGuess(sid) {
      if (!st || st.id !== sid || st.t !== 'tl' || view !== 'live') return;
      var g = guessDraft[sid] || {t: '', a: ''};
      act({t: 'tlq', id: sid, gt: g.t, ga: g.a}, null, function (e) {
        if (!alive) return;
        gState[sid] = e ? 'neišsiųsta – pataisyk dar kartą' : g.t.trim() && g.a.trim() ? '✓ išsaugota' : '✓ išsaugota – dar trūksta ' + (g.t.trim() ? 'atlikėjo' : 'pavadinimo');
        paintG();
      });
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
      act({t: 'tlv', id: st.id}, null, function (e) {
        if (!alive || !e) return;
        HK.spinSet(root, was);
        HK.toast('Išsiųsti nepavyko – spausk dar kartą');
      });
    }
    function tlSay(kind, k, again) { // Laiko juosta: padėjimas, atvertimas, praleidimas, iššūkis, „Atgal“ (again – galima kartoti)
      if (view !== 'live' || !st || st.t !== 'tl') return;
      var key = tlId() + kind;
      if (!again) { if (sentTl[key]) return; sentTl[key] = 1; }
      HK.sfx('tap'); buzz(25);
      var data = {t: kind, id: st.id, rv: st.rv};
      if (k != null) data.k = k;
      if (!again) draw(); // iš karto matyti, kad paspausta
      act(data, again ? null : key, function (e) { if (alive && e) HK.toast('Išsiųsti nepavyko – spausk dar kartą'); });
    }

    /* ----- piešimas ----- */
    function self() {
      var l = st && st.players ? st.players.filter(function (p) { return p.id === me.id; }) : [];
      return l[0] || null;
    }
    function meHtml() {
      var p = self();
      return '<div class="pj-me" id="pj-me" style="--pc:' + (p ? esc(p.color) : 'var(--line)') + '">' + (p ? HK.av(p) : '') + '<b>' + esc(me.name) + '</b>' +
        '<span><i>Kambarys </i>' + esc(me.room) + '</span><strong>' + (p ? p.score : 0) + ' <small>' + (st && (st.t === 'tl' || st.unit === 'kort.') ? 'kort.' : 'tšk.') + '</small></strong></div>';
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
    function seeGhost() { // ilgoje juostoje iš karto matyti, kur padėta kortelė
      var g = HK.$('.tl.mini .tl-ghost', root), bar = HK.$('.tl-bar', root), key = 'see' + (st && st.ph) + tlId();
      if (!g || heard[key]) return;
      heard[key] = 1;
      var r = g.getBoundingClientRect(), end = bar ? bar.getBoundingClientRect().top : window.innerHeight;
      if (r.top < 70 || r.bottom > end) g.scrollIntoView({block: 'center'});
    }
    function tickTl() {
      var el = root && HK.$('#pj-left', root);
      if (el) el.textContent = String(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }
    function tlLine(act, mini) { // telefone juosta stati: kortelės su metais, padėtos „?“ (žaidėjo ir iššūkių) ir „Čia“ laisvose vietose
      var h = '', line = st.line, first = act && line.length === 1, at = {};
      if (st.pos != null) at[st.pos] = st.who;
      (st.chs || []).forEach(function (c) { at[c.pos] = c.id; });
      for (var k = 0; k <= line.length; k++) {
        var ch = at[k] && at[k] !== st.who;
        if (at[k]) h += '<div class="tl-card tl-ghost' + (ch ? ' chg' : '') + '"><b class="tm-q">?</b><span>' + whoP(at[k]) + (ch ? ' <small>iššūkis</small>' : '') + '</span></div>';
        else if (act) h += first ? dirSlot(k, line[0].y) : '<button class="slot" data-act="tlk" data-i="' + k + '">Čia</button>';
        if (k < line.length) h += '<div class="tl-card"><b class="yr">' + line[k].y + '</b><h4>' + esc(line[k].t) + '</h4><p>' + esc(line[k].a) + '</p></div>';
      }
      return '<div class="tl' + (mini ? ' mini' : '') + '">' + h + '</div>';
    }
    function whoP(id) { var p = (st.players || []).filter(function (x) { return x.id === id; })[0]; return p ? '<span class="who">' + HK.av(p) + esc(p.name) + '</span>' : esc(st.whoName || ''); }
    function tlHtml() {
      var T = st.cost || {skip: 2, challenge: 1, max: 3}, tok = (st.tokens || {})[me.id] || 0, mineTurn = st.who === me.id;
      var sent = function (kind) { return !!sentTl[tlId() + kind]; };
      var tokOn = st.hide || tok > 0; // be muzikos žetonų užsidirbti negalima – tada jų nerodom
      var head = '<div class="pj-top"><span class="kicker">Laiko juosta · iki ' + st.target + ' kort.</span>' + HK.tlStatHtml(tokOn ? tok : null, null, 'tlhelp', tokOn ? phoneTokFx(tok) : null) + '</div>';
      var skipBtn = st.free ? '<button class="btn ghost sm" data-act="tls">Kita daina</button>' : // atvertimas atšauktas – daina jau matyta, keičiama nemokamai
        tokOn ? '<button class="btn ghost sm" data-act="tls"' + (tok >= T.skip ? '' : ' disabled') + '>Praleisti ' + HK.tokensHtml(T.skip, 'cost') + '</button>' : '';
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
          tlLine(true) +
          '<div class="tl-bar">' + (placed ? '<button class="btn pri big" data-act="tla">Atversti</button>' : '') + skipBtn + '</div>';
      }
      var chs = st.chs || [], ask = st.ask || {}, LOOK = 'Žiūrėk į didįjį ekraną.', LEFT = '<span class="pj-left"><b id="pj-left"></b> s</span>'; // liko laiko – apatinėje juostoje, ji visada matoma
      if (st.ph === 'placed' || st.ph === 'pick') { // kiti paeiliui meta iššūkį
        var pk = st.ph === 'pick' ? st.pk : null, a = ask[me.id];
        if (mineTurn) {
          var hot = pk || chs.length || Object.keys(ask).some(function (id) { return ask[id] === 'yes'; });
          return head + (pk ? waitHtml(whoP(pk) + ' meta iššūkį!', LOOK) : waitHtml('Padėta!', 'Kiti dar gali mesti iššūkį…')) + guess + (!hot && skipBtn ? '<div class="row">' + skipBtn + '</div>' : '');
        }
        if (pk === me.id && !sent('tln')) return head + (sent('tlc') ? waitHtml('Pasirinkta!', LOOK) :
          '<h2 class="pj-turn">Iššūkis! Kur ji iš tikrųjų?</h2>' + tlLine(true, true) +
          '<div class="tl-bar">' + LEFT + '<button class="btn ghost" data-act="tln">Be iššūkio</button></div>');
        if (a === 'ask' && !sent('tlx') && !sent('tln')) return head + '<h2 class="pj-turn">' + whoP(st.who) + ' padėjo kortelę</h2>' +
          (pk ? '<p class="pj-now">Dabar renkasi ' + whoP(pk) + '</p>' : '') + tlLine(false, true) +
          '<div class="tl-bar pj-ch"><p class="tl-msg">Manai, kad ne ten?' + (pk ? '' : LEFT) + '</p><button class="btn pri big" data-act="tlx">Iššūkis! ' + HK.tokensHtml(T.challenge, 'cost') + '</button>' +
          '<button class="btn" data-act="tln">Be iššūkio</button></div>';
        if (a === 'done') return head + waitHtml('Pasirinkta!', LOOK);
        if ((a === 'yes' || sent('tlx')) && !sent('tln')) return head + waitHtml('Tavo iššūkis – eilėje', pk ? 'Dabar renkasi ' + whoP(pk) + ', paskui – tu.' : 'Pirmesni dar svarsto – tuoj rinksiesi.');
        return head + (pk ? waitHtml(whoP(pk) + ' meta iššūkį!', LOOK) : waitHtml(whoP(st.who) + ' padėjo kortelę', 'Tuoj bus atversta…'));
      }
      var c = st.card || {}, my = chs.filter(function (x) { return x.id === me.id; })[0], won = !!my && st.gain === me.id, good;
      var title = mineTurn ? (st.ok ? 'Teisingai!' : 'Ne čia') :
        my ? (won ? 'Kortelė tavo!' : my.fit && !st.ok ? 'Pataikei, bet pirmesnis – kitas' : 'Iššūkis nepavyko') : whoP(st.who) + (st.ok ? ' atspėjo vietą' : ' suklydo');
      good = mineTurn ? st.ok : my ? won : null;
      var gain = st.gain && st.gain === me.id ? ' gain' : '';
      return head + '<div class="pj-res ' + (good === true ? 'ok' : good === false ? 'bad' : '') + gain + '"><h2>' + title + '</h2>' +
        '<p><b class="pj-yr">' + c.y + '</b><br>„' + esc(c.t) + '“<br>' + esc(c.a) + '</p>' +
        (st.stolen && !won ? '<p>Kortelė atitenka: ' + whoP(st.gain) + '</p>' : '') +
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
      if (view === 'live' && st && st.t === 'tl') seeGhost();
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
      HK.undoBtn();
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
        document.body.classList.add('toast-top'); // mygtukai apačioje – pranešimas jų neuždengia
        if (pj && view === 'joining' && !me) { draw(); join(pj.name, pj); return; } // grįžtam į tą patį kambarį
        draw();
      },
      unmount: function () {
        alive = false;
        clearInterval(cd); clearInterval(pendT); clearTimeout(retryT);
        if (link) { link.close(); link = null; }
        document.body.classList.remove('toast-top');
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
        tla: function () { tlSay('tla'); }, tls: function () { tlSay('tls'); }, tlx: function () { tlSay('tlx'); }, tln: function () { tlSay('tln'); }, tlv: tlSpin,
        tlgo: function () { // „Žinau dainą“ – atsidaro du laukai (pavadinimas ir atlikėjas), iškart su klaviatūra
          if (!st || st.t !== 'tl' || st.ph === 'done' || !st.hide || st.who !== me.id) return;
          guessOpen[st.id] = true; guessFocus = {id: 'pj-gt', sid: st.id}; HK.sfx('tap'); draw();
        },
        tlhelp: function () { HK.tlHelp({solo: false, hide: !!(st && st.hide), phone: true}); },
        leave: function () { this.back(); },
        again: function () { code = view === 'kicked' ? code : ''; err = ''; view = 'form'; draw(); },
        home: function () { HK.go('home'); }
      },
      // „Atgal“ – tik savo ėjimo veiksmams (kol neprasidėjo kito eilė); didysis ekranas atšaukia bet kurį
      undo: {n: function () { return view === 'live' && st && st.t === 'tl' && st.who === me.id && st.ph !== 'wait' ? (st.undo ? 1 : 0) : -1; }, go: function () { tlSay('tlu', null, true); }},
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
