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

  /* ---------- Dainos ---------- */
  HK.byId = {};
  HK.SONGS.forEach(function (s) { HK.byId[s.id] = s; });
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
  /* daina pažymėta „solo“ paketu (pvz. kalėdinė): skamba tik tame pakete – ne „Visose dainose“, ne „Po 2000“ ir pan. */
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
  /* dainos iš pasirinktų paketų (sąjunga); tuščias sąrašas – visos dainos */
  HK.pool = function (packs, extra) {
    var ks = HK.packKeys(packs);
    var list = HK.SONGS.filter(function (s) {
      return ks.length ? ks.some(function (k) { return inPack(s, k); }) : !onlySolo(s);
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
    return close;
  };

  /* ---------- Ekranai ---------- */
  var current = null;
  HK.view = function () { return HK.$('#view'); };
  HK.show = function (screen) {
    if (HK.modalClose) HK.modalClose();
    if (HK.yt && HK.yt.close) HK.yt.close(); // naujas ekranas – muzika sustoja
    if (current && current.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
    current = screen;
    var v = HK.view();
    v.innerHTML = screen.render();
    v.scrollTop = 0;
    window.scrollTo(0, 0);
    if (screen.mount) screen.mount(v);
    HK.setHeader(screen.title || '');
    var f = v.querySelector('[autofocus]');
    if (f && !HK.isTouch) HK.focus(f);
    else if (!HK.isTouch) { var b = v.querySelector('button, a[href], input, select'); if (b) HK.focus(b, {preventScroll: true}); }
  };
  HK.current = function () { return current; };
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

  /* veiksmai per data-act */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || !current || !current.acts) return;
    var fn = current.acts[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn.call(current, el, e); }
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
    var map = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'};
    if (map[e.key] && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (spatial(map[e.key])) e.preventDefault();
    }
  });

  /* ---------- Žaidėjai ir eilės (vietinė kova) ---------- */
  HK.COLORS = ['#E23B4E', '#1E8F5A', '#2F6FE4', '#E39A0E', '#8A4FD8', '#0FA3A3'];
  HK.Match = function (names) {
    this.players = names.map(function (n, i) {
      return {name: n, color: HK.COLORS[i % HK.COLORS.length], score: 0, right: 0, wrong: 0};
    });
    this.turn = 0;
  };
  HK.Match.prototype.solo = function () { return this.players.length === 1; };
  HK.Match.prototype.cur = function () { return this.players[this.turn % this.players.length]; };
  HK.Match.prototype.next = function () { this.turn++; };
  HK.Match.prototype.ranking = function () {
    return this.players.slice().sort(function (a, b) { return b.score - a.score; });
  };
  HK.chip = function (p) {
    return '<span class="chip" style="--pc:' + p.color + '"><i></i>' + HK.esc(p.name) + '</span>';
  };
  HK.scoreboard = function (match, activeIdx) {
    if (match.solo()) return '';
    return '<div class="board">' + match.players.map(function (p, i) {
      return '<div class="board-p' + (i === activeIdx ? ' on' : '') + '" style="--pc:' + p.color + '"><span>' +
        HK.esc(p.name) + '</span><b>' + p.score + '</b></div>';
    }).join('') + '</div>';
  };

  /* Tarpinis ekranas „Eilė: Vardas“ – kad būtų galima perduoti telefoną */
  HK.turnSplash = function (root, match, label, onGo) {
    var p = match.cur();
    var box = document.createElement('div');
    box.className = 'splash';
    box.innerHTML = '<div class="splash-in" style="--pc:' + p.color + '"><p class="kicker">' + HK.esc(label || 'Dabar žaidžia') + '</p>' +
      '<h2>' + HK.esc(p.name) + '</h2>' + HK.scoreboard(match, match.turn % match.players.length) +
      '<button class="btn pri big" data-go="1" autofocus>Pradėti</button></div>';
    root.appendChild(box);
    var btn = box.querySelector('[data-go]');
    btn.addEventListener('click', function () {
      HK.sfx('tap');
      box.parentNode.removeChild(box);
      onGo();
    });
    HK.focus(btn);
  };
})(window.HK);
