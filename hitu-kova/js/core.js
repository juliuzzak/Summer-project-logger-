/* Hitų kova – bendri įrankiai: pagalbinės funkcijos, saugykla, garsai, navigacija, ekranų valdymas.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';

  /* ---------- DOM ---------- */
  HK.$ = function (s, r) { return (r || document).querySelector(s); };
  HK.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  HK.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
    });
  };

  /* ---------- Atsitiktinumas ---------- */
  HK.rng = function (seed) { // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  HK.hash = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  HK.shuffle = function (arr, rnd) {
    rnd = rnd || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  HK.pick = function (arr, rnd) { return arr[Math.floor((rnd || Math.random)() * arr.length)]; };

  /* ---------- Tekstas ---------- */
  HK.norm = function (s) {
    s = String(s || '').toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s.replace(/&/g, ' ir ').replace(/[^a-z0-9]+/g, ' ').trim();
  };
  HK.plural = function (n, one, few, many) { // lietuviškos daugiskaitos formos
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n100 < 10 || n10 >= 2 && n100 >= 20) return few;
    return many;
  };
  HK.pts = function (n) { return n + ' ' + HK.plural(n, 'taškas', 'taškai', 'taškų'); };

  /* ---------- Datos (vietinis laikas, ne UTC) ---------- */
  HK.today = function (d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  };
  HK.DAILY_START = new Date(2026, 11, 18); // pirmoji dienos daina
  HK.dayNumber = function (d) {
    d = d || new Date();
    var a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((a - HK.DAILY_START) / 86400000) + 1;
  };

  /* ---------- Saugykla (vienoje naršyklėje; gali neveikti) ---------- */
  var mem = {};
  HK.store = {
    get: function (k, def) {
      try {
        var v = window.localStorage.getItem('hk.' + k);
        if (v != null) return JSON.parse(v);
      } catch (e) { if (k in mem) return mem[k]; }
      return k in mem ? mem[k] : def;
    },
    set: function (k, v) {
      mem[k] = v;
      try { window.localStorage.setItem('hk.' + k, JSON.stringify(v)); } catch (e) { /* tik atmintyje */ }
    }
  };
  HK.settings = HK.store.get('settings', {sfx: true, big: false, genres: false});

  /* ---------- Nebaigtas žaidimas ----------
   * Kad uždarius ar perkrovus puslapį niekas nedingtų: po kiekvieno veiksmo žaidimas pasako HK.session.touch(), ir jo būsena
   * (ekrano funkcija pack() – paprastas objektas, dainos tik pagal id) įrašoma į localStorage. Saugomas vienas, paskutinis žaidimas.
   * Perkrovus skirtuką arba grįžus per 2 minutes žaidimas tęsiasi iš karto, vėliau (iki paros) – pradžios ekrano mygtuku „Tęsti“.
   * Kova telefonais – beveik 3 val.: tiek serveris laiko kambarį, kai didžiojo ekrano nėra (HOST_GONE faile server/rooms.py). */
  var SES = 2, SOON = 2 * 60000, DAY = 24 * 3600000, ROOM = 179 * 60000, game = null;
  function liveId(id) { // šiame skirtuke žaidžiamo žaidimo id (sessionStorage išlieka perkrovus, bet ne uždarius)
    try {
      var ss = window.sessionStorage;
      if (id === undefined) return ss.getItem('hk.live');
      if (id) ss.setItem('hk.live', id); else ss.removeItem('hk.live');
    } catch (e) { /* */ }
    return null;
  }
  HK.session = {
    /* scr.ses = {m: žaidimas, c: jo nustatymai, id, n: kelintas įrašas} – priskiria HK.start; ekranai be ses (ar be pack) nesaugomi */
    tag: function (scr, mode, cfg, old) { scr.ses = {m: mode, c: cfg, id: old ? old.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 7), n: old ? old.n : 0}; },
    use: function (scr) { game = scr.ses && scr.pack ? scr : null; },
    on: function () { return !!(game && game.pack()); },
    touch: function (away) { // away === 1: puslapis slepiamas ar uždaromas – tada neperrašom naujesnio žaidimo iš kito skirtuko
      var st = game && game.pack(), o = game && game.ses, g;
      if (!st) return;
      if (away === 1) { g = HK.store.get('game', null); if (!g || g.id !== o.id || g.n > o.n) return; }
      else o.n++;
      HK.store.set('game', {v: SES, id: o.id, n: o.n, m: o.m, c: o.c, s: st, i: game.info ? game.info() : null, t: Date.now(), x: away === 1 ? 1 : 0});
      liveId(o.id);
    },
    off: function () { HK.session.touch(); game = null; liveId(''); }, // išeita iš žaidimo – jis lieka, galima tęsti
    clear: function () { // sužaista iki galo arba atsisakyta (kito skirtuko žaidimo neliečiam)
      var g = HK.store.get('game', null);
      if (!game || !game.ses || !g || g.id === game.ses.id) HK.store.set('game', null);
      game = null; liveId('');
    },
    get: function () {
      var g = HK.store.get('game', null);
      if (!g || g.v !== SES || !g.s || !HK.modeInfo(g.m)) return null;
      var age = Date.now() - g.t;
      return age > -60000 && age < (g.m === 'phones' ? ROOM : DAY) ? g : null;
    },
    soon: function (g) { return g.id === liveId() || (g.x === 1 && Date.now() - g.t < SOON); } // ar tęsti iš karto, nieko nespaudus
  };
  window.addEventListener('pagehide', function () { HK.session.touch(1); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') HK.session.touch(1); });

  /* ---------- Dainos ---------- */
  HK.byId = {};
  HK.SONGS.forEach(function (s) { HK.byId[s.id] = s; });
  /* Išsaugojimui: dainų sąrašas ↔ id sąrašas (jei daina iš duomenų dingo – praleidžiama); slim/fat – objektas, kurio laukas k yra daina */
  HK.ids = function (list) { return list.map(function (s) { return s.id; }); };
  HK.songsOf = function (ids) { return (ids || []).map(function (k) { return HK.byId[k]; }).filter(Boolean); };
  HK.slim = function (o, k) { var c = {}; for (var x in o) c[x] = o[x]; c[k] = o[k] ? o[k].id : null; return c; };
  HK.fat = function (o, k) { var c = {}; for (var x in o) c[x] = o[x]; c[k] = (o[k] && HK.byId[o[k]]) || null; return c; };
  HK.exactYear = function (s) { return s.y != null && !s.ya; };
  /* Amžiaus etiketės („XXI a.“, „XX a.“) žaidime nerodomos – jos nieko nepasako. Tokios dainos be metų rodomos be laikotarpio,
     o dec lieka tik paketams „Iki 2000“ / „Po 2000“ (HK.era). */
  var CENTURY = {'XXI a.': 1, 'XX a.': 1};
  HK.periodLabel = function (s) { return s.dec && !CENTURY[s.dec] ? s.dec : ''; };
  HK.yearLabel = function (s) {
    if (s.y == null) return HK.periodLabel(s);
    return (s.ya ? 'apie ' : '') + s.y + ' m.';
  };
  HK.decade = function (s) {
    if (s.y == null) return HK.periodLabel(s);
    var d = Math.floor(s.y / 10) * 10;
    return d + '-ieji';
  };
  /* metai paketams „Iki 2000“ / „Po 2000“ ir rikiavimui: kai tikslių metų nėra – pagal laikotarpio etiketę;
     null – laikotarpis nežinomas (daina nepatenka nė į vieną iš šių dviejų paketų) */
  var ERA = {'Klasika': 1980, 'XX a.': 1990, '1990-ieji': 1995, '2000-ieji': 2005, '2010-ieji': 2015, '2020-ieji': 2025, 'XXI a.': 2010};
  HK.era = function (s) {
    if (s.y != null) return s.y;
    return ERA[s.dec] || null;
  };

  /* ---------- Plokštelė ----------
   * Viena SVG plokštelė visam žaidimui: pradžios ekrane, spėjant ir grotuve. Sukam CSS transformacija – naršyklė ją suka
   * vaizdo plokštės (GPU) lygmeniu ir neperpiešia kiekviename kadre (svarbu silpnoms televizorių naršyklėms).
   * Be id ir clipPath, kad kelios plokštelės viename puslapyje viena kitai netrukdytų. Etiketė – trispalvė,
   * du blizgesio lankai rodo, kad plokštelė sukasi. vinyl(on, klasė) – plokštelė su svirtele (.on – groja). */
  HK.discSvg = function () {
    var grooves = [138, 124, 110, 96, 82].map(function (r) { return '<circle cx="160" cy="160" r="' + r + '" fill="none" stroke="#2a332d" stroke-width="2"/>'; }).join('');
    return '<svg class="disc" viewBox="0 0 320 320" aria-hidden="true" focusable="false"><circle cx="160" cy="160" r="150" fill="#101512"/>' + grooves +
      '<path d="M60 90a120 120 0 0 1 60-45" stroke="#fff" stroke-opacity=".16" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<path d="M260 230a120 120 0 0 1-60 45" stroke="#fff" stroke-opacity=".09" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<circle cx="160" cy="160" r="56" fill="#006A44"/><path d="M107.7 140a56 56 0 0 1 104.6 0z" fill="#FDB913"/>' +
      '<path d="M212.3 180a56 56 0 0 1-104.6 0z" fill="#C1272D"/><circle cx="160" cy="160" r="7" fill="#101512"/></svg>';
  };
  HK.vinyl = function (on, cls) {
    return '<div class="vin' + (cls ? ' ' + cls : '') + (on ? ' on' : '') + '" aria-hidden="true">' + HK.discSvg() +
      '<svg class="arm" viewBox="0 0 60 200" aria-hidden="true" focusable="false"><circle cx="40" cy="18" r="15" fill="#4a554f"/>' +
      '<circle cx="40" cy="18" r="6" fill="#d9e0dc"/><path d="M40 18v112l-16 38" stroke="#d9e0dc" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="10" y="160" width="24" height="20" rx="4" fill="#4a554f" transform="rotate(24 22 170)"/></svg></div>';
  };
  /* Žaidimo svetainė, kurioje dainos skamba (claude.ai to neleidžia) */
  HK.SITE = 'https://muzikinis-zaidimas.getlumous.com/';

  /* ---------- Dainų paketai (vietoj sunkumo lygių) ---------- */
  HK.packOf = function (k) {
    for (var i = 0; i < (HK.PACKS || []).length; i++) if (HK.PACKS[i].k === k) return HK.PACKS[i];
    return null;
  };
  /* daina pažymėta „solo“ paketu (pvz. kalėdinė): patenka į tą paketą ir į „Visas dainas“, bet ne į „Po 2000“ ir pan. */
  function onlySolo(s) {
    return (s.p || []).some(function (k) { var P = HK.packOf(k); return !!(P && P.solo); });
  }
  function inPack(s, k) {
    var P = HK.packOf(k);
    if (!P || (!P.solo && onlySolo(s))) return false;
    return !!P.test(s);
  }
  /* tik egzistuojantys paketai; nežinomi raktai (pvz. iš senų nustatymų) praleidžiami */
  HK.packKeys = function (packs) {
    return (Array.isArray(packs) ? packs : []).filter(function (k, i, a) { return HK.packOf(k) && a.indexOf(k) === i; });
  };
  /* dainos iš pasirinktų paketų (sąjunga); tuščias sąrašas – visos dainos, ir kalėdinės („visos – tai visos“) */
  HK.pool = function (packs, extra) {
    var ks = HK.packKeys(packs);
    var list = HK.SONGS.filter(function (s) {
      return ks.length ? ks.some(function (k) { return inPack(s, k); }) : true;
    });
    if (extra) list = list.concat(extra);
    return list;
  };
  /* iš kur imti klaidingus variantus: visos dainos sumaišytos. Kalėdinei (solo) dainai pirmiau siūlomos tos pačios rūšies dainos,
     kad teisingas atsakymas neišsiskirtų; įprastame žaidime solo paketų dainos tarp variantų nerodomos. */
  HK.decoys = function (s, rnd) {
    var list = HK.shuffle(HK.SONGS, rnd), tags = s.p || [];
    if (!onlySolo(s)) return list.filter(function (o) { return !onlySolo(o); });
    var same = function (o) { return (o.p || []).some(function (k) { return tags.indexOf(k) >= 0; }); };
    return list.filter(same).concat(list.filter(function (o) { return !same(o); }));
  };
  HK.packLabel = function (packs) {
    var ks = HK.packKeys(packs);
    return ks.length ? ks.map(function (k) { return HK.packOf(k).name; }).join(' + ') : 'Visos dainos';
  };

  /* ---------- Faktai ---------- */
  /* pagrindinis faktas, papildomi ir bendri atlikėjo faktai; daina be faktų – tuščias sąrašas */
  HK.facts = function (s) {
    if (!s || s.custom) return [];
    var out = [];
    if (s.f) out.push(s.f);
    (s.fx || []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    ((HK.AFX || {})[s.a] || []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  };
  /* vienas faktas: pirmiau tas, kurio seniausiai nematei; except – jau parodyti */
  HK.fact = function (s, rnd, except) {
    var list = HK.facts(s).filter(function (x) { return !except || except.indexOf(x) < 0; });
    if (!list.length) return '';
    var x = HK.fresh(list, factKey, rnd)[0];
    HK.saw(factKey(x));
    return x;
  };
  function factKey(x) { return 'f' + HK.hash(x); }

  /* Užuominos iš pačių duomenų, kai faktų mažai: atlikėjo ir dainos albumas, Eurovizija, grupė, nariai, kita daina. Grąžina iki dviejų
     skirtingų eilučių, pirma – mažiau išduodančią; eilutės, kurioje minimas atlikėjas ar pavadinimas arba tai, kas jau faktuose, nebūna. */
  var BY = null;
  function people(s) { var p = artistParts(s.a); return p.length ? p : [HK.norm(s.a)].filter(Boolean); } // „L+“ – vienos raidės vardas
  function ofArtist(n) { // n – vardas iš people(): visos jo dainos (ir duetai) ir eilutė iš HK.ART
    if (!BY) {
      BY = {};
      HK.SONGS.forEach(function (s) { people(s).forEach(function (p) { (BY[p] = BY[p] || {l: []}).l.push(s); }); });
      Object.keys(HK.ART || {}).forEach(function (k) { var p = HK.norm(k); (BY[p] = BY[p] || {l: []}).art = HK.ART[k]; });
    }
    return BY[n] || {l: []};
  }
  HK.listed = function (l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' ir ' + l[l.length - 1] : l.join(''); }; // „A, B ir C“
  function quoted(x) { return '„' + x + '“'; }
  HK.notes = function (s, rnd) {
    if (!s || s.custom) return [];
    rnd = rnd || Math.random;
    var names = people(s), many = names.length > 1, who = many ? 'Vieno iš atlikėjų ' : 'Atlikėjo ', t = HK.norm(s.t), all = [], used = {};
    var said = ' ' + HK.norm(HK.facts(s).join(' ')) + ' ';
    function known(x) { return said.indexOf(' ' + HK.norm(x) + ' ') >= 0; }
    function tells(x) { // ar tekstas išduoda dainą (trumpi vardai – tik kaip atskiri žodžiai)
      x = ' ' + HK.norm(x) + ' ';
      return names.concat(t).some(function (w) { return w && x.indexOf(w.length > 3 ? w : ' ' + w + ' ') >= 0; });
    }
    function title(x) { var n = HK.norm(x); return n && !known(x) && !tells(x) && !(n.length > 3 && t.indexOf(n) >= 0); } // kito kūrinio pavadinimas, nepanašus į dainos
    function add(k, x) { if (x && !tells(x)) all.push({k: k, x: x}); }
    if (s.alb && title(s.alb)) add(3, 'Iš albumo ' + quoted(s.alb));
    names.forEach(function (n) {
      var A = ofArtist(n), art = A.art || {}, tag = (s.p || []).join();
      var al = (art.al || []).filter(function (x) { return title(x) && HK.norm(x) !== HK.norm(s.alb); });
      if (al.length) add(1, who + 'albumas – ' + quoted(HK.pick(al, rnd)));
      var ev = s.ev || said.indexOf('eurovizij') >= 0 ? [] : A.l.filter(function (o) { return o.ev && o.ev[1] !== 'X'; }).map(function (o) { return o.ev[0]; }).sort();
      if (ev.length) add(2, (many ? 'Vienas iš atlikėjų Lietuvai Eurovizijoje atstovavo ' : 'Eurovizijoje Lietuvai atstovavo ') + HK.listed(ev) + ' m.');
      var gr = (art.p || []).filter(function (x) { return !known(x); });
      if (gr.length) add(4, who + (gr.length > 1 ? 'grupės – ' : 'grupė – ') + HK.listed(gr.map(quoted)));
      if (art.m) add(5, (many ? 'Tarp atlikėjų – ' : 'Grupėje – ') + HK.listed(art.m.slice(0, 3)));
      var more = A.l.filter(function (o) { return o !== s && (o.p || []).join() === tag && title(o.t); }).sort(function (a, b) { return (b.pv || 0) - (a.pv || 0); }).slice(0, 3);
      if (more.length) add(6, (many ? 'Vieno iš atlikėjų kita daina – ' : 'Kita atlikėjo daina – ') + quoted(HK.pick(more, rnd).t));
    });
    return HK.shuffle(all, rnd).filter(function (o) { return used[o.k] ? false : (used[o.k] = 1); }).slice(0, 2)
      .sort(function (a, b) { return a.k - b.k; }).map(function (o) { return o.x; });
  };
  HK.artNames = function (s) { // grupės nariai ir kitos atlikėjo grupės – dainų sąrašo paieškai
    return people(s).map(function (n) { var a = ofArtist(n).art || {}; return (a.m || []).concat(a.p || []).join(' '); }).join(' ');
  };

  /* ---------- Kas neseniai rodyta (kad dainos ir klausimai nesikartotų iš eilės) ---------- */
  var seen = HK.store.get('seen', {}), seenT = null;
  if (!seen || typeof seen !== 'object') seen = {};
  HK.saw = function (key) {
    seen[key] = Date.now();
    if (seenT) return;
    seenT = setTimeout(function () {
      seenT = null;
      var ks = Object.keys(seen);
      if (ks.length > 600) { // saugoma tik 500 naujausių įrašų
        ks.sort(function (a, b) { return seen[a] - seen[b]; });
        ks.slice(0, ks.length - 500).forEach(function (k) { delete seen[k]; });
      }
      HK.store.set('seen', seen);
    }, 400);
  };
  /* sąrašas tvarka „nematyti – pirmi, tada seniausiai matyti“; vienodi – atsitiktine tvarka */
  HK.fresh = function (list, keyFn, rnd) {
    rnd = rnd || Math.random;
    return list.map(function (x) { return {x: x, t: seen[keyFn(x)] || 0, r: rnd()}; })
      .sort(function (a, b) { return a.t - b.t || a.r - b.r; })
      .map(function (o) { return o.x; });
  };
  function songKey(s) { return 's' + s.id; }
  HK.freshSongs = function (list, rnd) { return HK.fresh(list, songKey, rnd); };
  HK.sawSong = function (s) { if (s && s.id) HK.saw(songKey(s)); };
  HK.songSeen = function (s) { return seen[songKey(s)] || 0; }; // kada daina paskutinį kartą skambėjo (0 – dar niekada)
  /* Laiko juostos kaladė – kaip tikro „Muzikinio žaidimo“: sumaišoma ir imama iš viršaus. Kas bus, tas bus: gali iškristi ir tie patys,
     ir gretimi metai. Originale iš kiekvienų metų – maždaug po 12 kortelių, o čia 2020–2025 m. dainų – po 60–85. Todėl bet kurie metai
     kaladėje sveria ne daugiau kaip YEAR dainų: kitaip naujos užimtų pusę jos.
     Penkmečio viduje pirmiau eina dar negirdėtos, tarp jų – dažniau žinomesnės. Grąžina sąrašą, iš kurio imama nuo galo (pop). */
  var YEAR = 12;
  HK.mixDeck = function (list, rnd) {
    rnd = rnd || Math.random;
    var yr = {}, part = {}, out = [], box, keys;
    function key(y) { return y < 1980 ? 0 : Math.floor(y / 5); }
    function fame(s) { return 1 + Math.log(1 + (s.pv || 0)) / Math.LN10; } // 1 – mažai kam žinoma, 5 – 10 mln. peržiūrų
    list.forEach(function (s) { var y = yr[s.y] = yr[s.y] || {n: 0, f: 0}; y.n++; y.f += fame(s); });
    Object.keys(yr).forEach(function (y) { var k = key(+y), p = part[k] = part[k] || {n: 0, l: []}; yr[y].n = Math.min(YEAR, yr[y].n); p.n += yr[y].n; });
    list.forEach(function (s) { // r – atsitiktinis eilės numeris; kuo daina sunkesnė (svoris y.n * fame / y.f), tuo dažniau jis mažas
      var y = yr[s.y];
      part[key(s.y)].l.push({s: s, t: HK.songSeen(s), r: -Math.log(1 - rnd()) * y.f / (y.n * fame(s))});
    });
    keys = Object.keys(part);
    keys.forEach(function (k) { part[k].l.sort(function (a, b) { return a.t - b.t || a.r - b.r; }); });
    do { // viena kaladė; kita prasideda tik jai pasibaigus
      box = [];
      keys.forEach(function (k) { for (var i = Math.min(part[k].n, part[k].l.length); i > 0; i--) box.push(k); });
      HK.shuffle(box, rnd).forEach(function (k) { out.push(part[k].l.shift().s); });
    } while (box.length);
    return out.reverse();
  };
  /* Laiko juosta: ar įrašytas pavadinimas ir atlikėjas tinka. Nesvarbu didžiosios raidės, diakritikai, skyryba, skliaustai ir pradžios žodelis („Oi“, „Aš“);
     leidžiama smulki rašybos klaida. Atlikėjas – visas vardas, bet kuris iš kelių („X ir Y“, „X feat. Y“) arba jo pavardė. */
  function lev(a, b) {
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var c = [i];
      for (j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      p = c;
    }
    return p[b.length];
  }
  function near(x, y) {
    if (!x || !y) return false;
    if (x === y) return true;
    var tol = y.length >= 12 ? 2 : y.length >= 5 ? 1 : 0;
    return tol > 0 && Math.abs(x.length - y.length) <= tol && lev(x, y) <= tol;
  }
  function bare(x) { // „Oi, nebus vedybų“ = „Nebus vedybų“, „Aš laukiu tavo laiško“ = „Laukiu tavo laiško“; bet „Aš tavo“ nevirsta „Tavo“ – turi likti bent du žodžiai
    var w = x.replace(/^(as|oi|ak|ach|ai|ei|o|tai) /, '');
    return w.indexOf(' ') > 0 ? w : x;
  }
  function artistParts(a) { // „Leon Somov, Kaia ir Justinas Jarutis“ → atskiri vardai (be „G&G“ tipo skaldymo)
    return String(a || '').split(/\s*,\s*|\s+&\s+|\s+ir\s+|\s+feat\.?\s+|\s+ft\.?\s+|\s+x\s+|\s*\+\s*/i)
      .map(HK.norm).filter(function (x) { return x.length >= 2; });
  }
  HK.artistParts = artistParts;
  HK.guessMatch = function (s, t, a) {
    var gt = HK.norm(t), ga = HK.norm(a);
    var titles = [HK.norm(s.t), HK.norm(String(s.t).replace(/\([^)]*\)/g, ' '))];
    var okT = titles.some(function (x) { return near(gt, x) || near(bare(gt), bare(x)); });
    var parts = artistParts(s.a), full = HK.norm(s.a);
    function one(g) { // vienas įrašytas vardas tinka kuriam nors atlikėjui (visas vardas arba pavardė)
      return parts.some(function (p) {
        var w = p.split(' '), last = w[w.length - 1];
        return near(g, p) || (w.length > 1 && last.length >= 4 && near(g, last));
      });
    }
    var gp = artistParts(a);
    var okA = !!ga && (near(ga, full) || one(ga) || (gp.length > 1 && gp.every(one)));
    return {t: okT, a: okA, ok: okT && okA};
  };
  HK.allSongs = function () { return HK.SONGS.concat(HK.customSongs || []); };
  HK.ytUrl = function (s) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(s.a + ' ' + s.t); };
  HK.spUrl = function (s) { return 'https://open.spotify.com/search/' + encodeURIComponent(s.a + ' ' + s.t); };

  /* ---------- Garsai (sintezuojami, be failų) ---------- */
  var ctx = null;
  HK.audioCtx = function () {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  };
  function tone(c, f, t0, dur, type, vol) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  HK.sfx = function (name) {
    if (!HK.settings.sfx) return;
    var c = HK.audioCtx();
    if (!c) return;
    var t = c.currentTime + 0.01;
    switch (name) {
      case 'ok': tone(c, 660, t, 0.14, 'triangle'); tone(c, 990, t + 0.1, 0.22, 'triangle'); break;
      case 'bad': tone(c, 180, t, 0.28, 'sawtooth', 0.08); tone(c, 140, t + 0.12, 0.3, 'sawtooth', 0.07); break;
      case 'tick': tone(c, 1200, t, 0.04, 'square', 0.03); break;
      case 'reveal': tone(c, 520, t, 0.1, 'sine', 0.12); tone(c, 780, t + 0.07, 0.12, 'sine', 0.1); break;
      case 'win': [523, 659, 784, 1047].forEach(function (f, i) { tone(c, f, t + i * 0.11, 0.3, 'triangle', 0.15); }); break;
      case 'buzz': tone(c, 110, t, 0.6, 'square', 0.09); break;
      case 'tap': tone(c, 880, t, 0.05, 'sine', 0.06); break;
      case 'coin': tone(c, 1320, t, 0.07, 'square', 0.05); tone(c, 1760, t + 0.07, 0.22, 'square', 0.05); break;
      case 'back': tone(c, 1320, t, 0.07, 'square', 0.04); tone(c, 880, t + 0.08, 0.2, 'square', 0.04); break;               // žetonas atimtas
      case 'join': tone(c, 523, t, 0.1, 'triangle', 0.14); tone(c, 784, t + 0.09, 0.2, 'triangle', 0.14); break;             // prisijungė žaidėjas
      case 'intro': [392, 523, 659].forEach(function (f, i) { tone(c, f, t + i * 0.09, 0.16, 'triangle', 0.11); }); break;   // naujas klausimas
      case 'pop': tone(c, 700, t, 0.05, 'sine', 0.12); tone(c, 1050, t + 0.04, 0.08, 'sine', 0.1); break;                    // kas nors atsakė
    }
  };

  /* Fokusas klaviatūrai ir TV pultui. claude.ai rėmelis neleidžia jo perkelti, kol žmogus
     dar nieko nepaspaudė, todėl tada jo net nebandome keisti. */
  HK.focus = function (el, opts) {
    if (!el || !el.focus) return;
    var ua = navigator.userActivation;
    if (ua && !ua.isActive && !document.hasFocus()) return;
    try { el.focus(opts); } catch (e) { /* nesvarbu */ }
  };

  HK.intoView = function (el) { // atsakymas ir „Toliau“ mažame telefone atsiranda po variantais – puslapis pats pavažiuoja iki jų
    var d = el ? el.getBoundingClientRect().bottom + 12 - window.innerHeight : 0;
    if (d <= 0) return;
    try { window.scrollBy({top: d, behavior: HK.calm() ? 'auto' : 'smooth'}); } catch (e) { window.scrollBy(0, d); }
  };

  /* ---------- Pranešimai ---------- */
  var toastTimer = null;
  HK.toast = function (msg) {
    var el = HK.$('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2600);
  };

  HK.copy = function (text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      HK.toast(ok ? 'Nukopijuota!' : 'Nepavyko nukopijuoti – pažymėk tekstą ranka.');
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { HK.toast('Nukopijuota!'); }, fallback);
        return;
      }
    } catch (e) { /* toliau */ }
    fallback();
  };

  /* ---------- Šventinės smulkmenos ---------- */
  var calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : {matches: false}; // telefone ar kompiuteryje animacijos išjungtos
  HK.calm = function () { return calm.matches; };
  HK.confetti = function () {
    var old = document.getElementById('confetti'), d = document.createElement('div'), h = '';
    if (old) old.parentNode.removeChild(old);
    if (calm.matches) return;
    d.id = 'confetti'; d.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 48; i++) {
      h += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + ['#FDB913', '#2FBF71', '#E23B4E', '#fff'][i % 4] + ';animation-delay:' + (Math.random() * 0.9).toFixed(2) + 's;animation-duration:' +
        (2.2 + Math.random() * 1.6).toFixed(2) + 's;--sx:' + Math.round(Math.random() * 160 - 80) + 'px;--rz:' + Math.round(360 + Math.random() * 900) + 'deg"></i>';
    }
    d.innerHTML = h;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 5000);
  };
  HK.countUp = function (el, from, to, wait, ms) { // skaičius suskaičiuojamas akyse: po wait ms, per ms
    if (calm.matches || from === to || !window.requestAnimationFrame) { el.textContent = to; return; }
    var t0 = Date.now() + wait;
    el.textContent = from;
    (function step() {
      var k = Math.max(0, Math.min(1, (Date.now() - t0) / ms));
      if (!document.body.contains(el)) return;
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) window.requestAnimationFrame(step);
    })();
  };

  /* ---------- Modalinis langas ---------- */
  HK.modal = function (html, onClose) {
    var root = HK.$('#modal-root');
    var prev = document.activeElement;
    root.innerHTML = '<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true">' + html +
      '</div></div>';
    root.classList.add('on');
    function close() {
      root.classList.remove('on');
      root.innerHTML = '';
      HK.modalClose = null;
      if (onClose) onClose();
      if (prev && prev.focus && document.body.contains(prev)) HK.focus(prev);
    }
    HK.modalClose = close;
    root.querySelector('.modal-bg').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) close();
      var b = e.target.closest('[data-close]');
      if (b) close();
    });
    var f = root.querySelector('[autofocus]') || root.querySelector('button, a, input');
    if (f) HK.focus(f);
    root.querySelector('.modal').scrollTop = 0; // aukštas langas mažame telefone prasideda nuo pavadinimo, nors pažymėtas mygtukas apačioje
    return close;
  };

  /* ---------- Ekranai ---------- */
  var current = null;
  HK.view = function () { return HK.$('#view'); };
  HK.show = function (screen) {
    if (HK.modalClose) HK.modalClose();
    if (HK.yt && HK.yt.close) HK.yt.close(); // naujas ekranas – daina ir foninė muzika sustoja
    if (HK.music) HK.music.stop();
    HK.fxStop(); // ir kortelių bei monetų animacijos
    HK.session.off(); // ankstesnis žaidimas (jei buvo) lieka išsaugotas
    if (current && current.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
    current = screen;
    HK.session.use(screen);
    var v = HK.view();
    v.className = screen.wide ? 'wide' : ''; // kova telefonais užima visą ekrano plotį
    v.innerHTML = screen.render();
    v.scrollTop = 0;
    window.scrollTo(0, 0);
    if (screen.mount) screen.mount(v);
    HK.setHeader(screen.title || '');
    HK.undoBtn();
    var f = v.querySelector('[autofocus]');
    if (f && !HK.isTouch) HK.focus(f);
    else if (!HK.isTouch) { var b = v.querySelector('button, a[href], input, select'); if (b) HK.focus(b, {preventScroll: true}); }
  };
  HK.current = function () { return current; };
  /* „Atgal“ antraštėje – atšaukia paskutinį veiksmą. Ekranas pats turi undo: {n: kiek veiksmų galima atšaukti (−1 – mygtuko nerodyti), go: atšaukti} */
  HK.undoBtn = function () {
    var b = HK.$('#btn-undo'), u = current && current.undo, n = u ? u.n() : -1;
    if (!b) return;
    b.hidden = n < 0; b.disabled = n < 1;
    document.body.classList.toggle('has-undo', n >= 0);
  };
  HK.undo = function () { var u = current && current.undo; if (u && u.n() > 0) u.go(); };
  HK.UNDO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4 3.5 8.5 8 13"/><path d="M3.5 8.5H14a6 6 0 0 1 0 12h-3"/></svg>';
  HK.rerender = function () { // perpiešti tą patį ekraną
    if (!current) return;
    var v = HK.view();
    v.innerHTML = current.render();
    if (current.mount) current.mount(v);
  };
  HK.setHeader = function (t) {
    var el = HK.$('#hdr-title');
    if (el) el.textContent = t;
  };

  HK.isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  /* veiksmai per data-act; ko nėra ekrano acts, atiduodama jo act(vardas, elementas) – pvz. kambariui, kuris perduoda žaidimui */
  /* Dvigubas paspaudimas: po pirmojo ekranas jau būna pasikeitęs, tad antrasis pataikytų į mygtuką, kuris atsirado toje pačioje vietoje
     (pvz., „Atversti“ → „Atspėjau dainą“). Toks paspaudimas nutylimas. Tą patį mygtuką (+, −, „Praleisti“) greitai spausti galima. */
  var lastTap = {t: 0, x: 0, y: 0, k: ''};
  document.addEventListener('click', function (e) {
    if (!e.detail) return; // klaviatūra ar pultas
    var b = e.target.closest('[data-act], button, a'), k = b ? b.getAttribute('data-act') || b.id || b.className : '', p = lastTap, now = Date.now();
    if (p.k && k !== p.k && now - p.t < 500 && Math.abs(e.clientX - p.x) < 24 && Math.abs(e.clientY - p.y) < 24) { e.preventDefault(); e.stopPropagation(); return; }
    lastTap = {t: now, x: e.clientX, y: e.clientY, k: k};
  }, true);
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || !current || !current.acts) return;
    var name = el.getAttribute('data-act'), fn = current.acts[name];
    if (fn) { e.preventDefault(); fn.call(current, el, e); }
    else if (current.act) { e.preventDefault(); current.act(name, el); }
  });

  /* Bakstelėjimas kiekvienam pirštui atskirai (dvikovoje du žaidėjai liečia ekraną vienu metu).
     Kai ekrane yra du pirštai, naršyklė „click“ dažnai nesiunčia (palaiko tai gestu), o „pointer“ įvykiai ateina
     kiekvienam pirštui. Pirštas, pajudėjęs daugiau nei 12 px, slenka, o ne spaudžia. Grąžina funkciją, kuri klausymą nutraukia. */
  HK.onTap = function (root, sel, fn) {
    if (!window.PointerEvent) return function () { /* sena naršyklė – lieka „click“ */ };
    var downs = {};
    function down(e) {
      var el = e.target.closest ? e.target.closest(sel) : null;
      if (!el || el.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      downs[e.pointerId] = {el: el, x: e.clientX, y: e.clientY};
    }
    function up(e) {
      var d = downs[e.pointerId];
      delete downs[e.pointerId];
      if (!d || d.el.disabled || Math.abs(e.clientX - d.x) > 12 || Math.abs(e.clientY - d.y) > 12) return;
      var at = document.elementFromPoint(e.clientX, e.clientY);
      if (at && at.closest && at.closest(sel) === d.el) fn(d.el, e);
    }
    function cancel(e) { delete downs[e.pointerId]; }
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', cancel);
    return function () {
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', cancel);
    };
  };

  /* Sąrašo rikiavimas tempiant: box – sąrašas, item – eilutės, handle – rankenėlė eilutėje; paleidus kviečiama done(iš, į).
     Tempiant eilutės tik pastumiamos (transform), o tikra tvarka keičiama paleidus – todėl pirštas „nepametamas“.
     Klaviatūra: rankenėlė yra mygtukas, rodyklės perkelia per vieną vietą. Kai kortelės stovi viena šalia kitos – tempiama į šonus. */
  HK.GRIP = '<svg viewBox="0 0 12 20" aria-hidden="true" focusable="false"><g fill="currentColor"><circle cx="3" cy="3" r="2"/><circle cx="9" cy="3" r="2"/>' +
    '<circle cx="3" cy="10" r="2"/><circle cx="9" cy="10" r="2"/><circle cx="3" cy="17" r="2"/><circle cx="9" cy="17" r="2"/></g></svg>';
  HK.dragSort = function (box, item, handle, done) {
    if (!box) return;
    var busy = false;
    function row(list) { return list.length > 1 && list[1].getBoundingClientRect().left >= list[0].getBoundingClientRect().right - 2; } // šalia vienas kito
    box.addEventListener('pointerdown', function (e) {
      var h = e.target.closest ? e.target.closest(handle) : null;
      if (!h || busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var list = HK.$$(item, box), el = h.closest(item), from = list.indexOf(el), to = from;
      if (from < 0 || list.length < 2) return;
      var side = row(list), y0 = side ? e.clientX : e.clientY, sy = window.pageYOffset, id = e.pointerId, shift = side ? 'translateX(' : 'translateY(';
      var c = list.map(function (r) { var q = r.getBoundingClientRect(); return side ? (q.left + q.right) / 2 : (q.top + q.bottom) / 2; });
      var step = Math.abs(c[from === 0 ? 1 : from] - c[from === 0 ? 0 : from - 1]); // eilutės aukštis (kortelės plotis) su tarpu
      e.preventDefault();
      busy = true; box.classList.add('sorting'); el.classList.add('drag');
      function move(ev) {
        if (ev.pointerId !== id) return;
        var dy = side ? ev.clientX - y0 : ev.clientY - y0 + window.pageYOffset - sy, y = c[from] + dy;
        to = from;
        c.forEach(function (m, i) { if (i < from && y < m + step * 0.4) to = Math.min(to, i); else if (i > from && y > m - step * 0.4) to = Math.max(to, i); });
        el.style.transform = shift + dy + 'px)';
        list.forEach(function (r, i) {
          if (r !== el) r.style.transform = i > from && i <= to ? shift + -step + 'px)' : i < from && i >= to ? shift + step + 'px)' : '';
        });
        if (ev.cancelable) ev.preventDefault();
      }
      function end(ev) {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
        busy = false; box.classList.remove('sorting'); el.classList.remove('drag');
        list.forEach(function (r) { r.style.transform = ''; });
        if (ev.type === 'pointerup' && to !== from && box.contains(el)) { HK.sfx('tap'); done(from, to); } // sąrašas nepasikeitė, kol tempėm
      }
      window.addEventListener('pointermove', move, {passive: false}); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    });
    box.addEventListener('keydown', function (e) {
      var h = e.target.closest ? e.target.closest(handle) : null;
      if (!h) return;
      var list = HK.$$(item, box), keys = row(list) ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'], at = keys.indexOf(e.key), i = list.indexOf(h.closest(item)), j = i + (at ? 1 : -1);
      if (at < 0 || j < 0 || j >= list.length) return;
      e.preventDefault(); e.stopPropagation();
      done(i, j);
      var g = HK.$$(item + ' ' + handle)[j]; if (g) HK.focus(g);
    });
  };

  /* ---------- Klaviatūra ir pulto navigacija ---------- */
  function focusables() {
    var root = HK.$('#modal-root.on') || document;
    return HK.$$('button:not([disabled]), a[href], input:not([disabled]), select, [tabindex="0"]', root).filter(function (el) {
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    });
  }
  function spatial(dir) {
    var list = focusables();
    var cur = document.activeElement;
    if (!cur || list.indexOf(cur) < 0) { if (list[0]) HK.focus(list[0]); return true; }
    var r0 = cur.getBoundingClientRect();
    var cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    var best = null, bestScore = Infinity;
    list.forEach(function (el) {
      if (el === cur) return;
      var r = el.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var dx = x - cx, dy = y - cy, main, cross;
      if (dir === 'left') { if (r.right > r0.left + 2) return; main = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { if (r.left < r0.right - 2) return; main = dx; cross = Math.abs(dy); }
      else if (dir === 'up') { if (r.bottom > r0.top + 2) return; main = -dy; cross = Math.abs(dx); }
      else { if (r.top < r0.bottom - 2) return; main = dy; cross = Math.abs(dx); }
      var score = main + cross * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) {
      HK.focus(best);
      if (best.scrollIntoView) best.scrollIntoView({block: 'nearest', inline: 'nearest'});
      return true;
    }
    return false;
  }
  document.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.tagName === 'INPUT' && /text|search|number/.test(t.type) || t.tagName === 'TEXTAREA');
    if (current && current.key && current.key(e, typing) === true) { e.preventDefault(); return; }
    if (e.key === 'Escape') {
      if (HK.modalClose) { HK.modalClose(); e.preventDefault(); return; }
      if (current && current.back) { current.back(); e.preventDefault(); return; }
    }
    if (typing) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'z' && !HK.modalClose) { HK.undo(); e.preventDefault(); return; }
    var map = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'};
    if (map[e.key] && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (spatial(map[e.key])) e.preventDefault();
    }
  });

  /* ---------- Žaidėjai ir eilės (vietinė kova) ---------- */
  HK.COLORS = ['#E23B4E', '#1E8F5A', '#2F6FE4', '#E39A0E', '#8A4FD8', '#0FA3A3'];
  HK.Match = function (names) {
    var an = names.length > 1 ? HK.animalsOf(names) : []; // veikėjai – js/animals.js
    this.players = names.map(function (n, i) {
      return {name: n, color: HK.COLORS[i % HK.COLORS.length], animal: an[i], score: 0, right: 0, wrong: 0};
    });
    this.turn = 0;
  };
  HK.Match.prototype.solo = function () { return this.players.length === 1; };
  HK.Match.prototype.cur = function () { return this.players[this.turn % this.players.length]; };
  HK.Match.prototype.next = function () { this.turn++; };
  HK.Match.prototype.ranking = function () {
    return this.players.slice().sort(function (a, b) { return b.score - a.score; });
  };
  /* būsena išsaugojimui ir trumpa santrauka pradžios ekranui (text – pvz. „Daina 4 iš 10“) */
  HK.Match.prototype.pack = function () { return {t: this.turn, p: this.players.map(function (p) { return [p.score, p.right, p.wrong]; })}; };
  HK.Match.prototype.load = function (o) {
    this.turn = o.t;
    this.players.forEach(function (p, i) { var q = o.p[i] || [0, 0, 0]; p.score = q[0]; p.right = q[1]; p.wrong = q[2]; });
  };
  HK.Match.prototype.info = function (text) {
    return {t: text, p: this.solo() ? [] : this.players.map(function (p) { return {name: p.name, animal: p.animal, color: p.color, score: p.score}; })};
  };
  /* gainIdx – kas ką tik gavo tašką/kortelę: jo langelis šoktelėja, o virš jo pakyla „+1“ */
  HK.scoreboard = function (match, activeIdx, gainIdx, coins, back) { // coins – rodyti turimus žetonus (Laiko juosta: kas gali mesti iššūkį), back – kam žetonas ką tik grįžo
    if (match.solo()) return '';
    return '<div class="board">' + match.players.map(function (p, i) {
      return '<div class="board-p' + (i === activeIdx ? ' on' : '') + (i === gainIdx ? ' gain' : '') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<span>' +
        HK.esc(p.name) + '</span><b>' + p.score + '</b>' + (coins && p.tokens ? HK.tokenSlots(p.tokens, 'sm', back && back.indexOf(i) >= 0 ? {back: 1} : null) : '') + '</div>';
    }).join('') + '</div>';
  };

  /* Viršus: kelinta daina ar klausimas (word) ir taškeliai – tokie pat viename ekrane ir kambaryje */
  HK.counter = function (word, i, n) {
    for (var k = 0, d = ''; k < n; k++) d += '<i class="' + (k < i ? 'was' : k === i ? 'now' : '') + '"></i>';
    return '<p class="qz-n">' + word + ' <b>' + (i + 1) + '</b> iš ' + n + '</p><div class="qz-dots" aria-hidden="true">' + d + '</div>';
  };
  /* Visa viršaus eilutė žaidimui viename ekrane: kairėje – žaidėjai (žaidžiant vienam – tik taškai), dešinėje – kelinta daina.
     done – kelintas ėjimas, total – kiek jų iš viso (raundas – kai sužaidė visi) */
  HK.gameTop = function (match, word, done, total) {
    var n = match.players.length;
    return '<div class="g-top">' + (match.solo() ? '<p class="g-score"><b>' + match.cur().score + '</b> tšk.</p>' : HK.scoreboard(match, match.turn % n)) +
      HK.counter(word, Math.floor(done / n), Math.ceil(total / n)) + '</div>';
  };
  HK.topScore = function (root, match) { // atsakius taškai pasikeičia iš karto
    HK.$$('.g-score b, .g-top .board-p.on b', root).forEach(function (el) { el.textContent = match.cur().score; });
  };

  /* Tarpinis ekranas „Eilė: Vardas“ – kad būtų galima perduoti telefoną */
  HK.turnSplash = function (root, match, label, onGo, onBack) { // onBack – grįžti į ką tik baigtą ėjimą
    var p = match.cur();
    var box = document.createElement('div');
    box.className = 'splash';
    box.innerHTML = '<div class="splash-in"><p class="kicker">' + HK.esc(label || 'Dabar žaidžia') + '</p>' +
      (p.animal ? '<div class="splash-av" style="--pc:' + p.color + '">' + HK.animalImg(p.animal) + '</div>' : '') +
      '<h2>' + HK.esc(p.name) + '</h2>' + HK.scoreboard(match, match.turn % match.players.length) +
      '<button class="btn pri big" data-go="1" autofocus>Pradėti</button>' +
      (onBack ? '<p class="splash-back"><button class="btn ghost sm undo" data-back="1">' + HK.UNDO + ' Atgal</button></p>' : '') + '</div>';
    root.appendChild(box);
    var btn = box.querySelector('[data-go]');
    btn.addEventListener('click', function () {
      HK.sfx('tap');
      box.parentNode.removeChild(box);
      onGo();
    });
    if (onBack) box.querySelector('[data-back]').addEventListener('click', onBack);
    HK.focus(btn);
  };
})(window.HK);
