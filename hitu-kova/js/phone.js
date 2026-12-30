/* Hitų kova – „Kova telefonais“, telefono pusė: pultelis (didysis ekranas – party.js, ryšys – net.js).
 *
 * Telefonas rodo tai, ką atsiuntė didysis ekranas (būsena st), ir siunčia tik paspaudimus. Paspaudus mygtukas iškart pasikeičia,
 * o kai didysis ekranas patvirtina gavęs (st.last), rodoma tikra būsena – todėl joks mygtukas negali likti „užstrigęs“.
 * Vaizdas sudėtas iš dalių (žr. paint): atėjus naujai būsenai perpiešiamos tik pasikeitusios, todėl rašant neužsidaro klaviatūra,
 * animacijos neprasideda iš naujo, o pirštas nepataiko į ką tik dingusį mygtuką.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, N = HK.net, P = HK.party, cap = N.cap, codeOf = N.codeOf, buzz = N.buzz, wake = N.awake;
  var LETTERS = ['A', 'B', 'C', 'D'];
  function cleanUrl() { // „?k=ABCD“ (ir „?n=…“ po atsinaujinimo) adrese nebereikalingas
    if (!/[?&][kn]=/.test(location.search) || !window.history || !history.replaceState) return;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* */ }
  }
  function btn(act, html, cls, off) { return '<button type="button" class="btn' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (off ? ' disabled' : '') + '>' + html + '</button>'; }

  HK.partyJoin = function (code0, autoJoin) {
    var pj = N.seat(), code = codeOf(code0) || (pj ? pj.room : '');
    if (pj && pj.room !== code) { // nuskenuotas kito kambario kodas – iš senojo išeinam
      N.room(pj.room, 'leave', {id: pj.id, key: pj.key}).then(null, N.quiet);
      HK.store.set('pj', null);
      pj = null;
    }
    var nameV = HK.store.get('pname', '') || '';
    var me = null, link = null, st = null, view = pj ? 'joining' : 'form', err = '';
    var root = null, painted = [], alive = true; // painted – dabar ekrane esančios dalys: [[raktas, html], …]
    var lag = 0; // prieš kiek sekundžių išsiųsta ši būsena (grįžus iš kitos programėlės) – tiek mažiau liko ir laiko
    var hostOn = true, netOk = true, retryT = null, cd = null, deadline = 0;
    var told = '';               // kuriam didžiajam ekranui jau pranešta šio puslapio versija
    var pend = [], pendT = null; // išsiųsti paspaudimai, kurių didysis ekranas dar nepatvirtino
    var sentTl = {};             // Laiko juosta: kas paspausta, bet dar nepatvirtinta (padėjus – kurioje vietoje)
    var mine = {}, heard = {}, years = {}; // pagal klausimą: mano atsakymas, kas jau suskambo ar parodyta, „Kelinti metai?“ – {v: metai, t: ar liesta}
    var rv = null, see = {};     // rv – kiek kartų vedėjas atšaukė veiksmą; see – kieno juosta žiūrima: {key, id}
    var guessOpen = {}, guessDraft = {}, gState = {}, gTimer = null, gFocus = false; // „Žinau dainą“: atidaryta, tekstas, siuntimas; gFocus – ką tik paspausta, iškart rašyti
    var snips = {};              // Dainos gabalėlis, pagal dainą: {q – rašomas tekstas, bad – kas jau spėta: [{s, m}], hit – atspėta daina}
    var full = 0, keys = false, find = null; // rašant: matomo ekrano aukštis be klaviatūros ir ar ji atidaryta; find – pasiūlymų sąrašas
    var tokN = null, tokH = '', saving = false, later = null, aniNow = ''; // žetonų vaizdas; vardo ir gyvūno išsaugojimas; gyvūnai atidarytame lange
    var wasId = '', wasOff = '', wasH = '', wasT = null, hadCoin = '', laid = ''; // Laiko juosta: praleista daina (kuri, ar jau pamatyta, vaizdas), ar šiame ėjime gautas žetonas ir kur padėta kortelė
    var pg = HK.store.get('pg', null); // perkrovus telefoną savo rašytas spėjimas nedingsta
    if (pg && pg.g) { guessDraft[pg.id] = pg.g; guessOpen[pg.id] = true; }
    var dropAt = null; // kur paleista tempta kortelė – iš ten ji atskrenda į naują vietą
    var D = HK.tlDrag({text: function () { return st.card ? st.card.t : ''; }, drop: function (k, at) { dropAt = at; say('tlp', k, true); }}); // padėtą kortelę galima nutempti kitur

    /* ---------- Kambarys ---------- */
    function join(name, creds) {
      view = 'joining'; err = ''; draw();
      N.room(code, 'join', seat(name, creds)).then(function (r) {
        if (!alive) return;
        me = {room: code, id: r.id, key: r.key, name: r.name, animal: r.animal, t: Date.now()};
        pj = me;
        HK.store.set('pj', me);
        HK.store.set('pname', r.name);
        if (r.animal) HK.store.set('panimal', r.animal);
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
          e.status === 409 ? 'Kambarys pilnas – jame jau ' + P.max + ' žaidėjai.' :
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
      var left = pend, marks = sentTl;
      if (link) link.close();
      pend = []; sentTl = {};
      link = N.link({room: me.room, id: me.id, key: me.key, got: onNews, net: function (ok) { netOk = ok; paintNet(); }, fail: function (e) {
        link = null;
        if (!alive || view !== 'live') return;
        if (e.status === 410) ended('closed'); else if (e.d.kicked) ended('kicked'); else back(Date.now());
      }});
      left.forEach(function (p) { // ko perkrautas serveris nespėjo priimti, išsiunčiam dabar (nebent paspausta jau seniai)
        if (p.n) return;
        if (Date.now() - p.at > 20000) { if (p.done) p.done({status: 0}); return; }
        if (p.mark && marks[p.mark] != null) sentTl[p.mark] = marks[p.mark];
        pend.push(p); put(p);
      });
    }
    /* Serveris kambario (ar mūsų vietos) nebežino – greičiausiai jis buvo perkrautas. Kambarį per kelias sekundes atkuria didysis ekranas,
       todėl iki minutės bandom atsiimti savo vietą */
    function back(since) {
      if (!alive || view !== 'live') return;
      netOk = false; paintNet();
      N.room(me.room, 'join', seat(me.name, me)).then(function (r) {
        if (!alive || view !== 'live') return;
        me.id = r.id; me.key = r.key; me.animal = r.animal || me.animal; me.t = Date.now();
        HK.store.set('pj', me);
        netOk = true; open(); paintNet();
      }, function (e) {
        if (!alive || view !== 'live') return;
        if (e.status === 410 || (e.status >= 400 && e.status < 500 && Date.now() - since > 60000)) ended('closed');
        else retryT = setTimeout(function () { back(since); }, 1500);
      });
    }
    function ended(kind) {
      if (link) { link.close(); link = null; }
      pend = []; sentTl = {};
      HK.store.set('pj', null);
      pj = null;
      cleanUrl();
      wake(false);
      if (HK.modalClose) HK.modalClose();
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

    /* ---------- Paspaudimai ----------
     * mark – kuris mygtukas pažymėtas kaip paspaustas: žymė nuimama, kai didysis ekranas patvirtina gavęs (tada matoma tikra būsena)
     * arba kai jis tyli per ilgai – kad mygtukas neliktų užrakintas. done(klaida) – išsiųsta ar ne, ok – didysis ekranas jau įvykdė */
    function act(data, mark, done, ok) {
      var p = {n: 0, at: Date.now(), mark: mark, data: data, done: done, ok: ok};
      pend.push(p);
      if (!pendT) pendT = setInterval(settle, 500);
      if (link) put(p); // o jei kaip tik grįžtama į kambarį – išsiųs open()
    }
    function put(p) {
      link.press(p.data, function (e, n) {
        p.n = n || 0;
        if (e) { unmark(p); draw(); }
        if (p.done) p.done(e);
      });
    }
    function unmark(p) {
      pend = pend.filter(function (x) { return x !== p; });
      if (p.mark && !pend.some(function (x) { return x.mark === p.mark; })) delete sentTl[p.mark]; // tas pats mygtukas gal paspaustas dar kartą
    }
    function settle() {
      var last = (st && st.last) || 0, now = Date.now(), late = false;
      pend.slice().forEach(function (p) {
        if (p.n && p.n <= last) { unmark(p); if (p.ok) p.ok(); }
        else if (p.mark && now - p.at > 7000) { delete sentTl[p.mark]; p.mark = null; late = true; }
      });
      if (!pend.length && pendT) { clearInterval(pendT); pendT = null; }
      paintNet();
      if (late) draw();
    }
    function paintNet() {
      var el = HK.$('#pj-net'), old = pend[0] ? Date.now() - pend[0].at : 0;
      if (!el) return;
      var msg = view !== 'live' ? '' : !netOk ? 'Silpnas ryšys – jungiamasi…' : !hostOn ? 'Didysis ekranas atsijungė – palauk' :
        old > 7000 ? 'Didysis ekranas neatsako…' : old > 1500 ? 'Siunčiama…' : '';
      if (el.getAttribute('data-m') === msg) return;
      el.setAttribute('data-m', msg);
      el.innerHTML = '<span>' + esc(msg) + '</span>' + (msg && netOk && !hostOn ? '<button class="btn sm" data-act="leave">Išeiti</button>' : '');
      el.hidden = !msg;
    }

    /* ---------- Žinios iš didžiojo ekrano ---------- */
    function onNews(n) {
      if (me && Date.now() - me.t > 60000) { me.t = Date.now(); HK.store.set('pj', me); } // kol žaidžiama, vieta nepasensta
      if (n.host != null) hostOn = n.host;
      if (n.state) { st = n.state; lag = n.age; settle(); version(); onState(); }
      paintNet();
    }
    /* Kambarys gyvena ilgai, todėl telefone gali būti atidarytas puslapis iš laikų prieš atnaujinimą. Tada jis persikrauna pats (vieta
       kambaryje išlieka) – po vieną kartą kiekvienai naujai versijai, kad nesisuktų ratu. Galiausiai didžiajam ekranui pasakoma, kokia versija čia */
    function version() {
      var h = st.h + '|' + me.id;
      if (!st.h || told === h) return;
      told = h;
      function hello() { if (alive && view === 'live') act({t: 'ver', v: N.VER}); }
      if (!N.VER || !st.v || st.v === N.VER) { hello(); return; }
      N.latest(function (v) {
        if (!alive || view !== 'live') return;
        if (!v || v === N.VER || N.ss.get('upd') === v) { hello(); return; } // naujausias – šis puslapis, arba persikrauti jau bandyta
        N.ss.set('upd', v);
        if (N.ss.get('upd') === v) N.refresh(); else hello();
      });
    }
    function once(key) { if (heard[key]) return false; heard[key] = 1; return true; }
    function onState() {
      if (st.t === 'q') {
        deadline = Date.now() + ((typeof st.left === 'number' ? st.left : st.dur) - lag) * 1000;
        if (mine[st.id] == null && (st.done || []).indexOf(me.id) >= 0) mine[st.id] = -1; // atsakyta prieš perkraunant – kas, nebežinom
        if (!guessed() && once('q' + st.id)) buzz(30);
      }
      if (st.t === 'snip') {
        deadline = st.left == null ? 0 : Date.now() + (st.left - lag) * 1000; // null – gabalėlis dar nesuskambo
        if (once('s' + st.id)) { buzz(30); window.scrollTo(0, 0); }
        if (guessed() && once('sg' + st.id)) { HK.sfx('ok'); buzz([40, 60, 40]); if (st.got[me.id] === 0) HK.confetti(); } // iš pusės sekundės!
        if (st.marks[me.id] && st.marks[me.id] !== 'skip' && once('sb' + st.id + '.' + st.s)) { HK.sfx('bad'); buzz(150); }
      }
      if (st.t === 'tl') {
        deadline = st.left != null ? Date.now() + (st.left - lag) * 1000 : 0;
        if (st.rv !== rv) { // kažkas paspaudė „Atgal“ – parodom, kas pasikeitė; grąžintos monetos nekrinta
          if (rv != null && st.um) HK.toast('↶ ' + st.um);
          rv = st.rv; tokN = null;
        }
        if (hadCoin === tlId() && !st.bonus) HK.coinFx(-1); // „Atimti žetoną“ (čia arba didžiajame ekrane)
        hadCoin = st.bonus && st.who === me.id ? tlId() : '';
        if (!st.was) { clearTimeout(wasT); wasOff = ''; }
        else if (wasId !== tlId()) { // ką tik praleista daina: parodoma, kokia ji buvo, kol didysis ekranas pasakys „gana“
          wasId = tlId(); wasH = HK.tlPeek(st.was[0], st.was[1], st.was[2], Date.now() - lag * 1000);
          clearTimeout(wasT); wasT = setTimeout(function () { if (alive) wasSeen(); }, HK.PEEK + 1500); // ryšys galėjo nutrūkti
        }
        if (st.ph === 'play' && st.who === me.id && once('tl' + st.id)) buzz([40, 60, 40]);
        if (st.ph === 'pick' && st.pk === me.id && once('tc' + tlId())) buzz([40, 60, 40]); // laukiama šio žaidėjo iššūkio
        if (st.ph === 'placed' && (st.ask || {})[me.id] === 'ask' && once('ta' + tlId())) buzz(30);
      }
      if (st.t === 'res' && st.src !== 'snip' && once('r' + st.id)) {
        var g = st.gains ? st.gains[me.id] : undefined;
        if (g > 0) { HK.sfx('ok'); buzz([40, 60, 40]); } else if (g === 0) { HK.sfx('bad'); buzz(150); }
      }
      if (st.t === 'end' && self() && self().place === 1 && st.players.length > 1 && once('w' + st.last)) { HK.sfx('win'); HK.confetti(); }
      draw();
    }

    /* ---------- Vardas ir gyvūnas ----------
     * Keičiami laukiamajame, o žaidžiant – paspaudus savo vardą viršuje. Parodoma iškart, didžiajame ekrane – po akimirkos. */
    function save(b) {
      if (saving) { later = later || {}; if (b.name) later.name = b.name; if (b.animal) later.animal = b.animal; return; }
      var was = {name: me.name, animal: me.animal}, q = {id: me.id, key: me.key};
      function next() { var l = later; saving = false; later = null; if (!alive) return; if (l) save(l); else draw(); }
      if (b.name) q.name = me.name = b.name;
      if (b.animal) q.animal = me.animal = b.animal;
      saving = true;
      N.room(me.room, 'me', q).then(function (r) {
        me.name = r.name; me.animal = r.animal || me.animal;
        HK.store.set('pj', me); HK.store.set('pname', me.name); HK.store.set('panimal', me.animal);
        next();
      }, function (e) {
        me.name = was.name; me.animal = was.animal;
        if (alive && view === 'live') HK.toast(e.status === 409 ? cap(e.error) : 'Išsaugoti nepavyko – bandyk dar kartą');
        next();
      });
      draw();
    }
    function mountName(el) {
      var t = null, val = function () { return el.value.replace(/\s+/g, ' ').trim(); };
      function go() { clearTimeout(t); if (alive && val() && val() !== me.name) save({name: val()}); }
      el.value = me.name;
      el.addEventListener('input', function () { clearTimeout(t); t = setTimeout(go, 700); });
      el.addEventListener('blur', function () { go(); if (!val()) el.value = me.name; });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
    }
    function nameHtml(id) { return '<input id="' + id + '" class="pj-nm" type="text" maxlength="16" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Tavo vardas">'; }
    function aniHtml() { // visi gyvūnai; kitų žaidėjų – pritemdyti
      var has = {};
      ((st && st.players) || []).forEach(function (p) { if (p.id !== me.id) has[p.animal] = p.name; });
      return '<div class="pj-ani" role="radiogroup" aria-label="Tavo gyvūnas" style="--pc:' + color() + '">' + HK.ANIMALS.map(function (a) {
        var by = has[a.k], on = a.k === me.animal;
        return '<button type="button" role="radio" aria-checked="' + on + '"' + (on ? ' class="on"' : '') + ' data-act="ani" data-k="' + a.k + '" aria-label="' + a.n + (by ? ' – jau turi ' + esc(by) : '') + '"' + (by ? ' disabled' : '') + '>' + HK.animalImg(a.k) + '</button>';
      }).join('') + '</div>';
    }
    function edit() {
      aniNow = aniHtml();
      HK.modal(nameHtml('pj-nm2') + '<div id="pj-ani2">' + aniNow + '</div><div class="row end"><button class="btn pri" data-close autofocus>Gerai</button></div>');
      mountName(HK.$('#pj-nm2'));
    }

    /* ---------- Atsakymai ---------- */
    function answer(i) {
      if (view !== 'live' || !st || st.t !== 'q' || mine[st.id] != null) return;
      var qid = st.id;
      mine[qid] = i;
      HK.sfx('tap'); buzz(25);
      draw();
      act({t: 'a', id: qid, i: i, at: N.clock()}, null, function (e) {
        if (!alive || !e) return;
        if (st && st.t === 'q' && st.id === qid && (st.done || []).indexOf(me.id) < 0) {
          delete mine[qid]; draw();
          HK.toast('Atsakymo išsiųsti nepavyko – spausk dar kartą');
        }
      });
    }
    function year() { return years[st.id] || (years[st.id] = {v: Math.round((st.lo + st.hi) / 2), t: false}); }
    function setYear(v) {
      if (!st || st.t !== 'q' || st.k !== 'year' || mine[st.id] != null) return;
      var y = year(), r = HK.$('#pj-yr', root), b = HK.$('#pj-y', root);
      y.v = Math.max(st.lo, Math.min(st.hi, v)); y.t = true;
      if (r) r.value = y.v;
      if (b) b.textContent = y.v;
    }

    /* ---------- Dainos gabalėlis ---------- */
    function guessed() { return !!st.got && st.got[me.id] != null; }
    function snip() { return snips[st.id] || (snips[st.id] = {q: '', bad: [], hit: null}); }
    function guess(song) { // spėjimas – daina iš sąrašo, todėl rašybos klaidų nebūna
      var my = snip(), key = 'sg' + st.id, sid = st.id;
      if (view !== 'live' || st.t !== 'snip' || guessed() || sentTl[key] != null) return;
      sentTl[key] = song.id; my.q = '';
      HK.sfx('tap'); buzz(25);
      act({t: 'sg', id: sid, k: st.s, s: song.id, at: N.clock()}, key, unsent, function () { // ar pataikė, pasako tik didysis ekranas
        var m = st.id === sid && (st.marks || {})[me.id];
        if (st.id === sid && guessed()) my.hit = song; else my.bad.push({s: song, m: m === 'near' || m === 'twin' ? m : 'bad'});
      });
      draw();
    }
    function pass() { // „Praleisti“ – laukiam ilgesnio gabalėlio
      var key = 'sx' + st.id + '.' + st.s;
      if (view !== 'live' || !st || st.t !== 'snip' || sentTl[key] != null) return;
      sentTl[key] = 1;
      HK.sfx('tap'); buzz(25);
      act({t: 'sx', id: st.id, k: st.s}, key, unsent);
      draw();
    }
    function replay() { // gabalėlį dar kartą išgirsta visi
      if (view !== 'live' || !st || st.t !== 'snip' || st.on || st.left == null) return;
      HK.sfx('tap'); buzz(15);
      HK.spinSet(root, true); // iš karto parodom; patvirtins didysis ekranas
      act({t: 'sr', id: st.id}, null, unsent);
    }
    function unsent(e) { if (alive && e) HK.toast('Išsiųsti nepavyko – spausk dar kartą'); }
    function mountFind() {
      var my = snip(), inp = HK.$('#pj-f', root), list = HK.$('.ac-list', inp.parentNode);
      inp.value = my.q;
      find = HK.autocomplete(inp, list, HK.SONGS, guess, function (s) { return my.bad.some(function (b) { return b.s.id === s.id; }); }, {max: 30, one: true});
      inp.addEventListener('input', function () { my.q = inp.value; fit(); });
      inp.addEventListener('focus', function () { full = window.visualViewport ? window.visualViewport.height : 0; keys = false; setTimeout(typing, 60); }); // rašant lieka tik laukelis – kad po juo tilptų pasiūlymai
      inp.addEventListener('blur', function () { setTimeout(typing, 200); });
      [list, HK.$('.ac-x', inp.parentNode)].forEach(function (el) { el.addEventListener('mousedown', function (e) { e.preventDefault(); }); }); // kol spaudžiamas pasiūlymas ar ×, klaviatūra neužsidaro
    }
    function wipe() { // × laukelyje: vietoj pasiūlymų vėl matosi vinilas
      HK.$('#pj-f', root).value = ''; snip().q = '';
      find.close();
    }
    function typing() {
      var inp = root && HK.$('#pj-f', root);
      document.body.classList.toggle('typing', !!inp && document.activeElement === inp);
      fit();
      if (inp) setTimeout(fit, 60); // atsiradus ar dingus viršutinei juostai, puslapis persitvarko tik po akimirkos
    }
    function fit() { // pasiūlymų sąrašas – tik iki klaviatūros viršaus, o jai užsidarius – iki „Praleisti“
      var inp = root && HK.$('#pj-f', root), v = window.visualViewport, end = v ? v.offsetTop + v.height : window.innerHeight, bar = root && HK.$('.p-sbar', root);
      if (v && inp && document.activeElement === inp) { // „Android“ klaviatūra paslėpta mygtuku „atgal“: laukelis lieka aktyvus, bet nieko neberašoma – vėl rodom vinilą ir „Praleisti“
        if (v.height < full - 120) keys = true; else if (keys) { keys = false; inp.blur(); }
      }
      if (bar && bar.offsetHeight) end = Math.min(end, bar.getBoundingClientRect().top); // rašant ji paslėpta
      if (inp) HK.$('.ac-list', inp.parentNode).style.maxHeight = Math.max(130, Math.round(end - inp.getBoundingClientRect().bottom - 14)) + 'px';
    }

    /* ---------- Laiko juosta ---------- */
    function tlId() { return st.id + '.' + st.rv; } // po „Atgal“ tą patį mygtuką vėl galima spausti
    function wasSeen() { if (wasOff === wasId) return; wasOff = wasId; draw(); } // praleista kortelė jau pamatyta
    function seeId() { return see.key === tlId() + st.ph && st.lines[see.id] ? see.id : st.who; } // pasikeitus ėjimui vėl rodoma einančiojo juosta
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
    function tokens(n) { // žetonai viršuje; ką tik gauta moneta įkrenta vieną kartą
      var home = st.ph === 'done' && !heard['cb' + tlId()] && (st.chs || []).some(function (c) { return c.id === me.id && c.back; }); // iššūkio moneta parskrenda iš juostos (žr. draw)
      if (n === tokN && !home) return tokH;
      var fx = home ? {back: st.cost.challenge} : tokN == null ? null : n > tokN ? {gain: n - tokN} : {lost: tokN - n};
      tokN = n; tokH = HK.tlStatHtml(n, null, 'tlhelp', fx);
      if (fx && fx.gain) HK.coinFx(1);
      if (fx) setTimeout(function () { if (alive && tokN === n) { tokH = HK.tlStatHtml(n, null, 'tlhelp'); draw(); } }, fx.back ? 3000 : 1700);
      return tokH;
    }
    function spin() { // vinilas: groti / sustabdyti dainą didžiajame ekrane (galima spausti kiek nori kartų)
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
    function say(kind, k, again) { // padėjimas, atvertimas, praleidimas, iššūkis, „Toliau“, „Atgal“ (again – galima kartoti nelaukus patvirtinimo)
      if (view !== 'live' || !st || st.t !== 'tl') return;
      var key = tlId() + kind, data = {t: kind, id: st.id, rv: st.rv};
      if (sentTl[key] != null && !again) return;
      sentTl[key] = k == null ? 1 : k;
      if (k != null) data.k = k;
      HK.sfx('tap'); buzz(25);
      draw(); // iš karto matyti, kad paspausta
      act(data, key, function (e) { if (alive && e) HK.toast('Išsiųsti nepavyko – spausk dar kartą'); });
    }

    /* ---------- Piešimas ---------- */
    function one(id) { return ((st && st.players) || []).filter(function (p) { return p.id === id; })[0] || null; }
    function self() { return one(me.id); }
    function color() { var p = self(); return p ? esc(p.color) : 'var(--line)'; }
    function face(cls) { return HK.av({animal: me.animal || (self() || {}).animal, color: color()}, cls); }
    function nameOf(id) { var p = one(id); return p ? p.name : st.whoName || ''; }
    function whoP(id) { var p = one(id); return p ? '<span class="who">' + HK.av(p) + esc(p.name) + '</span>' : esc(st.whoName || ''); }
    function meHtml(right) { // savo juostelė: paspaudus vardą – keisti vardą ir gyvūną
      return '<div class="pj-me" id="pj-me" style="--pc:' + color() + '"><button type="button" class="pj-id" data-act="edit" aria-label="Keisti vardą ar gyvūną">' + face() + '<b>' + esc(me.name) + '</b></button>' + (right || '') + '</div>';
    }
    function points() { var p = self(); return '<strong>' + (p ? p.score : 0) + ' <small>tšk.</small></strong>'; }
    function number() { return (st.src === 'trivia' ? 'Klausimas' : 'Daina') + ' <b>' + st.n + '</b> iš ' + st.of; }
    function cardHtml(c) { return '<div class="tl-myst open">' + HK.tlFace(c[0], c[1], c[2]) + '</div>'; } // kokia tai buvo daina: [metai, pavadinimas, atlikėjas]
    function waitHtml(title, text, still) {
      return '<div class="pj-card center">' + (still ? '' : P.EQ) + '<h2>' + title + '</h2>' + (text ? '<p>' + text + '</p>' : '') + '</div>';
    }
    function leaveRow() { return '<div class="row">' + btn('leave', 'Išeiti iš kambario', 'ghost sm') + '</div>'; }
    function formHtml() {
      return '<h1>Prisijunk prie kovos</h1><p>Įvesk kambario kodą iš didžiojo ekrano ir savo vardą.</p>' +
        '<label class="f-lab" for="pj-code">Kambario kodas</label>' +
        '<input id="pj-code" class="pj-code" type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="' + esc(code) + '">' +
        '<label class="f-lab" for="pj-name">Tavo vardas</label>' +
        '<input id="pj-name" type="text" maxlength="16" autocomplete="nickname" enterkeyhint="go" placeholder="pvz., Ona" value="' + esc(nameV) + '">' +
        '<p class="pj-err" role="alert">' + esc(err) + '</p>' +
        '<div class="row"><button class="btn ghost" data-act="home">Atgal</button><button class="btn pri big" data-act="join">Prisijungti</button></div>';
    }
    function lobbyParts() {
      var l = (st.players || []).filter(function (p) { return p.id !== me.id; });
      return [['hi', '<p class="kicker">Kambarys ' + esc(me.room) + '</p><h2>Tu žaidime!</h2>' + face('huge')], ['nm', nameHtml('pj-nm')], ['ani', aniHtml()],
        ['info', '<p class="pj-note">' + (st.note ? esc(st.note) : 'Tuoj pradėsime' + (st.game ? ': <b>' + esc(st.game) + '</b>' : '')) + '</p>' +
          (l.length ? '<p class="pj-list">' + l.map(function (p) { return '<span class="who">' + HK.av(p) + esc(p.name) + '</span>'; }).join('') + '</p>' : '')],
        ['out', leaveRow()]];
    }

    /* Dainų spėjimas ir Viktorina */
    function getHtml() {
      var k = P.KINDS[st.k] || P.KINDS.song;
      if (st.how) return '<div class="pj-card center pj-how"><h2>' + P.games.snip.name + '</h2>' + P.SNIP.howHtml() + '<p class="pj-note">Tuoj pradėsim</p></div>';
      return '<div class="pj-card center pj-get"><p class="qz-n">' + number() + '</p>' + (st.k === 'song' ? HK.vinyl(true, 'qz-vin') : '<p class="qz-ico" aria-hidden="true">' + k[0] + '</p>') + '<h2>' + k[1] + '</h2>' + (st.x2 ? '<p class="qz-fin">Dvigubi taškai!</p>' : '') + '</div>';
    }
    function yearHtml(picked) { // „Kelinti metai?“ – slankiklis; tiksliau pataikyti padeda − ir +
      if (picked != null) return '<div class="pj-year"><b class="pj-y">' + (picked > 0 ? picked : '✓') + '</b></div>';
      return '<div class="pj-year"><b class="pj-y" id="pj-y"></b><div class="pj-ys"><button type="button" class="btn x" data-act="ym" data-d="-1" aria-label="Metais anksčiau">−</button>' +
        '<input type="range" id="pj-yr" min="' + st.lo + '" max="' + st.hi + '" step="1" aria-label="Metai"><button type="button" class="btn x" data-act="ym" data-d="1" aria-label="Metais vėliau">+</button></div>' +
        '<p class="pj-yl"><span>' + st.lo + '</span><span>' + st.hi + '</span></p>' + btn('yok', 'Atsakyti', 'pri big') + '</div>';
    }
    function qParts() {
      var picked = mine[st.id], done = picked != null;
      var opts = st.k === 'year' ? yearHtml(picked) : '<div class="pj-opts n' + st.o.length + '">' + st.o.map(function (o, k) {
        return '<button type="button" class="pj-o' + (st.k === 'tf' ? P.TF[k] : '') + (done ? (k === picked ? ' picked' : ' dim') : '') + '" data-act="ans" data-i="' + k + '" style="--i:' + k + '"' + (done ? ' disabled' : '') + '>' +
          '<span class="ph-l">' + (st.l || LETTERS)[k] + '</span><span>' + HK.optText(o, st.src === 'snip') + '</span></button>';
      }).join('') + '</div>';
      return [['me', meHtml(points())],
        ['top', topHtml()],
        ['qt', '<p class="pj-qt">' + esc(st.q) + (st.x ? '<span class="' + (st.k === 'emoji' ? 'q-emoji' : 'q-x') + '">' + esc(st.x) + '</span>' : '') + '</p>'],
        ['opts', opts], ['sent', done ? '<p class="pj-sent">Atsakyta!</p>' + (st.free ? waitFor() : '') : '']];
    }
    function topHtml() { return st.free ? '<p class="qz-n pj-num">' + number() + '</p>' : '<div class="pj-top"><span class="qz-n pj-num">' + number() + '</span>' + (st.x2 ? '<b class="qz-x2">×2</b>' : '') + '<b id="pj-sec"></b></div><div class="timer"><i id="pj-bar"></i></div>'; }
    function placeHtml() { // kelinta vieta ir kiek trūksta iki aukštesnės
      var p = self(), l = st.players || [], up = p && l.filter(function (x) { return x.score > p.score; }).pop(); // artimiausias priekyje
      return st.fin ? '<p class="pj-place">Tuoj paaiškės nugalėtojas!</p>' : p && l.length > 1 ? '<p class="pj-place">' + p.place + ' vieta' + (up ? '<small>iki ' + up.place + ' vietos trūksta ' + (up.score - p.score) + ' tšk.</small>' : '') + '</p>' : '';
    }
    function resHtml() {
      var g = st.gains ? st.gains[me.id] : undefined, note = (st.note || {})[me.id], my = (st.picks || {})[me.id];
      var off = st.k === 'year' && my != null ? Math.abs(my - st.a) : -1, ok = g > 0, c = st.card, seen = c && (st.k === 'year' || st.k === 'older' || c.indexOf(st.text) > 0); // seen – atsakymas matomas pačioje kortelėje
      var right = '<b>' + (st.by ? '„' + esc(st.text) + '“' : esc(st.text)) + '</b>' + (st.by ? '<span>' + esc(st.by) + '</span>' : '');
      return '<div class="pj-res full ' + (ok ? 'ok' : g === 0 ? 'bad' : 'none') + '"><p class="pj-ic" aria-hidden="true">' + (ok ? '✓' : g === 0 ? '✗' : '⏱') + '</p>' +
        '<h2>' + (g == null ? 'Neatsakei laiku' : off === 0 ? 'Tiksliai!' : off > 0 ? (ok ? 'Netoli!' : 'Per toli') : ok ? 'Teisingai!' : 'Neteisingai') + '</h2>' +
        (ok ? '<div class="pj-pts"><p class="pj-gain">+' + g + '</p>' + (note ? '<p class="pj-fast">per ' + esc(note) + '</p>' : '') + '</div>' : '') +
        '<p class="pj-ans">' + (off > 0 ? '<span>Tu: ' + my + ' m.</span>' : '') + (seen || (ok && off <= 0 && (c || !st.by)) ? '' : (ok || off > 0 ? '' : '<span>Atsakymas</span>') + right) + '</p>' + (c ? cardHtml(c) : '') + placeHtml() + '</div>';
    }

    /* Dainos gabalėlis: viršuje klausimas ir laukelis rašyti, viduryje vinilas (pakartoti) ir laipteliai, apačioje „Praleisti“. Laikrodžio nėra,
       todėl visada matyti, ko laukiama. Paskutinis gabalėlis – keturi variantai (qParts) */
    function thinking() { // kas dar spėja: kol jie nepasisakė, ilgesnis gabalėlis neskamba
      var d = st.t === 'q' ? st.done || [] : Object.keys(st.marks || {});
      return (st.players || []).filter(function (p) { return p.online && !(st.got && st.got[p.id] != null) && d.indexOf(p.id) < 0; });
    }
    function waitFor() {
      var l = thinking().filter(function (p) { return p.id !== me.id; });
      return '<p class="pj-wait">' + (l.length ? 'Laukiam: ' + l.map(function (p) { return '<span class="who">' + HK.av(p) + (l.length > 3 ? '' : esc(p.name)) + '</span>'; }).join(' ') : 'Tuoj tęsim…') + '</p>';
    }
    function snipParts() {
      var X = P.SNIP, my = snip(), g = guessed() ? st.got[me.id] : null, m = (st.marks || {})[me.id], out = sentTl['sg' + st.id], b = my.bad[my.bad.length - 1], k = st.s, find = '', mid, bar = '';
      function song(s) { return '„' + esc(s.t) + '“ – ' + esc(s.a); }
      function hint(x) { return x.m !== 'bad'; }
      if (g != null) {
        mid = '<div class="pj-res full ok"><p class="pj-ic" aria-hidden="true">✓</p><h2>Atspėjai!</h2><div class="pj-pts"><p class="pj-gain">+' + (X.pts(g) + (st.first === me.id ? 1 : 0)) + '</p>' + (st.first === me.id ? '<p class="pj-fast">⚡ +1 už greitį</p>' : '') + '</div>' +
          (my.hit ? HK.songFace(my.hit) : '') + waitFor() + '</div>';
        return [['me', meHtml(points())], ['top', ''], ['find', ''], ['mid', mid], ['sbar', '']];
      }
      mid = '<div class="sn-ph' + (my.bad.length ? ' sm' : '') + '">' + HK.spinBtn(false, 'sr', 'Pakartoti gabalėlį visiems') + '<div class="sn-mini" aria-hidden="true">' + X.steps.map(function (d, i) { return '<i class="' + (i < k ? 'was' : i === k ? 'now' : '') + '" style="--h:' + X.pts(i) + '"></i>'; }).join('') + '</div>' +
        '<p class="sn-lab"><b>' + X.lab(k) + '</b><span>+' + X.pts(k) + ' tšk.</span></p></div>';
      if (out != null) find = '<div class="pj-res chk"><h2>Tikrinama…</h2><p>' + song(HK.byId[out]) + '</p></div>';
      else if (m && m !== 'skip') {
        find = '<div class="pj-res ' + (m === 'bad' ? 'bad' : 'near') + '"><h2>' + (m === 'near' ? 'Atlikėjas – tas!' : m === 'twin' ? 'Pavadinimas – toks!' : 'Ne ta daina') + '</h2>' + (b ? '<p>' + (m === 'near' ? 'Bet daina – ne „' + esc(b.s.t) + '“' : m === 'twin' ? 'Bet dainuoja ne ' + esc(b.s.a) : song(b.s)) + '</p>' : '') + '</div>';
      } else {
        find = '<label class="pj-ask" for="pj-f">Kokia tai daina?</label><div class="ac pj-find"><input id="pj-f" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Rašyk dainą ar atlikėją"><button type="button" class="ac-x" data-act="fx" aria-label="Ištrinti">×</button><div class="ac-list" role="listbox"></div></div>' +
          (my.bad.length ? '<p class="pj-tried">' + my.bad.filter(hint).concat(my.bad.filter(function (x) { return !hint(x); }).reverse()).map(function (x) { // kas jau spėta; kas iš to teisinga – pažymėta ir pirma
            return '<span>' + (x.m === 'twin' ? '<b>' + esc(x.s.t) + ' ✓</b>' : '<s>' + esc(x.s.t) + '</s>') + (x.m === 'near' ? ' <b>' + esc(x.s.a) + ' ✓</b>' : '') + '</span>';
          }).join('') + '</p>' : '');
      }
      if (out != null || m || sentTl['sx' + st.id + '.' + k] != null) bar = waitFor();
      else bar = (st.players.length > 1 && thinking().length === 1 ? '<p class="pj-nudge">Visi laukia tavęs</p>' : '') + btn('sx', HK.skipText('skambės ' + X.lab(k + 1)), 'big sn-skip', st.left == null);
      return [['me', meHtml(points())], ['top', topHtml()], ['find', find], ['mid', mid], ['sbar', bar]];
    }
    function snipRes() {
      var ok = guessed(), g = ok ? st.got[me.id] : 0, X = P.SNIP;
      return '<div class="pj-res full ' + (ok ? 'ok' : 'none') + '"><p class="pj-ic" aria-hidden="true">' + (ok ? '✓' : '🎧') + '</p><h2>' + (!ok ? 'Neatspėjai' : X.pts(g) > 1 ? 'Atspėjai iš ' + X.lab(g) + '!' : 'Paskutinę akimirką!') + '</h2>' +
        (ok ? '<p class="pj-gain">+' + (st.gains || {})[me.id] + '</p>' : '') + (st.card ? cardHtml(st.card) : '<p class="pj-ans"><b>„' + esc(st.text) + '“</b><span>' + esc(st.by) + '</span></p>') + placeHtml() + '</div>';
    }
    function endHtml() {
      var p = self(), l = st.players || [], n = l.length;
      return '<div class="pj-card center"><p class="kicker">Žaidimas baigtas</p>' + face('huge') +
        '<h2>' + (p ? (p.place === 1 ? (n > 1 ? 'Tu laimėjai!' : 'Puikiai sužaista!') : 'Tu – ' + p.place + ' vieta') : 'Ačiū, kad žaidei!') + '</h2>' +
        (p ? '<p class="pj-big">' + p.score + ' <small>' + esc(st.unit || 'tšk.') + '</small></p>' : '') +
        (n > 1 ? '<ol class="podium' + (n > 4 ? ' many' : '') + '">' + l.map(function (x) {
          return '<li style="--pc:' + esc(x.color) + '"><span class="place">' + x.place + '</span><span class="pn">' + HK.av(x) + '<span>' + esc(x.name) + '</span></span><b>' + x.score + '</b></li>';
        }).join('') + '</ol>' : '') + '<p class="f-note">Kitas žaidimas renkamas didžiajame ekrane.</p></div>' + leaveRow();
    }

    /* Laiko juosta: viršuje – visų juostų skirtukai, po jais – einančiojo juosta (per savo ėjimą – tavo). Padėtą kortelę, iššūkius ir
       rezultatą matai čia pat, o mygtukai visada apačioje. Dalių sąrašas visada tas pats – todėl niekas neperpiešiama be reikalo. */
    function tlParts() {
      var T = st.cost, tok = (st.tokens || {})[me.id] || 0, my = st.who === me.id, ph = st.ph, view = seeId(), cur = view === st.who, p0 = self();
      var sent = function (kind) { return sentTl[tlId() + kind] != null; };
      var ask = st.ask || {}, chs = st.chs || [], pk = ph === 'pick' ? st.pk : null, a = ask[me.id], c = st.card, coins = st.hide || tok > 0; // be muzikos žetonų užsidirbti negalima – tada jų nerodom
      var pos = sent('tlp') && ph === 'play' ? sentTl[tlId() + 'tlp'] : st.pos; // ką tik paspausta vieta rodoma iš karto
      var LEFT = '<span class="pj-left"><b id="pj-left"></b> s</span>', title = '', sub = '', mus = '', bar = '', act = false, res = '';
      var was = !!st.was && wasOff !== tlId(); // rodoma ką tik praleista daina
      var skip = st.free ? btn('tls', 'Kita daina', 'ghost', sent('tls')) : // atvertimas atšauktas – daina jau matyta, keičiama nemokamai
        coins ? btn('tls', 'Praleisti ' + HK.tokensHtml(T.skip, 'cost'), 'ghost', tok < T.skip || sent('tls')) : '';
      if (was) res = wasH;
      else if (my && st.hide && ph !== 'done' && ph !== 'wait') {
        mus = '<div class="pj-mus' + (guessOpen[st.id] ? ' open' : '') + '">' + HK.spinBtn(false, 'tlv') + '<div class="pj-g">' + (guessOpen[st.id] ? HK.guessFields('pj') + '<p class="pj-gsent" id="pj-gst" role="status"></p>' :
          '<button type="button" class="btn gbtn" data-act="tlgo">Žinau dainą <span class="earn">+' + HK.tokensHtml(1, 'cost') + '</span></button>') + '</div></div>';
      }
      if (was) title = '';
      else if (ph === 'wait') title = 'Laukiam žaidėjų…';
      else if (ph === 'play' && my) {
        act = !sent('tla');
        title = !act ? 'Atverčiama…' : pos != null ? 'Padėta! Atversti?' : 'Tavo eilė! Kur ši daina?';
        if (act) bar = (pos != null ? btn('tla', 'Atversti', 'pri big') : '') + skip;
      } else if (ph === 'play') {
        title = 'Eilė: ' + whoP(st.who);
        if (st.hide) sub = '<span class="pj-lis">' + HK.vinyl(false, 'sm') + (tok >= T.challenge ? 'Klausyk! Kai padės, galėsi mesti iššūkį' : 'Klausyk dainos') + '</span>';
      } else if (ph === 'placed' || ph === 'pick') { // kiti paeiliui meta iššūkį
        if (my) {
          title = pk ? whoP(pk) + ' meta iššūkį!' : 'Padėta!';
          if (!pk) sub = 'Kiti dar gali mesti iššūkį…';
          if (!pk && !chs.length && !Object.keys(ask).some(function (id) { return ask[id] === 'yes'; })) bar = skip;
        } else if (pk === me.id && !sent('tln')) {
          act = !sent('tlc');
          title = act ? 'Iššūkis! Kur ji iš tikrųjų?' : 'Pasirinkta!';
          if (act) bar = LEFT + btn('tln', 'Be iššūkio', 'ghost');
        } else if (a === 'ask' && !sent('tlx') && !sent('tln')) {
          title = whoP(st.who) + ' padėjo kortelę';
          if (pk) sub = 'Dabar renkasi ' + whoP(pk);
          bar = '<p class="tl-msg">Manai, kad ne ten? ' + (pk ? '' : LEFT) + '</p>' + btn('tlx', 'Iššūkis! ' + HK.tokensHtml(T.challenge, 'cost'), 'pri big') + btn('tln', 'Be iššūkio');
        } else if (a === 'done') title = 'Pasirinkta!';
        else if ((a === 'yes' || sent('tlx')) && !sent('tln')) {
          title = 'Tavo iššūkis – eilėje';
          sub = pk ? 'Dabar renkasi ' + whoP(pk) + ', paskui – tu' : 'Pirmesni dar svarsto – tuoj rinksiesi';
        } else {
          title = whoP(pk || st.who) + (pk ? ' meta iššūkį!' : ' padėjo kortelę');
          if (!pk) sub = 'Tuoj bus atversta…';
        }
      } else {
        var ch = chs.filter(function (x) { return x.id === me.id; })[0], won = !!ch && st.gain === me.id, good = my ? st.ok : ch ? won || !!ch.back : null;
        var home = chs.filter(function (x) { return x.back; }).map(function (x) { return x.id === me.id ? 'tau' : whoP(x.id); }); // kam grįžo žetonas
        title = my ? (st.ok ? 'Teisingai!' : 'Ne čia') : ch ? (won ? 'Kortelė tavo!' : ch.back ? 'Irgi pataikei!' : 'Iššūkis nepavyko') : whoP(st.who) + (st.ok ? ' atspėjo vietą' : ' suklydo');
        res = '<div class="pj-res tlr ' + (good === true ? 'ok' : good === false ? 'bad' : '') + (st.gain === me.id ? ' gain' : '') + '"><h2 class="pj-turn">' + title + '</h2>' + HK.songStrip(c) +
          (!won && (st.stolen || (ch && ch.back)) ? '<p>Kortelė atitenka: ' + whoP(st.gain) + '</p>' : '') + (home.length ? '<p>' + HK.tlBackHtml(home.join(', ')) + '</p>' : '') +
          (st.bonus || (my && st.guess) ? '<p class="pj-said">' + HK.tlSaid(st.bonus, my ? st.guess : null) + '</p>' : '') + '</div>';
        if (my) {
          bar = btn('tlnx', st.fin ? 'Rezultatai' : 'Toliau', 'pri big nx', sent('tlnx')) + // kairėje – ten, kur ką tik buvo „Atversti“
            (st.hide ? HK.tlCoinBtn(st.bonus, 'tlg', 'Atspėjau dainą') : '');
        }
      }
      if (c && !res) sub = '„' + esc(c.t) + '“ – ' + esc(c.a);
      var tabs = st.players.length < 2 ? '' : '<div class="pj-tabs' + (st.players.length > 4 ? ' many' : '') + '" role="tablist" aria-label="Žaidėjų juostos">' + st.players.map(function (p) {
        return '<button type="button" role="tab" aria-selected="' + (p.id === view) + '" class="' + (p.id === view ? 'on' : '') + (p.id === st.who ? ' turn' : '') + (p.online ? '' : ' off') + '" data-act="see" data-id="' + esc(p.id) + '" style="--pc:' + esc(p.color) + '">' +
          HK.av(p) + '<b>' + (st.lines[p.id] || []).length + '</b><small>' + (p.id === me.id ? 'Tu' : esc(p.name)) + '</small></button>';
      }).join('') + '</div>';
      return [['me', meHtml((coins ? tokens(tok) : '') + '<strong>' + (p0 ? p0.score : 0) + '<small>/' + st.target + '</small></strong>')], ['tabs', tabs],
        ['head', was ? '<div class="pj-was" data-act="tlseen">' + res + '</div>' : res || '<h2 class="pj-turn">' + title + '</h2>' + (sub ? '<div class="pj-sub">' + sub + '</div>' : '')], ['mus', mus],
        ['line', ph === 'wait' || !st.lines[view] ? '' : P.tlLine({line: st.lines[view], pos: cur ? pos : null, right: st.right, who: st.who, chs: cur ? chs : [], done: cur && ph === 'done', ok: st.ok,
          card: c && c.y ? [c.y, c.t, c.a] : null, act: act && cur, move: act && cur && ph === 'play', fresh: true, pl: whoP, name: nameOf})], ['bar', bar]];
    }

    function parts() {
      if (view === 'form') return [['form', formHtml()]];
      if (view === 'joining') return [['wait', waitHtml('Jungiamasi…', 'Kambarys ' + esc(code))]];
      if (view === 'closed') {
        return [['over', '<div class="pj-card center"><h2>Žaidimas baigtas</h2><p>Didysis ekranas uždarė kambarį. Ačiū, kad žaidei!</p></div>' +
          '<div class="row"><button class="btn pri" data-act="home">Į pradžią</button><button class="btn ghost" data-act="again">Prisijungti prie kito kambario</button></div>']];
      }
      if (view === 'kicked') {
        return [['over', '<div class="pj-card center"><h2>Tave pašalino iš kambario</h2><p>Vedėjas atlaisvino tavo vietą. Gali prisijungti iš naujo.</p></div>' +
          '<div class="row"><button class="btn pri" data-act="again">Prisijungti iš naujo</button><button class="btn ghost" data-act="home">Į pradžią</button></div>']];
      }
      if (view !== 'live') return [];
      if (!st) return [['wait', waitHtml('Prisijungei!', 'Laukiam didžiojo ekrano…')], ['out', leaveRow()]];
      if (st.t === 'lobby') return lobbyParts();
      if (st.t === 'pause') return [['me', meHtml()], ['wait', waitHtml('Pauzė', esc(st.note || 'Tuoj tęsime'), true)]];
      if (st.t === 'get') return [['me', meHtml(points())], ['get', getHtml()]];
      if (st.t === 'snip' || (st.t === 'q' && guessed())) return snipParts(); // atspėjęs anksčiau variantų nebemato
      if (st.t === 'q') return qParts();
      if (st.t === 'res') return [['me', meHtml(points())], ['res', st.src === 'snip' ? snipRes() : resHtml()]];
      if (st.t === 'tl') return tlParts();
      if (st.t === 'end') return [['end', endHtml()]];
      return [['me', meHtml()], ['wait', waitHtml('Atnaujink puslapį', 'Didžiajame ekrane – naujesnė žaidimo versija.', true)], ['out', '<div class="row">' + btn('fresh', 'Atnaujinti', 'pri big') + '</div>']]; // būsena, kurios šis puslapis nepažįsta
    }
    /* Perpiešiamos tik pasikeitusios dalys; grąžina, kurios */
    function paint(l) {
      var keys = function (x) { return x.map(function (p) { return p[0]; }).join(); }, ch = {};
      if (keys(l) !== keys(painted)) {
        root.innerHTML = l.map(function (p) { ch[p[0]] = 1; return '<div class="p-' + p[0] + '">' + p[1] + '</div>'; }).join('');
      } else l.forEach(function (p, i) { if (p[1] !== painted[i][1]) { root.children[i].innerHTML = p[1]; ch[p[0]] = 1; } });
      painted = l;
      return ch;
    }
    function draw() {
      if (!root) return;
      clearInterval(cd); cd = null;
      var kind = view === 'live' && st ? st.t : view, from = kind === 'tl' && (HK.$('.tl-ghost:not(.chg)', root) || HK.$('.tm-play, .pj-lis .vin', root)), r = dropAt || (from && from.getBoundingClientRect());
      dropAt = null;
      var ch = paint(parts()), box = HK.$('#pj-ani2');
      D.redrawn();
      root.parentNode.className = 'game pj at-' + kind;
      paintNet();
      if (ch.nm) mountName(HK.$('#pj-nm', root));
      if (box && kind === 'lobby') HK.modalClose(); // laukiamajame tie patys laukai – pačiame ekrane
      else if (box && aniNow !== aniHtml()) box.innerHTML = aniNow = aniHtml();
      if (kind === 'q') {
        if (ch.opts && HK.$('#pj-yr', root)) {
          HK.$('#pj-yr', root).value = year().v; HK.$('#pj-y', root).textContent = year().v;
          HK.$('#pj-yr', root).addEventListener('input', function () { setYear(+this.value); });
        }
        if (!st.free) { cd = setInterval(tickQ, 100); tickQ(); }
      } else if (kind === 'snip') {
        HK.spinSet(root, !!st.on);
        if (ch.find && HK.$('#pj-f', root)) mountFind();
        if (!st.free) { cd = setInterval(tickQ, 100); tickQ(); } // didžiajame ekrane – dar ankstesnis puslapis, su laiku
      } else if (kind === 'tl') {
        look();
        HK.spinSet(root, !!st.playing);
        if (ch.line && st.ph === 'play' && st.pos == null && once('dl' + tlId())) HK.tlDeal(root, false); // nauja kortelė – iš kaladės
        if (st.ph === 'done' && once('cb' + tlId())) HK.coinBack(root, (st.chs || []).filter(function (c) { return c.back; }).map(function (c) { return [c.id, c.id === me.id ? '.tl-stat' : '.tl-back']; }));
        var gh = HK.$('.tl-ghost:not(.chg)', root), at = gh ? tlId() + '.' + gh.getAttribute('data-k') : '';
        if (at !== laid) { if (gh) { if (st.who !== me.id) show(gh); HK.tlFly(gh, r); } laid = at; } // padėta kortelė atskrenda į savo vietą
        HK.$$('.pj-lis .vin', root).forEach(function (v) { v.classList.toggle('on', !!st.playing); });
        if (deadline) { cd = setInterval(tickTl, 250); tickTl(); }
        if (ch.mus && HK.$('#pj-gt', root)) {
          var g = guessDraft[st.id] || (guessDraft[st.id] = {t: '', a: ''});
          HK.$('#pj-gt', root).value = g.t; HK.$('#pj-ga', root).value = g.a;
          HK.mountGuess(root, 'pj', g, guessChanged); paintG();
          if (gFocus) HK.focus(HK.$('#pj-gt', root));
          gFocus = false;
        }
      }
      if (!HK.$('#pj-f', root)) typing();
      if (ch.form && !HK.isTouch) HK.focus(HK.$(code.length === 4 ? '#pj-name' : '#pj-code', root));
      HK.undoBtn();
    }
    function look() { // naujas ėjimas ir rezultatas – nuo viršaus, o iššūkio metu matyti padėta kortelė
      if (!once('l' + tlId() + st.ph)) return;
      var g = st.who !== me.id && HK.$('.tl-ghost', root);
      if (st.ph === 'play' || st.ph === 'done') window.scrollTo(0, 0);
      else if (g) show(g);
    }
    function show(el) { // ilgoje juostoje pavažiuoja iki kito žaidėjo padėtos kortelės; vieta – iš išdėstymo (offsetTop), nes skrendanti kortelė nupiešta dar ne ten
      var y = 0, h = el.offsetHeight, e = el, low = window.innerHeight - (HK.$('.p-bar', root).offsetHeight || 120) - 8; // 120 – mygtukai, kurie tuoj atsiras apačioje
      while (e) { y += e.offsetTop; e = e.offsetParent; }
      if (y - window.pageYOffset < 70 || y + h - window.pageYOffset > low) window.scrollTo(0, Math.max(0, y + h / 2 - (70 + low) / 2));
    }
    function tickTl() {
      var el = root && HK.$('#pj-left', root);
      if (el) el.textContent = String(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }
    function tickQ() {
      var dur = st.dur || 15, left = deadline ? Math.max(0, (deadline - Date.now()) / 1000) : dur, b = HK.$('#pj-bar', root), s = HK.$('#pj-sec', root);
      if (b) b.style.width = Math.min(100, left / dur * 100) + '%';
      if (s) { s.textContent = String(Math.ceil(Math.min(dur, left))); s.className = left <= 5 ? 'low' : ''; }
      if (st.k === 'year' && left < 0.8 && years[st.id] && years[st.id].t) answer(years[st.id].v); // laikas baigiasi – siunčiami parinkti metai
    }

    return {
      title: 'Kova telefonais',
      render: function () { return '<section class="game pj"><div id="pj"></div><p class="pj-net" id="pj-net" role="status" hidden></p></section>'; },
      mount: function (v) {
        root = HK.$('#pj', v); painted = []; D.on(root);
        if (window.visualViewport) { window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); } // atsidarė ar užsidarė klaviatūra
        document.body.classList.add('toast-top'); // mygtukai apačioje – pranešimas jų neuždengia
        if (pj && view === 'joining' && !me) { draw(); join(pj.name, pj); return; } // grįžtam į tą patį kambarį
        draw();
      },
      unmount: function () {
        alive = false; root = null; D.off();
        document.body.classList.remove('typing');
        if (window.visualViewport) { window.visualViewport.removeEventListener('resize', fit); window.visualViewport.removeEventListener('scroll', fit); }
        clearInterval(cd); clearInterval(pendT); clearTimeout(retryT); clearTimeout(gTimer); clearTimeout(wasT);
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
        edit: edit,
        ani: function (el) { var k = el.getAttribute('data-k'); if (k !== me.animal) { HK.sfx('pop'); buzz(15); save({animal: k}); } },
        ans: function (el) { answer(+el.getAttribute('data-i')); },
        sx: pass, sr: replay, fx: wipe,
        ym: function (el) { setYear(year().v + +el.getAttribute('data-d')); },
        yok: function () { answer(year().v); },
        see: function (el) { see = {key: tlId() + st.ph, id: el.getAttribute('data-id')}; HK.sfx('tap'); draw(); },
        tlk: function (el) { if (st && st.t === 'tl') { if (st.ph === 'pick') say('tlc', +el.getAttribute('data-i')); else say('tlp', +el.getAttribute('data-i'), true); } },
        tlseen: wasSeen, tla: function () { say('tla'); }, tls: function () { say('tls'); }, tlx: function () { say('tlx'); }, tln: function () { say('tln'); },
        tlg: function () { say('tlg'); }, tlnx: function () { say('tlnx'); }, tlv: spin,
        tlgo: function () { // „Žinau dainą“ – atsidaro du laukai (pavadinimas ir atlikėjas), iškart su klaviatūra
          if (!st || st.t !== 'tl' || st.ph === 'done' || !st.hide || st.who !== me.id) return;
          guessOpen[st.id] = gFocus = true; HK.sfx('tap'); draw();
        },
        tlhelp: function () { HK.tlHelp({solo: false, hide: !!(st && st.hide), phone: true}); },
        leave: function () { this.back(); }, fresh: N.refresh,
        again: function () { code = view === 'kicked' ? code : ''; err = ''; view = 'form'; draw(); },
        home: function () { HK.go('home'); }
      },
      // „Atgal“ – tik savo ėjimo veiksmams (kol neprasidėjo kito eilė); didysis ekranas atšaukia bet kurį
      undo: {n: function () { return view === 'live' && st && st.t === 'tl' && st.who === me.id && st.ph !== 'wait' ? (st.undo ? 1 : 0) : -1; }, go: function () { say('tlu', null, true); }},
      key: function (e, typing) {
        if (view === 'form' && typing && e.key === 'Enter') { this.acts.join.call(this); return true; }
        if (view === 'live' && st && st.t === 'q' && !typing && !HK.modalClose) {
          if (st.k === 'year') {
            var d = {ArrowLeft: -1, ArrowRight: 1}[e.key];
            if (d) setYear(year().v + d);
            return !!d;
          }
          var k = ['1', '2', '3', '4'].indexOf(e.key);
          if (k < 0) k = ['a', 'b', 'c', 'd'].indexOf(String(e.key).toLowerCase());
          if (k >= 0 && k < st.o.length) { answer(k); return true; }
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
