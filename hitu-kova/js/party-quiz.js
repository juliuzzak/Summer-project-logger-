/* Hitų kova – „Kova telefonais“: Dainų spėjimas ir Viktorina (kambarys – party.js, telefono pusė – phone.js).
 * Abu žaidimai – tas pats variklis: klausimo pradžia (get) → klausimas su laikrodžiu (q) → atsakymas, daina ir taškai (res).
 * Skiriasi tik klausimai: Dainų spėjime daina skamba visą klausimą, o Viktorinoje kiekvienas klausimas vis kitoks ir fone groja
 * muzika (music.js); atsakius ji nutyla ir suskamba daina, apie kurią klausta.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, P = HK.party, T = HK.qTools;
  var AUTO = 12, INTRO = 2400, LETTERS = ['A', 'B', 'C', 'D']; // po kiek sekundžių pats rodomas kitas klausimas; kiek ms matoma klausimo pradžia
  var NEAR = [200, 170, 145, 120, 100, 80, 65, 50, 40, 30, 20]; // „Kelinti metai?“: taškai pagal tai, per kiek metų prašauta

  /* Klausimų rūšys: ženklas ir pavadinimas klausimo pradžiai */
  P.KINDS = {
    song: ['🎧', 'Klausyk!'], emoji: ['🧩', 'Daina iš jaustukų'], tf: ['⚖️', 'Tiesa ar netiesa?'], older: ['⏳', 'Kuri senesnė?'], year: ['📅', 'Kelinti metai?'],
    artist: ['🎤', 'Kas atlieka?'], odd: ['🕵️', 'Kuri netinka?'], fact: ['💡', 'Ar žinai?'], tr: ['🌍', 'Išversta daina']
  };

  /* ---------- Viktorinos klausimai ----------
   * Klausimas: k – rūšis, h – klausimas, x – kas rodoma didelėmis raidėmis, o – variantai, a – teisingo numeris, s – daina (skamba atsakius);
   * snd – daina skamba jau klausiant; „year“ vietoj variantų turi skalę lo–hi, o a – metai. */
  function emo(s) { return s.e || (HK.EMO || {})[s.id] || ''; }
  function marks(e) { return Array.from ? Array.from(e).filter(function (c) { return c.charCodeAt(0) > 255 && c !== '\u200d' && c !== '\ufe0f' && c !== '\u20e3'; }) : []; } // atskiri jaustukai
  function name(s) { return '„' + s.t + '“'; }
  function opts(k, h, x, right, wrong, s, rnd) {
    if (wrong.length < 3) return null;
    var q = T.make(h, right, wrong, rnd, '', s);
    return {k: k, h: h, x: x, o: q.o, a: q.a, s: s};
  }
  var MAKE = {
    song: function (s, rnd) { var q = HK.songQ(s, rnd); return {k: 'song', snd: true, h: q.q, x: '', o: q.o, a: q.a, s: s}; },
    artist: function (s, rnd) { return opts('artist', 'Kas atlieka šią dainą?', name(s), s.a, T.artists(s.a, 3, rnd, HK.isHit), s, rnd); },
    emoji: function (s, rnd) {
      var e = emo(s), m = marks(e);
      if (!m.length) return null; // („39“ jaustukais – tas pats pavadinimas, o ne mįslė)
      return opts('emoji', 'Kokia tai daina?', e, s.t, T.songs(s, 3, rnd, function (o) { // variantas panašiais jaustukais būtų toks pat teisingas
        return HK.isHit(o) && !T.overlap(o.t, s.t) && !marks(emo(o)).some(function (c) { return m.indexOf(c) >= 0; });
      }).map(function (o) { return o.t; }), s, rnd);
    },
    tr: function (s, rnd) {
      var t = HK.trPick(s, rnd);
      if (!t || HK.norm(t.text) === HK.norm(s.t)) return null;
      return opts('tr', 'Kokia tai daina ' + t.lang + '?', '„' + t.text + '“', s.t, T.songs(s, 3, rnd, HK.isHit).map(function (o) { return o.t; }), s, rnd);
    },
    odd: function (s, rnd, all) { // trys to paties atlikėjo dainos ir viena svetima; skamba svetimoji
      var a = HK.shuffle(all, rnd).filter(function (o) { return o.a === s.a && o !== s; });
      if (a.length < 2 || T.overlap(a[0].t, a[1].t)) return null;
      var own = HK.SONGS.filter(function (o) { return T.overlap(o.a, s.a) || T.overlap(s.a, o.a); }); // ir duetai: svetimos dainos pavadinimas neturi sutapti nė su viena jo daina
      var other = T.songs(s, 1, rnd, function (o) { return HK.isHit(o) && own.indexOf(o) < 0 && !own.some(function (x) { return T.overlap(x.t, o.t) || T.overlap(o.t, x.t); }); })[0];
      return other ? opts('odd', 'Kuri daina – NE šio atlikėjo?', s.a, other.t, [s.t, a[0].t, a[1].t], other, rnd) : null;
    },
    older: function (s, rnd) {
      if (!HK.exactYear(s)) return null;
      var o = T.songs(s, 1, rnd, function (x) { return HK.isHit(x) && HK.exactYear(x) && Math.abs(x.y - s.y) >= 3 && Math.abs(x.y - s.y) <= 18; })[0];
      if (!o) return null;
      var old = rnd() < 0.6, pair = rnd() < 0.5 ? [s, o] : [o, s], a = (pair[0].y < pair[1].y) === old ? 0 : 1;
      return {k: 'older', h: old ? 'Kuri daina senesnė?' : 'Kuri daina naujesnė?', x: '', o: pair.map(function (p) { return name(p) + ' – ' + p.a; }), y: [pair[0].y, pair[1].y], a: a, s: pair[a]};
    },
    year: function (s, rnd) {
      if (!HK.exactYear(s) || s.y < 1970) return null;
      var top = new Date().getFullYear(), lo = Math.max(1960, Math.min(top - 30, s.y - 5 - Math.floor(rnd() * 20)));
      return {k: 'year', h: 'Kuriais metais pasirodė ši daina?', x: name(s) + ' – ' + s.a, o: [], lo: lo, hi: lo + 30, a: s.y, s: s};
    },
    tf: function (s, rnd) {
      var yes = rnd() < 0.5, x, f = '', o;
      if (rnd() < 0.5 && HK.exactYear(s)) {
        o = T.songs(s, 1, rnd, function (p) { return HK.isHit(p) && HK.exactYear(p) && Math.abs(p.y - s.y) >= 4; })[0];
        if (!o) return null;
        var first = (s.y < o.y) === yes ? s : o, second = first === s ? o : s;
        x = name(first) + ' pasirodė anksčiau nei ' + name(second); f = name(first) + ' – ' + first.y + ', ' + name(second) + ' – ' + second.y;
      } else {
        var wrong = T.artists(s.a, 1, rnd, HK.isHit)[0];
        if (!wrong) return null;
        x = 'Dainą ' + name(s) + ' atlieka ' + (yes ? s.a : wrong);
      }
      return {k: 'tf', h: 'Tiesa ar netiesa?', x: x, o: ['Tiesa', 'Netiesa'], c: [1, 0], l: ['✓', '✗'], a: yes ? 0 : 1, s: s, f: f};
    }
  };
  var PLAN = { // kokios rūšys kelių klausimų žaidime; paskutinis visada „Kelinti metai?“ – dvigubi taškai ir visi dar gali laimėti
    5: ['emoji', 'tf', 'song', 'older'],
    10: ['emoji', 'tf', 'song', 'older', 'artist', 'fact', 'odd', 'emoji', 'song'],
    15: ['emoji', 'tf', 'song', 'older', 'artist', 'fact', 'odd', 'emoji', 'song', 'tr', 'tf', 'year', 'older', 'artist']
  };
  P.questions = function (n, packs, sound, rnd) { // sound – ar gali skambėti dainos
    rnd = rnd || Math.random;
    var all = HK.pool(packs), hits = HK.freshSongs(HK.yt.hits(all, Math.max(40, n * 4)), rnd), inAll = {}, used = {}, out = [], plan, i = 0;
    var base = (PLAN[n] || PLAN[15].concat(PLAN[15])).map(function (k) { return k === 'song' && !sound ? 'tr' : k; });
    do { // ta pati rūšis – ne du kartus iš eilės, o pradedama nuo lengvo klausimo su variantais; vienas klausimas (vietoj negrojančio) – bet koks
      plan = n > 1 ? HK.shuffle(base.slice(0, n - 1), rnd).concat('year') : [HK.shuffle(base, rnd)[0]];
    } while (++i < 80 && (plan[0] === 'year' || plan.some(function (k, j) { return k === plan[j - 1]; })));
    all.forEach(function (s) { inAll[s.id] = 1; });
    var facts = HK.fresh(HK.TRIVIA.filter(function (t) { return t.id && inAll[t.id]; }), function (t) { return 't' + HK.hash(t.q); }, rnd);
    var puzzles = HK.freshSongs(HK.yt.hits(all.filter(emo), 4), rnd), words = HK.freshSongs(HK.yt.hits(all.filter(function (s) { return (HK.TR || {})[s.id]; }), 4), rnd);
    function one(kind) {
      var list = kind === 'emoji' ? puzzles : kind === 'tr' ? words : hits, q = null;
      if (kind === 'fact') {
        while (!q && facts.length) {
          var t = facts.shift(), s = HK.byId[t.id];
          if (s && !used[s.id]) { q = opts('fact', P.KINDS.fact[1], t.q, t.a, t.o, s, rnd); HK.saw('t' + HK.hash(t.q)); }
        }
      }
      for (var j = 0; j < list.length && !q && kind !== 'fact'; j++) {
        if (!used[list[j].id]) q = MAKE[kind](list[j], rnd, all);
        if (q && used[q.s.id]) q = null; // apie šią dainą jau klausta
      }
      if (q) { used[q.s.id] = 1; HK.sawSong(q.s); }
      return q;
    }
    plan.forEach(function (k) {
      var q = one(k) || one(out.length && out[out.length - 1].k === 'artist' ? 'tf' : 'artist') || one('artist') || one('tf');
      if (q) out.push(q);
    });
    return out;
  };

  /* ---------- Variklis ---------- */
  function engine(src) {
    return function (R) {
      var G = {src: src}, c0 = R.cfg(), rounds = c0.rounds || 10, limit = c0.time || 15, packs = c0.packs || [];
      var qs = [], spare = [], qi = -1, q = null, qid = Date.now(), answers = {}, res = null; // answers – žaidėjo id → {i, ms}, res – klausimo rezultatas
      var phase = 'get', t0 = 0, left = 0, tick = null, soonT = null, introT = null; // t0 – kada prasidėjo laikas, left – kiek jo buvo likę per pauzę
      var asked = false, cold = false, fresh = true, late = {}, lastSec = 0; // asked – į klausimą jau atsakyta, fresh – vaizdas rodomas pirmą kartą (animacijos), late – kieno atsakymas jau parodytas

      function yt() { return !!HK.yt && HK.yt.possible(); }
      function last() { return qi + 1 >= qs.length; }
      function twice() { return src === 'trivia' && last() && qs.length > 1; } // Viktorinos paskutinis klausimas – dvigubi taškai; Dainų spėjime visi klausimai lygūs
      function wrap(s) { return MAKE.song(s); }
      function clear() { clearInterval(tick); clearTimeout(soonT); clearTimeout(introT); tick = soonT = introT = null; }

      /* ----- klausimo eiga ----- */
      function ask() {
        clear(); R.stopAuto();
        if (HK.yt) HK.yt.close();
        if (!yt() && qs.slice(qi + 1).some(function (x) { return x.snd; })) { // „YouTube“ dingo žaidimo viduryje – likę klausimai be dainų
          HK.toast('„YouTube“ neveikia – toliau klausimai be dainų');
          qs = qs.slice(0, qi + 1).concat(P.questions(qs.length - qi - 1, packs, false));
        }
        qi++;
        if (qi >= qs.length) { R.finish(); return; }
        q = qs[qi]; qid++; answers = {}; late = {}; res = null; asked = false; fresh = true; phase = 'get';
        R.show(); fresh = false;
        HK.sfx('intro');
        if (!q.snd) { introT = setTimeout(function () { begin(limit); }, INTRO); return; }
        var at = Date.now();
        q.at = HK.yt.clipStart(q.s, 'quick');
        sing(function () { introT = setTimeout(function () { begin(limit); }, Math.max(0, 1300 - (Date.now() - at))); }); // pradžia matoma bent akimirką
      }
      function sing(then) {
        var my = qid;
        HK.yt.clip(q.s, {start: q.at, dur: HK.TL.clip,
          onplay: function () { if (my === qid && phase === 'get') then(); },
          onerr: function (m) { if (my === qid && phase === 'get') swap(m); }});
      }
      function swap(msg) { // daina negroja – imam atsarginę, o jei jų nebėra, klausimą praleidžiam
        var other = src === 'songs' ? (spare.length ? wrap(spare.shift()) : null) : P.questions(1, packs, false)[0];
        HK.toast(msg + (other ? ' Imama kita daina.' : ''));
        if (other) qs[qi] = other; else qs.splice(qi, 1);
        qi--;
        ask();
      }
      function begin(sec) {
        clear();
        phase = 'q'; fresh = true; lastSec = limit; t0 = Date.now() - (limit - sec) * 1000;
        R.show(); fresh = false;
        tick = setInterval(onTick, 100);
      }
      function secs() { return Math.max(0, limit - (Date.now() - t0) / 1000); }
      function onTick() {
        var s = Math.ceil(secs()), root = R.root(), el = root && HK.$('#ph-sec', root);
        if (s !== lastSec) {
          lastSec = s;
          if (el) { el.textContent = String(s); el.parentNode.classList.toggle('low', s <= 5); }
          if (s <= 5 && s > 0) HK.sfx('tick');
        }
        if (secs() <= 0) reveal();
      }
      G.msg = function (from, d, held) { // tik dabartiniam klausimui, tik pirmas atsakymas, tik šio kambario žaidėjui
        if (d.t !== 'a' || phase !== 'q' || d.id !== qid || !R.score[from] || answers[from]) return;
        var i = d.i;
        if (typeof i !== 'number' || i !== Math.floor(i) || (q.k === 'year' ? i < q.lo || i > q.hi : i < 0 || i >= q.o.length)) return;
        answers[from] = {i: i, ms: held ? (limit - left) * 1000 : Date.now() - t0};
        if (held) return;
        HK.sfx('pop');
        R.send(); R.part('#ph-who', who());
        soon();
      };
      function soon() { // visi prisijungę (ir jau atsakę, bet atsijungę) atsakė – laiko nebelaukiam
        var l = R.list().filter(function (p) { return p.online || answers[p.id]; });
        if (soonT || !l.length || !l.every(function (p) { return !!answers[p.id]; })) return;
        soonT = setTimeout(function () { soonT = null; reveal(); }, 800);
      }
      function points(a) {
        if (q.k === 'year') return NEAR[Math.abs(a.i - q.a)] || 0;
        return a.i === q.a ? 100 + Math.round(100 * Math.max(0, limit - a.ms / 1000) / limit) : 0; // 100 taškų ir iki 100 papildomų už greitį
      }
      function reveal() {
        if (phase !== 'q') return;
        clear();
        phase = 'res'; asked = true;
        var before = R.players(true);
        res = {picks: {}, gains: {}, hot: {}, was: {}, at: {}}; // hot – kelintas teisingas iš eilės, was ir at – taškai ir vieta prieš šį klausimą
        before.forEach(function (p, i) { res.was[p.id] = p.score; res.at[p.id] = i; });
        R.list().forEach(function (p) {
          var a = answers[p.id], s = R.score[p.id];
          if (!a) { s.hot = 0; return; }
          var g = points(a), ok = q.k === 'year' ? Math.abs(a.i - q.a) <= 3 : a.i === q.a;
          s.hot = ok ? (s.hot || 0) + 1 : 0;
          if (ok) s.right++; else s.wrong++;
          if (g && s.hot > 1) { g += 10 * Math.min(5, s.hot - 1); res.hot[p.id] = s.hot; } // teisingi iš eilės – priedas
          if (twice()) g *= 2;
          s.score += g;
          res.picks[p.id] = a.i; res.gains[p.id] = g;
        });
        HK.sfx('reveal');
        if (!q.snd && q.s && yt() && HK.yt.ids(q.s).length) { // Viktorinoje atsakius suskamba pati daina
          HK.yt.clip(q.s, {start: HK.yt.clipStart(q.s, 'hook'), dur: HK.TL.clip, onerr: R.tune}); // nepasileido – toliau groja fonas
        }
        R.auto(AUTO);
        fresh = true; R.show(); fresh = false;
      }

      /* ----- ką mato telefonai ----- */
      G.state = function () {
        var o = {t: phase, id: qid, n: qi + 1, of: qs.length, src: src, k: q.k, x2: twice(), players: R.players(phase === 'res')};
        if (phase === 'get') return o;
        o.q = q.h; o.x = q.x; o.a = null;
        if (phase === 'q') { o.o = q.o; o.c = q.c; o.l = q.l; o.lo = q.lo; o.hi = q.hi; o.dur = limit; o.left = Math.round(secs() * 10) / 10; o.done = Object.keys(answers); return o; }
        o.a = q.a; o.text = q.k === 'year' ? q.a + ' m.' : q.o[q.a]; o.by = q.snd && q.o[q.a] === q.s.t ? q.s.a : '';
        o.picks = res.picks; o.gains = res.gains; o.hot = res.hot; o.fin = last();
        return o;
      };

      /* ----- didžiojo ekrano vaizdas ----- */
      function top() {
        for (var k = 0, d = ''; k < qs.length; k++) d += '<i class="' + (k < qi ? 'was' : k === qi ? 'now' : '') + '"></i>';
        return '<div class="ph-bar"><p class="qz-n">' + (src === 'songs' ? 'Daina' : 'Klausimas') + ' <b>' + (qi + 1) + '</b> iš ' + qs.length + '</p><div class="qz-dots" aria-hidden="true">' + d + '</div>' +
          (twice() ? '<b class="qz-x2">×2</b>' : '') + R.pauseBtn() + '</div>';
      }
      function who() {
        var n = Object.keys(answers).length;
        return '<div class="ph-who" id="ph-who">' + R.players().map(function (p) {
          var did = !!answers[p.id], now = did && !late[p.id];
          if (did) late[p.id] = 1;
          return '<span class="qz-p' + (did ? ' did' : '') + (now ? ' now' : '') + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<b>' + esc(p.name) + '</b></span>';
        }).join('') + '<span class="ph-cnt">Atsakė ' + n + ' iš ' + R.list().length + '</span></div>';
      }
      function tiles() {
        var done = phase === 'res', l = done ? R.players() : [];
        return '<div class="ph-opts n' + q.o.length + '">' + q.o.map(function (o, k) {
          var by = l.filter(function (p) { return res.picks[p.id] === k; });
          return '<div class="ph-o oc' + (q.c ? q.c[k] : k) + (o.length > 28 ? ' long' : '') + (done ? (k === q.a ? ' right' : ' dim') : '') + '" style="--i:' + k + '"><span class="ph-l">' + (q.l || LETTERS)[k] + '</span><span class="ph-t">' + esc(o) +
            (done && q.y ? ' <b>' + q.y[k] + '</b>' : '') + '</span>' + (by.length ? '<span class="ph-picks' + (by.length > 4 ? ' many' : '') + '">' + by.map(function (p, j) { return '<span style="--pc:' + p.color + ';--j:' + j + '">' + HK.av(p) + '</span>'; }).join('') + '</span>' : '') + '</div>';
        }).join('') + '</div>';
      }
      function scale() { // „Kelinti metai?“ – metų ašis; atsakius ant jos nutupia žaidėjai, o tada nukrenta teisingas atsakymas
        var h = '', at = function (y) { return ((y - q.lo) / (q.hi - q.lo) * 100).toFixed(1); }, rows, lvl = {}, tight = false; // rows – kurie metai jau užimti eilėje: artimi spėjimai lipa vienas ant kito
        function stack(gap) {
          rows = [];
          R.players().forEach(function (p) {
            var i = res.picks[p.id], k = 0;
            if (i == null) return;
            while ((rows[k] || []).some(function (y) { return Math.abs(y - i) < gap; })) k++;
            (rows[k] = rows[k] || []).push(i); lvl[p.id] = k;
          });
        }
        for (var y = Math.ceil(q.lo / 5) * 5; y <= q.hi; y += 5) h += '<i class="tick" style="left:' + at(y) + '%">' + y + '</i>';
        if (phase === 'res') {
          stack(3);
          if (rows.length > 4) { tight = true; stack(5); } // penki ir daugiau aukštų: metai šalia veiduko, o ne virš jo
          R.players().forEach(function (p, j) {
            var i = res.picks[p.id], k = lvl[p.id];
            if (i == null) return;
            h += '<span class="pin' + (k ? '' : ' leg') + '" style="left:' + at(i) + '%;--pc:' + p.color + ';--j:' + j + ';--k:' + k + '">' + HK.av(p) + '<b>' + i + '</b></span>';
          });
          h += '<b class="flag" style="left:' + at(q.a) + '%">' + q.a + '</b>';
        }
        return '<div class="qz-scale' + (phase === 'res' ? ' open' : '') + (tight ? ' tight' : '') + '" style="--m:' + (rows ? Math.max(1, rows.length) : 1) + '">' + h + '</div>';
      }
      function askHtml() {
        var s = Math.ceil(secs()), stage = q.snd ? HK.vinyl(true, 'qz-vin') + P.EQ : q.k === 'year' ? '<p class="qz-x">' + esc(q.x) + '</p>' + scale() :
          q.x ? '<p class="qz-x' + (q.k === 'emoji' ? ' emo' : q.x.length > 50 ? ' long' : '') + '">' + esc(q.x) + '</p>' : '<p class="qz-ico" aria-hidden="true">' + P.KINDS[q.k][0] + '</p>';
        return '<h2 class="ph-q">' + esc(q.h) + '</h2><div class="qz-mid"><div class="qz-ring' + (s <= 5 ? ' low' : '') + '"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>' +
          '<circle class="fg" cx="50" cy="50" r="44" style="animation-duration:' + limit + 's;animation-delay:-' + (limit - secs()).toFixed(2) + 's"/></svg><b id="ph-sec">' + s + '</b></div>' +
          '<div class="qz-stage k-' + q.k + '">' + stage + '</div></div>' + (q.o.length ? tiles() : '') + who();
      }
      function introHtml() {
        var k = P.KINDS[q.k];
        return '<div class="qz-card">' + (q.k === 'song' ? HK.vinyl(true, 'qz-vin') : '<p class="qz-ico" aria-hidden="true">' + k[0] + '</p>') + '<h1>' + k[1] + '</h1>' + (twice() ? '<p class="qz-fin">Paskutinis klausimas – dvigubi taškai!</p>' : '') +
          (q.snd ? '<button class="btn ghost sm qz-skip" data-act="skip">Praleisti dainą</button>' : '') + '</div>'; // atsiranda tik jei daina ilgai nesikrauna
      }
      function resHtml() {
        var s = q.s, l = R.players(true), max = Math.max(1, l.length ? l[0].score : 1);
        var play = yt() && HK.yt.ids(s).length > 0;
        var card = '<div class="qz-song">' + HK.vinyl(play, 'sm') + '<div><h3>' + esc(name(s)) + '</h3><p>' + esc([s.a, HK.yearLabel(s)].filter(Boolean).join(' · ')) + '</p></div>' + HK.listenHtml(s) + '</div>';
        var board = '<ol class="ph-board' + (l.length > 4 ? ' many' : '') + '">' + l.map(function (p, i) {
          var g = res.gains[p.id], hot = res.hot[p.id], was = res.was[p.id] || 0;
          return '<li style="--pc:' + p.color + ';--d:' + ((res.at[p.id] == null ? i : res.at[p.id]) - i) + ';--w0:' + (was / max * 100).toFixed(1) + '%;--w1:' + (p.score / max * 100).toFixed(1) + '%"><span class="place">' + p.place + '</span>' +
            '<span class="pn">' + HK.av(p) + '<span>' + esc(p.name) + '</span></span>' + (hot ? '<em class="hot">🔥' + hot + '</em>' : '') +
            (g > 0 ? '<em class="up">+' + g + '</em>' : '<em class="no">' + (g === 0 ? '✗' : '–') + '</em>') + '<b data-up="' + was + '">' + p.score + '</b></li>';
        }).join('') + '</ol>';
        return '<h2 class="ph-q">' + esc(q.h) + (q.x && q.k !== 'year' ? ' <span class="qz-sub' + (q.k === 'emoji' ? ' emo' : '') + '">' + esc(q.x) + '</span>' : '') + '</h2><div class="qz-two"><div>' + (q.k === 'year' ? scale() : tiles()) +
          (q.f ? '<p class="qz-f">' + esc(q.f) + '</p>' : '') + card + '</div><div>' + board + '<div class="row end">' + R.nextBtn() + '</div></div></div>';
      }
      G.html = function () {
        return '<div class="qz qz-' + phase + (fresh ? '' : ' still') + '">' + top() + (phase === 'get' ? introHtml() : phase === 'q' ? askHtml() : resHtml()) + '</div>';
      };
      G.drawn = function (root) { // taškai suskaičiuojami akyse
        if (fresh && phase === 'res') HK.$$('[data-up]', root).forEach(function (el) { HK.countUp(el, +el.getAttribute('data-up'), +el.textContent, 700, 900); });
      };

      /* ----- ryšys su kambariu ----- */
      G.ready = function () { return src === 'songs' ? HK.yt.songs(packs).length >= 5 : HK.pool(packs).length >= 8; };
      G.start = function () {
        if (src === 'songs') {
          var pool = HK.freshSongs(HK.yt.songs(packs));
          qs = pool.slice(0, rounds).map(wrap);
          spare = pool.slice(qs.length, qs.length + 10); // atsarginės dainos, jei kurios nors įrašas negroja
        } else qs = P.questions(rounds, packs, yt());
        ask();
      };
      G.stop = function () { clear(); if (HK.yt) HK.yt.close(); };
      G.tune = function () { return src === 'trivia' && (phase === 'res' || !q.snd) ? 'quiz' : ''; }; // fonas – tik Viktorinoje, bet ne klausime su daina
      G.roster = function () {
        if (phase !== 'q') { R.show(); return; }
        R.send(); R.part('#ph-who', who()); soon();
      };
      G.hold = function (on) { // pauzė: laikas ir daina sustoja, po jos tęsiasi nuo tos pačios vietos
        if (on) {
          if (phase === 'q') left = secs();
          clear();
          if (HK.yt) HK.yt.hold(true);
          return false;
        }
        if (cold || phase === 'get') { if (!cold || !asked) qi--; cold = false; ask(); return true; } // į klausimą dar neatsakyta – užduodamas iš naujo
        if (HK.yt) HK.yt.hold(false);
        if (phase === 'res') return false;
        if (q.snd && !HK.yt.busy()) { phase = 'get'; sing(function () { begin(left); soon(); }); return false; } // išėjus iš ekrano daina buvo nutraukta – pirma ji
        begin(left); soon();
        return true;
      };
      G.next = function () { if (phase === 'res') ask(); };
      G.last = last;
      G.end = function () { return {unit: 'tšk.', rec: {rounds: qs.length, time: limit, packs: packs}}; };
      G.pack = function () { return {qs: qs.map(function (x) { return HK.slim(x, 's'); }), spare: HK.ids(spare), qi: qi, asked: asked, limit: limit, packs: packs}; };
      G.load = function (o) { qs = o.qs.map(function (x) { return HK.fat(x, 's'); }); spare = HK.songsOf(o.spare); qi = o.qi; asked = o.asked; limit = o.limit; packs = o.packs; q = qs[qi]; cold = true; };
      G.acts = {skip: function () { if (phase === 'get' && q.snd) swap('Daina praleista.'); }};
      return G;
    };
  }
  function sum(one, few, many) {
    return function (c) { var n = c.rounds || 10; return n + ' ' + HK.plural(n, one, few, many) + ' · ' + (c.time || 15) + ' s · ' + HK.packLabel(c.packs); };
  }
  P.games.songs = {name: 'Dainų spėjimas', short: 'Klausyk ir spėk pirmas', ico: 'listen', sum: sum('daina', 'dainos', 'dainų'), make: engine('songs')};
  P.games.trivia = {name: 'Viktorina', short: 'Vis kitoks klausimas', ico: 'trivia', sum: sum('klausimas', 'klausimai', 'klausimų'), make: engine('trivia')};
})(window.HK);
