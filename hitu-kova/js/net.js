/* Hitų kova – ryšys su kambarių serveriu (server/rooms.py): bendra didžiojo ekrano (party.js) ir telefono (phone.js) dalis.
 *
 * Kaip veikia. Naršyklė klausia serverio „kas naujo?“ (long polling). Serveris atsako tą pačią akimirką, kai kas nors atsitinka,
 * arba po 4 s – „nieko“, ir tada klausiam vėl. Kiekviename klausime pasakom, ką jau turim (e, v, last, rn), todėl niekas nedingsta:
 * ką praleidom, atkeliauja su kitu atsakymu.
 *
 * Kodėl ne nuolatinis srautas (EventSource), kaip buvo iki tol: tokia jungtis gali nutrūkti TYLIAI. Telefonas užmiega arba trūkteli
 * „Wi-Fi“, o naršyklė ir serveris dar mano, kad ji gyva – žinutės dingsta, klaidos nėra, ir žaidimas sustingsta iki perkrovimo.
 * Dabar neatsakytas klausimas po kelių sekundžių užduodamas iš naujo, todėl ryšys susitvarko pats.
 *
 * Paspaudimai (telefonas) siunčiami, kol serveris patvirtina gavęs. Kartojant siunčiamas tas pats numeris (mid), todėl
 * tas pats paspaudimas niekada neįvykdomas du kartus. Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var N = HK.net = {};
  var WAIT = 4;             // s: tiek serveris laiko klausimą atidarytą, kai naujienų nėra (ne daugiau nei WAIT faile server/rooms.py)
  var SLOW = [3, 4, 8];     // s: kiek dar laukiam atsakymo. Pirma – trumpai (gal jungtis mirusi), o nepavykus – ilgiau (gal ryšys tik lėtas)
  var TAB = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); // šis puslapis (perkrovus – kitas)

  /* ---------- Viena užklausa ---------- */
  // XMLHttpRequest, o ne fetch – veikia ir senose naršyklėse
  function ask(path, body, ms, ok, bad) {
    var x = new XMLHttpRequest();
    x.open(body ? 'POST' : 'GET', path, true);
    x.timeout = ms;
    if (body) x.setRequestHeader('Content-Type', 'application/json');
    x.onload = function () {
      var d = null;
      try { d = JSON.parse(x.responseText); } catch (e) { d = null; }
      if (x.status >= 200 && x.status < 300 && d) ok(d);
      else bad({status: x.status, error: d && d.error ? d.error : 'serveris atsakė klaida ' + x.status, d: d || {}});
    };
    x.onerror = x.ontimeout = function () { bad({status: 0, error: 'nėra ryšio su serveriu', d: {}}); };
    x.send(body ? JSON.stringify(body) : null);
    return {stop: function () { x.onload = x.onerror = x.ontimeout = null; try { x.abort(); } catch (e) { /* */ } }};
  }
  N.api = function (path, body, ms) { return new Promise(function (res, rej) { ask(path, body, ms || 10000, res, rej); }); };
  N.room = function (code, action, body, ms) { return N.api('api/room/' + code + '/' + action, body, ms); };
  N.quiet = function () { /* klaida nesvarbi */ };
  N.tab = TAB;

  /* ---------- Didžiojo ekrano laikrodis telefone ----------
   * Kas pirmesnis, sprendžiama pagal tai, kada PASPAUSTA, o ne kada žinutė atkeliavo: ryšys vienam greitesnis, kitam lėtesnis. Įrenginių
   * laikrodžiai nesutampa, todėl didysis ekranas prie kiekvieno vaizdo prirašo savo laiką (hc), o telefonas pagal jį sužino skirtumą.
   * Žinutės kelionė skirtumą gali tik padidinti, todėl tikriausias yra mažiausias iš paskutinių dviejų minučių.
   * N.clock() – kiek dabar rodo didžiojo ekrano laikrodis (undefined – dar nežinoma). Pats telefono laikas imamas iš performance.now():
   * jis nešokinėja, kai telefonas pasitaiso valandas */
  var gaps = [], gapsOf = '';
  function here() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function learn(s, age) {
    var now = here();
    if (!s.hc) return; // ekrane – senesnis puslapis
    if (gapsOf !== s.h) { gapsOf = s.h; gaps = []; } // kitas ekranas – kitas laikrodis
    gaps = gaps.filter(function (g) { return now - g[0] < 120000; });
    gaps.push([now, now - age * 1000 - s.hc]);
  }
  N.clock = function () { return gaps.length ? Math.round(here() - Math.min.apply(null, gaps.map(function (g) { return g[1]; }))) : undefined; };

  /* ---------- Puslapio versija ----------
   * deploy.sh prie nuorodų prirašo ?v=<versija> (kitur jos nėra – tada ''). Kambarys gyvena ilgai, todėl po atnaujinimo telefone gali
   * likti atidarytas senas puslapis: jis nepažįsta naujų žaidimų. Todėl didysis ekranas pasako savo versiją, o telefonas pagal ją atsinaujina.
   * N.latest(fn) – kokia versija dabar guli serveryje ('' – nežinia); N.refresh() – atidaryti ją (naujas adresas, kad naršyklė neimtų senos kopijos) */
  N.VER = (/[?&]v=([\w.-]+)/.exec((document.querySelector('script[src*="js/net.js"]') || {}).src || '') || [])[1] || '';
  N.latest = function (fn) {
    var x = new XMLHttpRequest();
    x.open('GET', location.pathname + '?n=' + Date.now(), true);
    x.timeout = 6000;
    x.onload = function () { fn((x.status === 200 && /js\/net\.js\?v=([\w.-]+)/.exec(x.responseText) || [])[1] || ''); };
    x.onerror = x.ontimeout = function () { fn(''); };
    x.send();
  };
  N.refresh = function () { location.replace(location.pathname + '?n=' + Date.now()); };
  function weak(e) { return e.status === 0 || e.status === 429 || e.status >= 500; } // laikina bėda – bandom dar; kitos klaidos – serverio „ne“

  /* ---------- Ryšys su vienu kambariu ----------
   * o: room, id, key – kas mes; host – ar tai didysis ekranas; last, e, sv – nuo kurio paspaudimo tęsti (perkrovus didįjį ekraną)
   *    got(žinios) – {msgs, roster} didžiajam ekranui, {state, age} ir {host} telefonui; fresh – serveris buvo perkrautas
   *    net(ar geras) – kviečiama tik pasikeitus; fail(klaida) – serveris nebeįleidžia (kambario nėra, uždarytas, pašalintas), ryšys baigtas */
  N.link = function (o) {
    var pos = {e: o.e || '', last: o.last || 0, rn: -1, v: -1, host: null}; // ką jau turim
    var x = null, t = null, dead = false, bad = 0, quick = 0, at = 0, wait = 0, okAt = Date.now(), fine = true;
    var out = [], sending = false, sendAt = 0, mids = 0;   // telefono paspaudimai
    var next = null, busy = false, sv = o.sv || 0;         // didžiojo ekrano būsena telefonams
    var url = 'api/room/' + o.room + '/';

    function me(more) { // kas mes ir ką jau turim – kiekvienos užklausos pradžia
      var q = {id: o.id, key: o.key, e: pos.e};
      if (o.host) { q.tab = TAB; q.last = pos.last; q.rn = pos.rn; }
      else { q.v = pos.v; q.host = pos.host; if (document.visibilityState === 'hidden') q.away = true; }
      for (var k in more) q[k] = more[k];
      return q;
    }
    /* Žinios ateina ir su klausimo, ir su siuntimo atsakymu, todėl ta pati gali atkeliauti du kartus – antrą kartą nepriimam */
    function take(r) {
      var n = {}, any = false, fresh = r.e !== pos.e;
      if (fresh) { n.fresh = !!pos.e; pos = {e: r.e, last: 0, rn: -1, v: -1, host: null}; if (n.fresh) sv = 0; }
      if (o.host) {
        if (r.roster && r.rn > pos.rn) { n.roster = r.roster; pos.rn = r.rn; any = true; }
        if (r.msgs) { n.msgs = r.msgs.filter(function (m) { return m.n > pos.last; }); any = any || n.msgs.length > 0; }
        if (r.last > pos.last) pos.last = r.last;
      } else {
        if (r.state && r.v > pos.v) { n.state = r.state; n.age = r.age || 0; learn(n.state, n.age); pos.v = r.v; any = true; }
        if (typeof r.host === 'boolean' && r.host !== pos.host) { pos.host = n.host = r.host; any = true; }
      }
      return any || n.fresh ? n : null;
    }
    function news(n) { if (n && !dead) { try { o.got(n); } catch (e) { console.error(e); } } } // klaida ekrane neturi nutraukti ryšio
    function good() { bad = 0; okAt = Date.now(); look(); }
    function slack() { return SLOW[Math.min(bad, SLOW.length - 1)]; }
    function look() { // blogas ryšys: klausimas nepavyko, o atsakymo nėra jau kurį laiką
      var now = Date.now(), ok = !(bad > 0 && now - okAt > 2500) && now - okAt < (WAIT + SLOW[0]) * 1000 && !(sending && now - sendAt > 4000);
      if (ok !== fine && !dead) { fine = ok; o.net(ok); }
    }
    function refused(e) { if (!dead) { close(); o.fail(e); } }

    /* „Kas naujo?“ – kitą klausimą užduodam iškart gavę atsakymą (ne per laikmatį: paslėptame skirtuke laikmačiai lėti) */
    function go(w) {
      if (dead) return;
      clearTimeout(t); if (x) x.stop();
      at = Date.now(); wait = w;
      x = ask(url + 'poll', me({wait: w}), (w + slack()) * 1000, function (r) {
        x = null;
        var n = null;
        try { n = take(r); } catch (e) { console.error(e); }
        quick = Date.now() - at < 100 ? quick + 1 : 0;
        if (quick > 12) t = setTimeout(function () { go(WAIT); }, 400); else go(WAIT); // apsauga: jei dėl klaidos atsakoma be paliovos
        good(); news(n);
      }, function (e) {
        x = null;
        if (!weak(e)) { refused(e); return; }
        bad++; look();
        t = setTimeout(function () { go(0); }, Math.min(3000, 200 * Math.pow(2, bad))); // 0 – atsakyti iškart: greitai sužinom, ar ryšys grįžo
      });
    }

    /* TELEFONAS: paspaudimas. done(klaida, numeris): numerį didysis ekranas grąžina būsenoje (last) – tada aišku, kad jis įvykdytas */
    function press(data, done) {
      out.push({mid: TAB + '-' + (++mids), data: data, done: done, at: Date.now()});
      flush();
    }
    function flush() {
      if (dead || sending || !out.length) return;
      var m = out[0];
      sending = true; sendAt = sendAt || Date.now();
      ask(url + 'send', me({mid: m.mid, data: m.data}), (1 + slack()) * 1000, function (r) {
        sending = false; sendAt = 0; out.shift();
        var n = take(r);
        good(); if (m.done) m.done(null, r.n);
        news(n); flush();
      }, function (e) {
        sending = false;
        if (e.status !== 429 && weak(e) && Date.now() - m.at < 25000) { bad++; look(); setTimeout(flush, 600); return; } // kartojam
        sendAt = 0;
        if (e.status === 403 || e.status === 404) { refused(e); return; } // serveris buvo perkrautas ir mūsų dar nežino: grįžęs į kambarį telefonas paspaudimą išsiųs iš naujo
        out.shift();
        if (m.done) m.done(e);
        if (weak(e)) flush(); else refused(e);
      });
    }

    /* DIDYSIS EKRANAS: visas telefonų vaizdas. Siunčiam po vieną; kol siunčiam, lieka tik naujausias */
    function show(state) { next = state; pump(); }
    function pump() {
      if (dead || busy || !next) return;
      var s = next;
      next = null; busy = true; sendAt = sendAt || Date.now(); sending = true;
      s.hc = Date.now(); // išsiuntimo laikas – žr. N.clock
      ask(url + 'send', me({sv: ++sv, data: s}), (1 + slack()) * 1000, function (r) {
        busy = sending = false; sendAt = 0;
        var n = take(r);
        good(); news(n); pump();
      }, function (e) {
        busy = false;
        if (e.status === 400 || e.status === 413) { sending = false; sendAt = 0; console.error('Telefonų vaizdas neišsiųstas:', e.error); return; }
        if (!next) next = s;
        if (weak(e)) { bad++; look(); setTimeout(pump, 700); } else refused(e);
      });
    }

    /* Puslapis vėl matomas (telefonas atrakintas, grįžta iš kitos programėlės) arba vėl yra internetas – klausiam iškart.
       Paslėpus pasakom serveriui, kad žaidėjas trumpam išėjo: vieta ir eilė lieka jo. */
    function onVis() {
      if (document.visibilityState !== 'hidden') { slept(); if (!o.host || Date.now() - at > 1000) go(0); return; }
      if (!o.host) bye();
    }
    function bye() { if (!dead) try { navigator.sendBeacon(url + 'poll', JSON.stringify({id: o.id, key: o.key, tab: TAB, wait: 0, away: true})); } catch (e) { /* */ } }
    function onShow(e) { if (e.persisted || Date.now() - at > (WAIT + 3) * 1000) go(0); }
    function onLine() { go(0); flush(); pump(); }
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', bye); window.addEventListener('pageshow', onShow); window.addEventListener('focus', onShow); window.addEventListener('online', onLine);
    /* Sargas: ar klausimas tikrai laukia atsakymo. Po ilgo miego naršyklė užklausą kartais pamiršta – tada klausiam iš naujo */
    var tickAt = Date.now();
    function slept() { okAt = Math.max(okAt, Date.now() - 1000); } // ką tik atsibudom – dar ne laikas skelbti, kad ryšys dingo
    var watch = setInterval(function () {
      var now = Date.now();
      if (now - tickAt > 4000) slept();
      tickAt = now;
      if (now - at > (x ? wait + 10 : 6) * 1000) go(0);
      look();
    }, 1000);

    function close() {
      dead = true;
      clearTimeout(t); clearInterval(watch);
      if (x) { x.stop(); x = null; }
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', onShow); window.removeEventListener('focus', onShow); window.removeEventListener('online', onLine);
    }
    go(0);
    return {press: press, show: show, close: close, now: function () { go(0); }, at: function () { return {e: pos.e, last: pos.last}; }, ok: function () { return fine; }};
  };

  /* ---------- Smulkmenos abiem pusėms ---------- */
  /* sessionStorage – kiekvienam naršyklės skirtukui atskirai; išlieka perkrovus puslapį */
  N.ss = {
    get: function (k) { try { var v = window.sessionStorage.getItem('hk.' + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set: function (k, v) {
      try { if (v == null) window.sessionStorage.removeItem('hk.' + k); else window.sessionStorage.setItem('hk.' + k, JSON.stringify(v)); } catch (e) { /* */ }
    }
  };
  /* Ekranas neužgęsta, kol žaidžiama (jei naršyklė leidžia) */
  var wanted = false, lockNow = null, asking = false;
  N.awake = function (on) {
    wanted = on;
    try {
      if (on && !lockNow && !asking && navigator.wakeLock && document.visibilityState === 'visible') {
        asking = true;
        navigator.wakeLock.request('screen').then(function (l) {
          asking = false;
          if (!wanted) { l.release(); return; }
          lockNow = l;
          l.addEventListener('release', function () { lockNow = null; });
        }, function () { asking = false; });
      } else if (!on && lockNow) { lockNow.release(); lockNow = null; }
    } catch (e) { asking = false; }
  };
  document.addEventListener('visibilitychange', function () { if (wanted && document.visibilityState === 'visible') N.awake(true); });
  N.buzz = function (p) { // naršyklės leidžia vibruoti tik žmogui jau palietus puslapį
    try {
      var ua = navigator.userActivation;
      if (navigator.vibrate && (!ua || ua.hasBeenActive)) navigator.vibrate(p);
    } catch (e) { /* */ }
  };
  N.cap = function (s) { s = String(s || 'Klaida'); return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.'); };
  N.codeOf = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };
  /* Telefono vieta kambaryje: prisimenama 12 val. po paskutinės žinios (o ar kambarys dar yra, pasako serveris) */
  N.seat = function () {
    var j = HK.store.get('pj', null);
    return j && j.room && j.id && j.key && Date.now() - (j.t || 0) < 12 * 3600 * 1000 ? j : null;
  };
})(window.HK);
