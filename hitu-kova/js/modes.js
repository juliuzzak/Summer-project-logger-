/* Hitų kova – žaidimų režimai: Atspėk dainą (+ dienos daina), Viktorina, Laiko juosta, Dvikova, Vakarėlis. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;
  HK.games = HK.games || {};

  /* ======================================================================
   * Viktorinos klausimų generatorius
   * ====================================================================== */
  function overlap(a, b) {
    var x = HK.norm(a), y = HK.norm(b);
    return x.indexOf(y) >= 0 || y.indexOf(x) >= 0;
  }
  function pick(rnd, list) { return list[Math.floor(rnd() * list.length)]; }
  function label(s) { return '„' + s.t + '“ – ' + s.a; }
  /* ar tekste minimas kuris nors dainos atlikėjas (kad faktas nerodytų į neteisingą atsakymą) */
  function mentions(text, s) {
    var t = HK.norm(text);
    return s.a.split(/,| ir | & /).some(function (p) { p = HK.norm(p); return p.length >= 4 && t.indexOf(p) >= 0; });
  }
  /* ar faktas mini dainos pavadinimą (pvz. žodis „kartu“ ir daina „Kartu“) – tada ta daina netinka klaidingu variantu */
  function namesTitle(nx, s) { return s.t.length > 3 && nx.indexOf(HK.norm(s.t)) >= 0; }
  function distinctArtists(except, n, rnd, filter) {
    var seen = {}, out = [];
    HK.shuffle(HK.SONGS, rnd).forEach(function (s) {
      if (out.length >= n || seen[s.a] || overlap(s.a, except)) return;
      if (filter && !filter(s)) return;
      if (out.some(function (o) { return overlap(o, s.a); })) return;
      seen[s.a] = 1; out.push(s.a);
    });
    return out;
  }
  function otherSongs(s, n, rnd, filter) {
    var out = [];
    HK.decoys(s, rnd).forEach(function (o) {
      if (out.length >= n || o.id === s.id || o.t === s.t) return;
      if (filter && !filter(o)) return;
      if (out.some(function (x) { return x.t === o.t; })) return;
      out.push(o);
    });
    return out;
  }
  /* paaiškinimas po atsakymo: „pradžia – faktas“; dainai be faktų – tik pradžia (be kabančio brūkšnio) */
  function why(head, s, rnd) { var x = HK.fact(s, rnd); return x ? head + ' – ' + x : head; }
  function makeQ(q, right, wrong, rnd, f, song) {
    var opts = HK.shuffle([right].concat(wrong), rnd);
    return {q: q, o: opts, a: opts.indexOf(right), f: f || '', s: song || null};
  }
  function placed(s) { return !!s.ev && typeof s.ev[1] === 'number'; }
  /* Eurovizijos miestų šaknys (faktuose minimi kaip „Kopenhagos“, „Malmės“ ir pan.) */
  var EV_CITY = {1994: 'Dublin', 1999: 'Jeruzal', 2001: 'Kopenhag', 2002: 'Talin', 2004: 'Stambul', 2005: 'Kijev', 2006: 'Atėn',
    2007: 'Helsink', 2008: 'Belgrad', 2009: 'Maskv', 2010: 'Osl', 2011: 'Diuseldorf', 2012: 'Baku', 2013: 'Malm', 2014: 'Kopenhag',
    2015: 'Vien', 2016: 'Stokholm', 2017: 'Kijev', 2018: 'Lisabon', 2019: 'Tel Aviv', 2020: 'Roterdam', 2021: 'Roterdam',
    2022: 'Turin', 2023: 'Liverpul', 2024: 'Malm', 2025: 'Bazel', 2026: 'Vien'};
  /* Klausimų rūšys. Kiekviena turi kelias formuluotes – kad tas pats klausimas neatrodytų kaip ką tik matytas.
     Atlikėjų vardai rašomi vardininku, todėl jų linksniuoti nereikia. */
  var GEN = {
    artist: function (s, rnd) {
      var w = distinctArtists(s.a, 3, rnd);
      if (w.length < 3) return null;
      return makeQ(pick(rnd, ['Kas atlieka dainą „' + s.t + '“?', 'Kieno daina „' + s.t + '“?', 'Kas dainuoja „' + s.t + '“?']),
        s.a, w, rnd, HK.fact(s, rnd), s);
    },
    song: function (s, rnd) {
      var w = otherSongs(s, 3, rnd, function (o) { return !overlap(o.a, s.a); }).map(function (o) { return o.t; });
      if (w.length < 3) return null;
      return makeQ(pick(rnd, ['Kurią iš šių dainų atlieka ' + s.a + '?', 'Kurią dainą dainuoja ' + s.a + '?', 'Kurią dainą išgarsino ' + s.a + '?']),
        s.t, w, rnd, HK.fact(s, rnd), s);
    },
    year: function (s, rnd) {
      if (!HK.exactYear(s)) return null;
      var offs = HK.shuffle([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7], rnd), w = [];
      offs.forEach(function (d) { var y = s.y + d; if (w.length < 3 && y <= 2026 && y >= 1900) w.push(y + ' m.'); });
      var n = '„' + s.t + '“ (' + s.a + ')';
      var q = s.ev ? pick(rnd, ['Kuriais metais Lietuvai Eurovizijoje atstovavo ' + n + '?', 'Kurių metų Eurovizijoje skambėjo ' + n + '?']) :
        pick(rnd, ['Kuriais metais pasirodė daina ' + n + '?', 'Kada išleista daina ' + n + '?', 'Kurių metų daina ' + n + '?']);
      return makeQ(q, s.y + ' m.', w, rnd, HK.fact(s, rnd), s);
    },
    yearRev: function (s, rnd) {
      if (!HK.exactYear(s) || s.ev) return null;
      var w = otherSongs(s, 3, rnd, function (o) { return HK.exactYear(o) && Math.abs(o.y - s.y) >= 2; }).map(label);
      if (w.length < 3) return null;
      return makeQ(pick(rnd, ['Kuri iš šių dainų pasirodė ' + s.y + ' m.?', 'Kuri daina – ' + s.y + '-ųjų?']), label(s), w, rnd,
        why(s.y + ' m.', s, rnd), s);
    },
    oldest: function (s, rnd) {
      if (!HK.exactYear(s)) return null;
      var newest = rnd() < 0.5, set = [s];
      HK.decoys(s, rnd).forEach(function (o) {
        if (set.length >= 4 || o === s || !HK.exactYear(o)) return;
        if (newest ? o.y > s.y - 2 : o.y < s.y + 2) return; // atsakymas turi būti aiškiai seniausias / naujausias
        if (set.some(function (x) { return x.t === o.t; })) return;
        set.push(o);
      });
      if (set.length < 4) return null;
      var f = set.slice().sort(function (a, b) { return a.y - b.y; }).map(function (o) { return '„' + o.t + '“ – ' + o.y; }).join(', ');
      return makeQ(newest ? pick(rnd, ['Kuri iš šių dainų naujausia?', 'Kuri iš šių dainų pasirodė vėliausiai?']) :
        pick(rnd, ['Kuri iš šių dainų seniausia?', 'Kuri iš šių dainų pasirodė anksčiausiai?']), label(s), set.slice(1).map(label), rnd, f, s);
    },
    ev: function (s, rnd) {
      if (!s.ev) return null;
      var w = otherSongs(s, 3, rnd, function (o) { return !!o.ev; }).map(function (o) { return o.t; });
      if (w.length < 3) return null;
      var y = s.ev[0];
      var q = s.ev[1] === 'X' ? 'Kuri daina turėjo atstovauti Lietuvai atšauktoje ' + y + ' m. Eurovizijoje?' :
        pick(rnd, ['Kuri daina atstovavo Lietuvai Eurovizijoje ' + y + ' m.?', 'Su kuria daina Lietuva dalyvavo ' + y + ' m. Eurovizijoje?']);
      return makeQ(q, s.t, w, rnd, why(s.a, s, rnd), s);
    },
    evArtist: function (s, rnd) {
      if (!s.ev) return null;
      var w = distinctArtists(s.a, 3, rnd, function (o) { return !!o.ev; });
      if (w.length < 3) return null;
      var y = s.ev[0];
      var q = s.ev[1] === 'X' ? 'Kas turėjo atstovauti Lietuvai atšauktoje ' + y + ' m. Eurovizijoje?' :
        pick(rnd, ['Kas atstovavo Lietuvai Eurovizijoje ' + y + ' m.?', 'Kas ' + y + ' m. Eurovizijoje dainavo už Lietuvą?']);
      return makeQ(q, s.a, w, rnd, why('„' + s.t + '“', s, rnd), s);
    },
    evOdd: function (s, rnd) {
      if (s.ev) return null; // atsakymas – daina, kuri Eurovizijoje neskambėjo
      var w = otherSongs(s, 3, rnd, function (o) { return placed(o) || (!!o.ev && o.ev[1] === 'SF'); }).map(function (o) { return o.t; });
      if (w.length < 3) return null;
      return makeQ(pick(rnd, ['Kuri iš šių dainų NEATSTOVAVO Lietuvai Eurovizijoje?', 'Kuri iš šių dainų NESKAMBĖJO Eurovizijoje?']),
        s.t, w, rnd, why('„' + s.t + '“ (' + s.a + ')', s, rnd), s);
    },
    place: function (s, rnd) {
      if (!placed(s)) return null;
      var p = s.ev[1], w = [];
      HK.shuffle([-9, -6, -4, -3, -2, 2, 3, 4, 6, 9], rnd).forEach(function (d) {
        var x = p + d; if (w.length < 3 && x >= 1 && x <= 26) w.push(x + ' vieta');
      });
      return makeQ(pick(rnd, ['Kurią vietą Eurovizijos finale užėmė „' + s.t + '“ (' + s.ev[0] + ' m.)?',
        'Kelinta Eurovizijos finale liko „' + s.t + '“ (' + s.ev[0] + ' m.)?']), p + ' vieta', w, rnd, HK.fact(s, rnd), s);
    },
    evBest: function (s, rnd) {
      if (!placed(s)) return null;
      var set = [s], used = {};
      used[s.ev[1]] = 1;
      HK.decoys(s, rnd).forEach(function (o) {
        if (set.length >= 4 || o === s || !placed(o) || used[o.ev[1]]) return;
        set.push(o); used[o.ev[1]] = 1;
      });
      if (set.length < 4) return null;
      var sorted = set.slice().sort(function (a, b) { return a.ev[1] - b.ev[1]; });
      var worst = rnd() < 0.35, ans = worst ? sorted[3] : sorted[0];
      var f = sorted.map(function (o) { return '„' + o.t + '“ – ' + o.ev[1] + ' vieta (' + o.ev[0] + ')'; }).join(', ');
      return makeQ(worst ? 'Kuri iš šių dainų Eurovizijos finale liko žemiausiai?' : 'Kuri iš šių dainų Eurovizijos finale užėmė aukščiausią vietą?',
        ans.t, set.filter(function (o) { return o !== ans; }).map(function (o) { return o.t; }), rnd, f, ans);
    },
    mama: function (s, rnd) {
      if (!s.mama) return null;
      var w = otherSongs(s, 3, rnd, function (o) { return o.mama !== s.mama; }).map(function (o) { return o.t; });
      return makeQ(pick(rnd, ['Kuri daina laimėjo M.A.M.A. ' + s.mama + ' „Metų dainos“ apdovanojimą?', 'Kuri daina išrinkta M.A.M.A. ' + s.mama + ' metų daina?']),
        s.t, w, rnd, why(s.a, s, rnd), s);
    },
    emoji: function (s, rnd) {
      if (!s.e) return null;
      var w = otherSongs(s, 3, rnd).map(function (o) { return o.t; });
      return makeQ(pick(rnd, ['Kurią dainą slepia šie emodži?', 'Kokia daina užšifruota emodži?', 'Atspėk dainą iš emodži']) + '\n' + s.e,
        s.t, w, rnd, why(s.a, s, rnd), s);
    },
    /* „Apie kurią dainą šis faktas?“ – faktas rodomas kaip citata (q.x) */
    fact: function (s, rnd) {
      var x = HK.fact(s, rnd);
      if (!x) return null;
      var w = [], arts = [s.a], nx = HK.norm(x);
      var yrs = (x.match(/(19|20)\d\d/g) || []).map(Number);
      HK.decoys(s, rnd).forEach(function (o) {
        if (w.length >= 3 || o === s || !!o.ev !== !!s.ev) return; // eurovizinis faktas – tarp eurovizinių dainų
        if (arts.some(function (a) { return overlap(a, o.a); }) || mentions(x, o) || namesTitle(nx, o)) return;
        // kad faktas netiktų ir kitam variantui: tie patys metai ar tas pats Eurovizijos miestas
        if (yrs.some(function (y) { return o.y === y || o.mama === y || (o.ev && o.ev[0] === y); })) return;
        if (o.ev && EV_CITY[o.ev[0]] && nx.indexOf(HK.norm(EV_CITY[o.ev[0]])) >= 0) return;
        arts.push(o.a); w.push(o);
      });
      if (w.length < 3) return null;
      var q = makeQ(pick(rnd, ['Apie kurią dainą šis faktas?', 'Kuriai dainai tinka šis faktas?', 'Apie kurią dainą kalbama?']),
        label(s), w.map(label), rnd, HK.fact(s, rnd, [x]), s);
      q.x = x;
      return q;
    }
  };
  var KINDS = ['artist', 'artist', 'song', 'year', 'year', 'yearRev', 'oldest', 'ev', 'evArtist', 'place', 'evBest', 'evOdd',
    'mama', 'emoji', 'emoji', 'fact', 'fact', 'fact', 'trivia', 'trivia', 'trivia'];
  function triviaKey(t) { return 't' + HK.hash(t.q); }

  /* n klausimų iš pasirinktų paketų dainų. Pirmiau imamos dainos ir klausimai, kurių seniausiai nematei. */
  HK.makeQuestions = function (n, packs, rnd) {
    rnd = rnd || Math.random;
    var pool = HK.freshSongs(HK.pool(packs), rnd), inPool = {};
    pool.forEach(function (s) { inPool[s.id] = 1; });
    var trivia = HK.fresh(HK.TRIVIA.filter(function (t) { return !t.id || inPool[t.id]; }), triviaKey, rnd);
    var used = {}, out = [], guard = 0, k = 0;
    var kinds = HK.shuffle(KINDS, rnd);
    while (out.length < n && guard++ < 800) {
      var kind = kinds[k++ % kinds.length];
      if (k % kinds.length === 0) kinds = HK.shuffle(KINDS, rnd);
      var q = null;
      if (kind === 'trivia') {
        var t = trivia.shift();
        if (t) { q = makeQ(t.q, t.a, t.o, rnd, t.f, t.id ? HK.byId[t.id] : null); HK.saw(triviaKey(t)); }
      } else {
        for (var j = 0; j < pool.length && !q; j++) {
          var s = pool[j];
          if (used[kind + s.id] || used['any' + s.id] > 1) continue;
          q = GEN[kind](s, rnd);
          if (q) {
            var who = q.s || s;
            used[kind + s.id] = 1; used['any' + who.id] = (used['any' + who.id] || 0) + 1;
            if (who !== s) used['any' + s.id] = (used['any' + s.id] || 0) + 1;
            pool.push(pool.splice(j, 1)[0]);
          }
        }
      }
      if (q) {
        q.kind = kind; out.push(q);
        if (q.s) HK.sawSong(q.s);
      }
    }
    return out;
  };
  /* klausimo tekstas HTML: pirmoji eilutė – klausimas, antroji – emodži, q.x – citata (faktas) */
  HK.qHtml = function (q) {
    var t = q.q.split('\n');
    return esc(t[0]) + (t[1] ? '<span class="q-emoji">' + esc(t[1]) + '</span>' : '') +
      (q.x ? '<span class="q-x">' + esc(q.x) + '</span>' : '');
  };

  /* ======================================================================
   * Paieška su pasiūlymais (spėjimams)
   * ====================================================================== */
  HK.autocomplete = function (input, list, songs, onPick, isBlocked) {
    var items = songs.map(function (s) {
      return {s: s, key: HK.norm(s.t + ' ' + s.a), label: s.t, sub: s.a};
    }).sort(function (a, b) { return a.label.localeCompare(b.label, 'lt'); });
    var shown = [];
    function close() { list.innerHTML = ''; list.classList.remove('on'); shown = []; }
    function open(all) {
      var q = HK.norm(input.value), toks = q ? q.split(' ') : [];
      if (!q && !all) { close(); return; }
      shown = items.filter(function (it) {
        return toks.every(function (t) { return it.key.indexOf(t) >= 0; });
      }).slice(0, 60);
      if (!shown.length) {
        list.innerHTML = '<p class="ac-none">Tokios dainos sąraše nėra</p>';
      } else {
        list.innerHTML = shown.map(function (it, i) {
          var bad = isBlocked && isBlocked(it.s);
          return '<button type="button" class="ac-opt' + (bad ? ' bad' : '') + '" data-i="' + i + '"' + (bad ? ' disabled' : '') + '>' +
            '<b>' + esc(it.label) + '</b><span>' + esc(it.sub) + '</span></button>';
        }).join('');
      }
      list.classList.add('on');
    }
    input.addEventListener('input', function () { open(false); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        if (!list.classList.contains('on')) open(true);
        var f = list.querySelector('.ac-opt:not([disabled])');
        if (f) { HK.focus(f); e.preventDefault(); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var first = shown.filter(function (it) { return !(isBlocked && isBlocked(it.s)); })[0];
        if (first) { onPick(first.s); close(); }
        else if (input.value.trim()) HK.toast('Pasirink dainą iš sąrašo');
      } else if (e.key === 'Escape' && list.classList.contains('on')) { close(); e.stopPropagation(); }
    });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('.ac-opt');
      if (!b || b.disabled) return;
      onPick(shown[+b.getAttribute('data-i')].s); close();
    });
    list.addEventListener('keydown', function (e) {
      var b = e.target.closest('.ac-opt');
      if (!b) return;
      var opts = HK.$$('.ac-opt:not([disabled])', list), i = opts.indexOf(b);
      if (e.key === 'ArrowDown' && opts[i + 1]) { HK.focus(opts[i + 1]); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'ArrowUp') { HK.focus((opts[i - 1] || input)); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'Escape') { close(); HK.focus(input); e.stopPropagation(); }
    });
    return {open: open, close: close};
  };

  /* ======================================================================
   * ATSPĖK DAINĄ – 6 užuominų sluoksniai (Bandle / Songless idėja be garso)
   * ====================================================================== */
  HK.LAYERS = [
    {k: 'e', label: 'Emodži'},
    {k: 'y', label: 'Metai ir žanras'},
    {k: 'f', label: 'Faktas'},
    {k: 'f2', label: 'Dar vienas faktas'},
    {k: 'a', label: 'Atlikėjas'},
    {k: 't', label: 'Pavadinimas kita kalba'}
  ];
  /* paskutinė užuomina – pavadinimas atsitiktine kalba (latviškai, lenkiškai, ispaniškai ar vokiškai; HK.TR duomenyse) */
  HK.trPick = function (s, rnd) {
    var tr = (HK.TR || {})[s.id], ok = [];
    (tr || []).forEach(function (t, i) { if (t && HK.TRL[i]) ok.push(i); });
    if (!ok.length) return null;
    var i = ok[Math.floor(rnd() * ok.length)];
    return {lang: HK.TRL[i].name, text: tr[i]};
  };
  function wordsNote(t) {
    var n = t.split(/\s+/).filter(Boolean).length;
    return 'Pavadinimą sudaro ' + n + ' ' + HK.plural(n, 'žodis', 'žodžiai', 'žodžių');
  }
  HK.layerValue = function (s, k, facts, tr) {
    facts = facts || HK.facts(s);
    if (k === 'e') return '<span class="emoji">' + esc(s.e) + '</span>';
    // be metų, žanro ir kalbos eilutė liktų tuščia – tada bent pasakom, kiek žodžių pavadinime
    if (k === 'y') return esc([HK.yearLabel(s) || HK.decade(s), HK.GENRES[s.g] || '', HK.LANGS[s.l] || ''].filter(Boolean).join(' · ') || wordsNote(s.t));
    if (k === 'f') return esc(facts[0] || wordsNote(s.t));
    if (k === 'f2') return esc(facts[1] || (s.alb && HK.norm(s.alb) !== HK.norm(s.t) ? 'Iš albumo „' + s.alb + '“' : wordsNote(s.t)));
    if (k === 'a') return '<b>' + esc(s.a) + '</b>';
    if (k === 't') return tr ? '<span class="trl"><small>' + esc(tr.lang) + '</small><b>„' + esc(tr.text) + '“</b></span>' : esc(wordsNote(s.t));
    return '';
  };

  HK.dailySong = function (d) {
    var n = HK.dayNumber(d);
    // dienos daina – užuominų žaidimas: tik dainos su emodži ir faktu; „solo“ paketų (pvz. kalėdinių) dainos nepatenka
    var pool = HK.pool([]).filter(function (s) { return !(s.p || []).length && s.d <= 2 && s.e && HK.facts(s).length; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    var L = pool.length, idx = ((n - 1) % L + L) % L, cycle = Math.floor((n - 1) / L);
    return HK.shuffle(pool, HK.rng(HK.hash('hk-daily-' + cycle)))[idx];
  };
  HK.dailyState = function () {
    return HK.store.get('daily', {results: {}, streak: 0, best: 0, played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0], last: null});
  };
  HK.saveDaily = function (song, marks, ok, labels) {
    var d = HK.dailyState(), key = HK.today();
    if (d.results[key]) return d;
    var y = new Date(); y.setDate(y.getDate() - 1);
    var cont = d.last === HK.today(y);
    d.results[key] = {id: song.id, marks: marks, ok: ok, n: HK.dayNumber(), labels: labels || []};
    d.played++;
    if (ok) { d.won++; d.dist[marks.length - 1]++; d.streak = cont ? d.streak + 1 : 1; d.best = Math.max(d.best, d.streak); }
    else d.streak = 0;
    d.last = key;
    var keys = Object.keys(d.results).sort();
    while (keys.length > 90) delete d.results[keys.shift()];
    HK.store.set('daily', d);
    return d;
  };
  HK.shareText = function (n, marks, ok) {
    var sq = marks.map(function (m) { return m === 'ok' ? '🟩' : m === 'skip' ? '⬛' : '🟥'; });
    while (sq.length < 6) sq.push('⬜');
    return 'Hitų kova – dienos daina #' + n + '\n' + sq.join('') + '  ' + (ok ? marks.length : 'X') + '/6';
  };

  HK.games.clue = function (opts) {
    var match = new HK.Match(opts.players || ['Tu']);
    var daily = !!opts.daily;
    // užuominų žaidimui reikia emodži ir bent vieno fakto – dainos be jų čia nežaidžiamos
    var deck = daily ? [HK.dailySong()] : HK.freshSongs(HK.pool(opts.packs).filter(function (s) { return s.e && HK.facts(s).length; }));
    var total = daily ? 1 : Math.min(deck.length, (opts.rounds || 5) * match.players.length);
    var done = 0, st = null, root = null, ac = null;
    var candidates = HK.allSongs();

    function newRound() {
      var song = deck[done % deck.length];
      var rnd = daily ? HK.rng(HK.hash('hk-daily-f-' + HK.dayNumber())) : Math.random;
      st = {song: song, att: 1, marks: [], wrong: {}, over: false, ok: false, facts: HK.shuffle(HK.facts(song), rnd)};
      st.tr = HK.trPick(song, rnd); // dienos dainai – ta pati kalba visiems (rnd pagal dieną)
      if (!daily) HK.sawSong(song);
      draw();
    }
    function pts() { return 7 - st.marks.length; }
    function draw() {
      var s = st.song, p = match.cur();
      var shown = st.over ? 6 : st.att;
      var layers = HK.LAYERS.map(function (L, i) {
        var on = i < shown;
        return '<li class="layer' + (on ? ' on' : '') + (i === shown - 1 && !st.over ? ' now' : '') + '">' +
          '<span class="l-n">' + (i + 1) + '</span><div class="l-body"><p class="l-lab">' + L.label +
          (on ? '' : ' · ' + (6 - i) + ' tšk.') + '</p>' +
          (on ? '<div class="l-val">' + HK.layerValue(s, L.k, st.facts, st.tr) + '</div>' : '<div class="l-val lock">' + (i === shown ? 'Atsidarys po kito spėjimo' : 'Užrakinta') + '</div>') +
          '</div></li>';
      }).join('');
      var pips = [0, 1, 2, 3, 4, 5].map(function (i) {
        var m = st.marks[i];
        return '<i class="pip ' + (m || (i === st.marks.length && !st.over ? 'cur' : '')) + '"></i>';
      }).join('');
      var tries = st.marks.map(function (m, i) {
        if (m === 'ok') return '';
        return '<li class="' + m + '">' + (m === 'skip' ? 'Praleista' : esc(st.guessLabels[i])) + '</li>';
      }).join('');
      var side;
      if (!st.over) {
        side = '<div class="guess"><label for="guess-in">Kokia tai daina?</label>' +
          '<div class="ac"><input id="guess-in" type="text" autocomplete="off" spellcheck="false" placeholder="Rašyk pavadinimą arba atlikėją…" autofocus>' +
          '<button type="button" class="btn ghost ac-all" data-act="all" aria-label="Rodyti visas dainas">Visos</button>' +
          '<div class="ac-list" role="listbox"></div></div>' +
          '<div class="row"><button class="btn" data-act="skip">Praleisti <small>+ užuomina</small></button></div>' +
          '<p class="hint">Dabar spėjus – <b>' + HK.pts(pts()) + '</b></p></div>';
      } else {
        side = '<div class="reveal ' + (st.ok ? 'ok' : 'bad') + '">' +
          '<p class="kicker">' + (st.ok ? 'Atspėta! +' + HK.pts(pts()) : 'Neatspėta') + '</p>' +
          '<h3>' + esc(s.t) + '</h3><p class="by">' + esc([s.a, HK.yearLabel(s) || HK.decade(s)].filter(Boolean).join(' · ')) + '</p>' +
          (st.facts[2] || st.facts[0] ? '<p class="fact">' + esc(st.facts[2] || st.facts[0]) + '</p>' : '') + HK.listenHtml(s) +
          (daily ? '<div class="share"><pre>' + esc(HK.shareText(HK.dayNumber(), st.marks, st.ok)) + '</pre>' +
            '<button class="btn" data-act="share">Kopijuoti rezultatą</button></div>' : '') +
          '<button class="btn pri big" data-act="next" autofocus>' + (daily ? 'Į pradžią' : done + 1 >= total ? 'Rezultatai' : 'Kita daina') + '</button></div>';
      }
      root.innerHTML = '<div class="g-top"><div><p class="kicker">' +
        (daily ? 'Dienos daina #' + HK.dayNumber() : 'Daina ' + (Math.floor(done / match.players.length) + 1) + ' iš ' + Math.ceil(total / match.players.length)) +
        '</p>' + (match.solo() ? '' : HK.chip(p)) + '</div>' +
        (daily ? '' : '<div class="g-score"><b>' + p.score + '</b><span>tšk.</span></div>') + '</div>' +
        HK.scoreboard(match, match.turn % match.players.length) +
        '<div class="clue-main"><ol class="layers">' + layers + '</ol><div class="clue-side"><div class="pips" aria-label="Bandymai">' + pips + '</div>' +
        side + (tries ? '<ul class="tries">' + tries + '</ul>' : '') + '</div></div>';
      if (!st.over) {
        var input = HK.$('#guess-in', root), list = HK.$('.ac-list', root);
        ac = HK.autocomplete(input, list, candidates, guess, function (c) { return !!st.wrong[c.id]; });
        if (!HK.isTouch) HK.focus(input);
      } else {
        var nb = HK.$('[data-act="next"]', root);
        if (nb) HK.focus(nb);
      }
    }
    function step(mark, label) {
      st.marks.push(mark);
      st.guessLabels = st.guessLabels || [];
      st.guessLabels[st.marks.length - 1] = label || '';
      if (mark === 'ok') { st.over = true; st.ok = true; }
      else if (st.marks.length >= 6) { st.over = true; st.ok = false; }
      else st.att++;
      if (st.over) finishRound();
      draw();
    }
    function guess(c) {
      if (st.over) return;
      if (c.id === st.song.id) { HK.sfx('ok'); step('ok'); }
      else { HK.sfx('bad'); st.wrong[c.id] = 1; step('bad', c.t + ' – ' + c.a); }
    }
    function finishRound() {
      var p = match.cur();
      if (st.ok) { p.score += pts(); p.right++; } else p.wrong++;
      if (daily) {
        HK.saveDaily(st.song, st.marks, st.ok, st.guessLabels);
        if (st.ok) HK.sfx('win');
      }
    }
    function next() {
      if (HK.yt) HK.yt.close();
      done++;
      if (done >= total) {
        if (daily) { HK.go('home'); return; }
        HK.finish({mode: 'clue', match: match, opts: opts});
        return;
      }
      match.next();
      start();
    }
    function start() {
      if (match.solo() || daily) newRound();
      else { root.innerHTML = ''; HK.turnSplash(root, match, 'Daina ' + (Math.floor(done / match.players.length) + 1) + ' – spėja', newRound); }
    }
    return {
      title: daily ? 'Dienos daina' : 'Atspėk dainą',
      render: function () { return '<section class="game clue" id="g"></section>'; },
      mount: function (v) {
        root = HK.$('#g', v);
        if (daily) {
          var res = HK.dailyState().results[HK.today()];
          if (res) {
            var ds = HK.byId[res.id] || deck[0];
            st = {song: ds, att: res.marks.length, marks: res.marks, wrong: {}, over: true, ok: res.ok,
              facts: HK.shuffle(HK.facts(ds), HK.rng(HK.hash('hk-daily-f-' + HK.dayNumber()))),
              guessLabels: res.labels && res.labels.length ? res.labels : res.marks.map(function (m) { return m === 'bad' ? 'Neteisingas spėjimas' : ''; })};
            if (res.ok) match.players[0].score = 7 - res.marks.length;
            draw();
            return;
          }
        }
        start();
      },
      acts: {
        skip: function () { if (!st.over) { HK.sfx('reveal'); step('skip'); } },
        next: next,
        all: function () { if (ac) { ac.open(true); var f = HK.$('.ac-opt', root); if (f) HK.focus(f); } },
        share: function () { HK.copy(HK.shareText(HK.dayNumber(), st.marks, st.ok)); }
      },
      back: function () { HK.confirmQuit(); }
    };
  };

  /* ======================================================================
   * VIKTORINA – 4 atsakymai, greitis duoda taškų (SongTrivia idėja)
   * ====================================================================== */
  HK.games.trivia = function (opts) {
    var match = new HK.Match(opts.players || ['Tu']);
    var total = (opts.rounds || 10) * match.players.length;
    var qs = HK.makeQuestions(total, opts.packs);
    total = qs.length;
    var limit = opts.time || 0; // sekundės, 0 – be laiko
    var i = 0, st = null, root = null, timer = null;

    function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
    function draw() {
      var q = qs[i], p = match.cur();
      root.innerHTML = '<div class="g-top"><div><p class="kicker">Klausimas ' + (Math.floor(i / match.players.length) + 1) + ' iš ' +
        Math.ceil(total / match.players.length) + '</p>' + (match.solo() ? '' : HK.chip(p)) + '</div>' +
        '<div class="g-score"><b>' + p.score + '</b><span>tšk.</span></div></div>' +
        HK.scoreboard(match, match.turn % match.players.length) +
        (limit ? '<div class="timer"><i id="tbar"></i></div>' : '') +
        '<h2 class="q">' + HK.qHtml(q) + '</h2>' +
        '<div class="opts">' + q.o.map(function (o, k) {
          return '<button class="opt" data-act="ans" data-i="' + k + '"><kbd>' + (k + 1) + '</kbd><span>' + esc(o) + '</span></button>';
        }).join('') + '</div><div class="after" id="after"></div>';
      st = {t0: Date.now(), done: false};
      if (limit) {
        var bar = HK.$('#tbar', root), lastSec = limit;
        timer = setInterval(function () {
          var left = limit - (Date.now() - st.t0) / 1000;
          bar.style.width = Math.max(0, left / limit * 100) + '%';
          if (left <= 3 && Math.ceil(left) < lastSec) { lastSec = Math.ceil(left); HK.sfx('tick'); }
          if (left <= 0) { stopTimer(); answer(-1); }
        }, 100);
      }
    }
    function answer(k) {
      if (st.done) return;
      st.done = true; stopTimer();
      var q = qs[i], p = match.cur(), ok = k === q.a, gain = 0;
      if (ok) {
        var left = limit ? Math.max(0, limit - (Date.now() - st.t0) / 1000) : 0;
        gain = 100 + (limit ? Math.round(100 * left / limit) : 0);
        p.score += gain; p.right++; HK.sfx('ok');
      } else { p.wrong++; HK.sfx('bad'); }
      HK.$$('.opt', root).forEach(function (b, j) {
        b.disabled = true;
        if (j === q.a) b.classList.add('right');
        else if (j === k) b.classList.add('wrong');
      });
      var gs = HK.$('.g-score b', root); if (gs) gs.textContent = p.score;
      HK.$('#after', root).innerHTML = '<p class="verdict ' + (ok ? 'ok' : 'bad') + '">' +
        (ok ? 'Teisingai! +' + gain : k < 0 ? 'Laikas baigėsi' : 'Neteisingai') + '</p>' +
        (q.f ? '<p class="fact">' + esc(q.f) + '</p>' : '') +
        (q.s ? HK.listenHtml(q.s) : '') +
        '<button class="btn pri big" data-act="next">' + (i + 1 >= total ? 'Rezultatai' : 'Toliau') + '</button>';
      var nb = HK.$('[data-act="next"]', root); if (nb) HK.focus(nb, {preventScroll: true});
    }
    function next() {
      if (HK.yt) HK.yt.close();
      i++;
      if (i >= total) { HK.finish({mode: 'trivia', match: match, opts: opts}); return; }
      match.next();
      start();
    }
    function start() {
      if (match.solo()) draw();
      else { root.innerHTML = ''; HK.turnSplash(root, match, 'Klausimas ' + (Math.floor(i / match.players.length) + 1) + ' – atsako', draw); }
    }
    return {
      title: 'Viktorina',
      render: function () { return '<section class="game trivia" id="g"></section>'; },
      mount: function (v) { root = HK.$('#g', v); if (!qs.length) { HK.go('home'); return; } start(); },
      unmount: stopTimer,
      acts: {
        ans: function (el) { answer(+el.getAttribute('data-i')); },
        next: function () { if (st && st.done) next(); }
      },
      key: function (e, typing) {
        if (typing || !st) return false;
        if (!st.done && /^[1-4]$/.test(e.key)) { answer(+e.key - 1); return true; }
        if (!st.done && /^[a-d]$/i.test(e.key)) { answer('abcd'.indexOf(e.key.toLowerCase())); return true; }
        return false;
      },
      back: function () { HK.confirmQuit(); }
    };
  };

  /* ======================================================================
   * LAIKO JUOSTA – kaip „Hitster“ ir „Muzikinis žaidimas“: kiekvienas renka savo juostą.
   * Su „YouTube“ kortelė užversta: groja daina, o pavadinimo nematai. Nutempk kortelę į vietą (arba spausk „Čia“)
   * ir atversk. Atspėjęs atlikėją ir pavadinimą gauni žetoną; žetonai – praleisti dainą, mesti iššūkį kito ėjimui,
   * gauti kortelę be spėjimo. Be „YouTube“ (pvz. claude.ai) kortelė atversta – matai pavadinimą, bet ne metus.
   * ====================================================================== */
  /* Žetonai – kaip „Muzikinio žaidimo“ specialios kortos: retos ir užsidirbamos žinojimu. Žetoną gauni tik atpažinęs skambančią dainą
     (pasirinkęs ją paieškoje prieš dedant kortelę; tikrinama atvertus). Pradžioje 0, daugiausia 3 – kad su jais nebūtų per lengva laimėti. */
  HK.TL = {start: 0, max: 3, skip: 2, challenge: 1, clip: 1200}; // daina skamba iki galo; „Be spėjimo“ nebėra – per stiprus
  HK.tlFits = function (line, k, y) { return (!line[k - 1] || line[k - 1].y <= y) && (!line[k] || y <= line[k].y); };
  HK.tlInsert = function (line, card) {
    for (var k = 0; k <= line.length; k++) if (HK.tlFits(line, k, card.y)) { line.splice(k, 0, card); return k; }
    line.push(card); return line.length - 1;
  };
  /* Žetonas – auksinė moneta su nata (piešinys, ne simbolis – visur atrodo vienodai) */
  var COIN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="11" fill="#F0A800" stroke="#7A4F00" stroke-width="2"/>' +
    '<circle cx="12" cy="12" r="8.2" fill="#FFD95E" stroke="#C98A00" stroke-width="1.2"/><path d="M10.4 15.4V7.6l5-1.4v7.6" fill="none" stroke="#5B3A00" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<circle cx="8.8" cy="15.6" r="2.1" fill="#5B3A00"/><circle cx="13.8" cy="14" r="2.1" fill="#5B3A00"/></svg>';
  HK.tokensHtml = function (n, cls) {
    var h = '';
    for (var k = 0; k < n; k++) h += '<i class="coin">' + COIN + '</i>';
    return '<span class="tok' + (cls ? ' ' + cls : '') + '" title="Žetonai" aria-label="Žetonų: ' + n + '">' + (n ? h : '<em>0</em>') + '</span>';
  };
  /* Žetonų langeliai (viršuje): turimi – auksinės monetos, trūkstami – tušti brūkšniuoti ratukai, todėl 0 aiškiai skiriasi.
     fx.gain – tiek naujų monetų įkrenta į savo vietas, fx.lost – tiek išleistų ištirpsta. */
  HK.tokenSlots = function (n, cls, fx) {
    var max = HK.TL.max, h = '', gain = (fx && fx.gain) || 0, lost = (fx && fx.lost) || 0;
    for (var k = 0; k < Math.max(max, n); k++) {
      if (k < n) h += '<i class="coin' + (k >= n - gain ? ' fall' : '') + '">' + COIN + '</i>';
      else if (k < n + lost) h += '<i class="hole spent">' + COIN + '</i>';
      else h += '<i class="hole"></i>';
    }
    return '<span class="tok slots' + (cls ? ' ' + cls : '') + (n ? '' : ' none') + '" title="Žetonai" aria-label="Žetonų: ' + n + ' iš ' + max + '">' + h + '</span>';
  };
  /* Žetonas gautas: per visą ekraną nukrenta kelios monetos, viduryje – didelė su „+1“ (matyti ir nuslinkus žemyn) */
  HK.coinFx = function () {
    var old = document.getElementById('coinfx'), d = document.createElement('div'), h = '';
    if (old) old.parentNode.removeChild(old);
    d.id = 'coinfx'; d.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 8; i++) h += '<i style="left:' + (6 + i * 11.5 + Math.random() * 5).toFixed(1) + '%;animation-delay:' + (Math.random() * 0.4).toFixed(2) + 's">' + COIN + '</i>';
    d.innerHTML = h + '<b>' + COIN + '<span>+1</span></b>';
    document.body.appendChild(d);
    HK.sfx('coin');
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1900);
  };
  HK.livesHtml = function (n, max) {
    var h = '';
    for (var k = 0; k < (max || 3); k++) h += '<i' + (k < n ? ' class="on">♥' : '>♡') + '</i>';
    return '<span class="lives" aria-label="Gyvybių: ' + n + '">' + h + '</span>';
  };
  /* Viršuje rodomi žetonai ir gyvybės – mygtukas; paspaudus paaiškinama, kaip jie veikia */
  HK.tlStatHtml = function (tokens, lives, act, fx) {
    if (tokens == null && lives == null) return '';
    return '<button type="button" class="tl-stat" data-act="' + (act || 'help') + '" aria-label="Kaip veikia ' + (tokens != null ? 'žetonai' + (lives != null ? ' ir gyvybės' : '') : 'gyvybės') + '">' +
      (tokens != null ? '<span class="st"><small>Žetonai</small>' + HK.tokenSlots(tokens, null, fx) + '</span>' : '') +
      (lives != null ? '<span class="st"><small>Gyvybės</small>' + HK.livesHtml(lives) + '</span>' : '') +
      '<span class="st-q" aria-hidden="true">?</span></button>';
  };
  /* Vinilas – grojimo mygtukas: daina pasileidžia tik jį paspaudus (kaip „Muzikiniame žaidime“ – nuskenavus kortelę), dar kartą – sustoja */
  HK.spinBtn = function (on, act) {
    return '<button type="button" class="tm-play spin-b' + (on ? ' on' : '') + '" data-act="' + act + '" aria-label="' + (on ? 'Sustabdyti dainą' : 'Groti dainą') + '">' +
      HK.vinyl(on, 'tm-vin') + '<span class="playbtn' + (on ? ' on' : '') + '" aria-hidden="true"><span></span></span></button>';
  };
  HK.spinSet = function (box, on) { // pakeičia būseną nepiešiant iš naujo (kad neprapultų fokusas ar rašomas tekstas)
    HK.$$('.spin-b', box).forEach(function (b) {
      b.classList.toggle('on', on);
      b.setAttribute('aria-label', on ? 'Sustabdyti dainą' : 'Groti dainą');
      HK.$$('.vin, .playbtn', b).forEach(function (x) { x.classList.toggle('on', on); });
    });
  };
  HK.tlHelp = function (o) { // trumpai: gyvybės, kaip gauti žetoną, už ką mokėti
    var T = HK.TL, li = function (b, t) { return '<li><b>' + b + '</b> ' + t + '</li>'; };
    var livesRow = o.solo ? '<div class="help-row">' + HK.livesHtml(3) + '<p><b>Gyvybės.</b> Ne ta vieta – viena dingsta. Tikslas – teisingai sudėti ' + o.goal + ' ' + HK.plural(o.goal, 'kortelę', 'korteles', 'kortelių') + '.</p></div>' : '';
    var end = '<div class="row end"><button class="btn pri" data-close>Supratau</button></div>';
    if (o.tokens === false) { // dainos negroja – žetonų nėra
      HK.modal('<h3>Kaip veikia</h3>' + livesRow + '<p class="help-note">Žetonai atsiranda tik kai dainos skamba.</p>' + end);
      return;
    }
    HK.modal('<h3>Kaip veikia</h3>' + livesRow +
      '<div class="help-row">' + HK.tokenSlots(2) + '<p><b>Žetonai</b> – pagalba, kai daina sunki. Pradžioje ' + (T.start ? 'turi ' + T.start : 'jų neturi') + ', daugiausia – ' + T.max + '.</p></div>' +
      (o.hide ? '<p class="help-sub">Kaip gauti</p><ul class="help-list">' +
        li('„Žinau dainą“ +1.', 'Įrašyk pavadinimą ir atlikėją – reikia abiejų. Gali taisyti, kol kortelė neatversta.') +
        li('Žaidimas suklydo?', 'Atvertus spausk „Įskaityti“ arba „Neįskaityti“.') + '</ul>' : '') +
      '<p class="help-sub">Už ką mokėti</p><ul class="help-list">' +
        li('Praleisti – ' + T.skip + '.', 'Gauni kitą dainą. Galima ir jau padėjus kortelę.') +
        (o.solo ? '' : li('Iššūkis – ' + T.challenge + '.', 'Kitas padėjo ne ten? Parodyk savo vietą – pataikęs pasiimi kortelę.')) + '</ul>' + end);
  };
  /* Pasiūlymai vienam laukui – tik pavadinimai arba tik atlikėjai: padeda neapsirikti rašant, bet neišduoda kitos pusės.
     Rodomi nuo 2 raidžių, ne daugiau 6; rašyti galima ir savaip. */
  var SUGG = null;
  function rawArtists(a) {
    return String(a || '').split(/\s*,\s*|\s+&\s+|\s+ir\s+|\s+feat\.?\s+|\s+ft\.?\s+|\s+x\s+|\s*\+\s*/i).map(function (x) { return x.trim(); });
  }
  HK.suggestLists = function () {
    if (SUGG) return SUGG;
    var t = {}, a = {}, T = [], A = [];
    HK.SONGS.forEach(function (s) {
      var k = HK.norm(s.t);
      if (k && !t[k]) { t[k] = 1; T.push(s.t); }
      rawArtists(s.a).forEach(function (x) { var n = HK.norm(x); if (n.length > 1 && !a[n]) { a[n] = 1; A.push(x); } });
    });
    var lt = function (x, y) { return x.localeCompare(y, 'lt'); };
    SUGG = {t: T.sort(lt), a: A.sort(lt)};
    return SUGG;
  };
  HK.suggest = function (input, list, values, onPick) {
    var items = values.map(function (v) { return {v: v, k: HK.norm(v)}; }), shown = [];
    function close() { list.innerHTML = ''; list.classList.remove('on'); shown = []; }
    function open() {
      var q = HK.norm(input.value), toks = q ? q.split(' ') : [];
      if (q.length < 2 || items.some(function (it) { return it.k === q; })) { close(); return; } // įrašyta visa – sąrašas nebetrukdo
      shown = items.filter(function (it) { return toks.every(function (t) { return (' ' + it.k).indexOf(' ' + t) >= 0; }); }); // nuo žodžio pradžios
      shown = shown.filter(function (it) { return it.k.indexOf(q) === 0; }).concat(shown.filter(function (it) { return it.k.indexOf(q) !== 0; })).slice(0, 6);
      if (!shown.length) { close(); return; }
      list.innerHTML = shown.map(function (it, i) { return '<button type="button" class="ac-opt" data-i="' + i + '"><b>' + esc(it.v) + '</b></button>'; }).join('');
      list.classList.add('on');
    }
    input.addEventListener('input', open);
    input.addEventListener('blur', function () { setTimeout(function () { if (!list.contains(document.activeElement)) close(); }, 250); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && shown.length) { var f = list.querySelector('.ac-opt'); if (f) { HK.focus(f); e.preventDefault(); } }
      else if (e.key === 'Escape') { e.stopPropagation(); if (shown.length) close(); else input.blur(); } // rašant neklausiam „Baigti žaidimą?“
      else if (e.key === 'Enter') { e.preventDefault(); close(); }
    });
    list.addEventListener('mousedown', function (e) { e.preventDefault(); }); // laukas neprarandą fokuso, kol spaudžiamas pasiūlymas
    list.addEventListener('click', function (e) {
      var b = e.target.closest('.ac-opt');
      if (!b) return;
      input.value = shown[+b.getAttribute('data-i')].v; close();
      if (onPick) onPick(input.value);
      HK.focus(input);
    });
    list.addEventListener('keydown', function (e) {
      var b = e.target.closest('.ac-opt');
      if (!b) return;
      var opts = HK.$$('.ac-opt', list), i = opts.indexOf(b);
      if (e.key === 'ArrowDown' && opts[i + 1]) { HK.focus(opts[i + 1]); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'ArrowUp') { HK.focus(opts[i - 1] || input); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'Escape') { close(); HK.focus(input); e.stopPropagation(); }
    });
  };
  HK.guessFields = function (p, g) {
    g = g || {t: '', a: ''};
    return '<div class="tl-guess" role="group" aria-label="Kokia tai daina? Atspėjus – 1 žetonas">' +
      '<div class="gf ac"><input id="' + p + '-gt" type="text" autocomplete="off" spellcheck="false" maxlength="60" placeholder="Daina" aria-label="Dainos pavadinimas" value="' + esc(g.t || '') + '">' +
      '<div class="ac-list" role="listbox"></div></div>' +
      '<div class="gf ac"><input id="' + p + '-ga" type="text" autocomplete="off" spellcheck="false" maxlength="60" placeholder="Atlikėjas" aria-label="Atlikėjas" value="' + esc(g.a || '') + '">' +
      '<div class="ac-list" role="listbox"></div></div>' +
      '<p class="gf-note">Reikia abiejų · gali taisyti, kol kortelė neatversta</p></div>';
  };
  HK.mountGuess = function (root, p, g, onChange) {
    var L = HK.suggestLists();
    [['gt', 't', L.t], ['ga', 'a', L.a]].forEach(function (x) {
      var inp = HK.$('#' + p + '-' + x[0], root);
      if (!inp) return;
      var set = function () { g[x[1]] = inp.value.slice(0, 60); if (onChange) onChange(g, x[1]); };
      inp.addEventListener('input', set);
      HK.suggest(inp, inp.parentNode.querySelector('.ac-list'), x[2], set);
    });
  };
  HK.games.timeline = function (opts) {
    var match = new HK.Match(opts.players || ['Tu']);
    var solo = match.solo(), T = HK.TL;
    var hide = opts.hide !== false && !!HK.yt && HK.yt.possible(); // užversta kortelė – tik kai dainos gali skambėti
    var base = HK.pool(opts.packs).filter(HK.exactYear);
    if (hide) base = base.filter(function (s) { return HK.yt.ids(s).length > 0; });
    var deck = HK.spreadDeck(base); // dešimtmečiai sumaišyti tolygiau; kortos imamos nuo galo
    match.players.forEach(function (p) { p.line = deck.length ? [deck.pop()] : []; p.tokens = T.start; });
    // vienam: 3 gyvybės ir tikslas – 10 teisingai sudėtų (mažame pakete – kiek yra); kovoje – kas pirmas surinks tiek kortelių
    var goal = solo ? Math.max(1, Math.min(opts.goal || 10, deck.length)) : (opts.target || 10), lives = 3;
    var card = null, st = null, root = null, drag = null, offs = [], fails = 0, dragEnd = 0, shownTok = {};

    function cur() { return match.cur(); }
    function idx() { return match.turn % match.players.length; }
    function score() { if (!solo) match.players.forEach(function (p) { p.score = p.line.length; }); }
    function canPay(p, n) { return p.tokens >= n; }
    // žetonai užsidirbami tik atpažįstant skambančią dainą; be muzikos (atverstos kortelės) jų nėra – nerodom nei jų, nei mygtukų
    function tokensOn() { return hide || match.players.some(function (q) { return q.tokens > 0; }); }
    function who(p) { return '<span class="who">' + HK.av(p) + esc(p.name) + '</span>'; }
    function live() { return st.phase === 'play' || (st.phase === 'placed' && !st.ch); } // ėjimas dar vyksta (iššūkio nėra)
    function tokFx(i, n) { // ką tik gautas ar išleistas žetonas – animacija vieną kartą
      var prev = shownTok[i], fx = null;
      if (prev != null && n > prev) fx = {gain: n - prev};
      else if (prev != null && n < prev) fx = {lost: prev - n};
      shownTok[i] = n;
      return fx;
    }
    function head() {
      var p = cur(), on = tokensOn(), fx = on ? tokFx(idx(), p.tokens) : null;
      if (fx && fx.gain) HK.coinFx();
      var gain = st && st.phase === 'done' && !st.gainShown ? st.gain : -1; // kas gavo kortelę – šoktelėja vieną kartą
      if (st && st.phase === 'done') st.gainShown = true;
      return '<div class="g-top"><div>' + (solo ? '<p class="kicker' + (gain === 0 ? ' bump' : '') + '">Sudėta ' + p.score + ' / ' + goal + '</p>' :
          '<p class="kicker">Iki ' + goal + ' kortelių · eilė: ' + who(p) + '</p>') + '</div>' +
        HK.tlStatHtml(on ? p.tokens : null, solo ? lives : null, null, fx) + '</div>' + HK.scoreboard(match, idx(), gain);
    }
    function mystery() { // viršuje: dabartinė kortelė
      var done = st.phase === 'done';
      var face = done || !hide ?
        '<div class="tm-open">' + (done ? '<b class="yr">' + card.y + '</b>' : '') + '<h3>' + esc(card.t) + '</h3><p>' + esc(card.a) + '</p></div>' :
        '<div class="tm-back">' + HK.spinBtn(st.playing, 'spin') + '<b class="tm-q">?</b></div>';
      var movable = !done && st.phase !== 'pick' && st.pos == null;
      var h = '<div class="tl-myst' + (done ? ' open' : '') + (movable ? ' grab' : '') + (st.pos != null && !done ? ' set' : '') + '" id="myst">' + face + '</div>';
      var ctl = [];
      if (hide && done) ctl.push('<button type="button" class="playbtn pz spin-b' + (st.playing ? ' on' : '') + '" data-act="spin" aria-label="' + (st.playing ? 'Sustabdyti dainą' : 'Groti dainą') + '"><span></span></button>'); // atvertus – dar pasiklausyti
      if (live() && tokensOn()) ctl.push('<button class="btn ghost sm" data-act="skip"' + (canPay(cur(), T.skip) ? '' : ' disabled') + '>Praleisti ' + HK.tokensHtml(T.skip, 'cost') + '</button>');
      if (hide && !done && !st.guessOpen) ctl.push('<button class="btn sm gbtn" data-act="guess">Žinau dainą <span class="earn">+' + HK.tokensHtml(1, 'cost') + '</span></button>'); // žetonus užsidirbti galima tik su užversta kortele
      return '<div class="tl-top">' + h + (ctl.length ? '<div class="tl-ctl">' + ctl.join('') + '</div>' : '') + (hide && !done && st.guessOpen ? HK.guessFields('tl', st.guess) : '') + '</div>';
    }
    function msg() {
      if (st.phase === 'play' && cur().line.length === 1) return 'Ši daina išėjo anksčiau ar vėliau?'; // pirmas ėjimas
      if (st.phase === 'play') return HK.isTouch ? 'Nutempk kortelę į vietą arba spausk „Čia“' : 'Kur ši daina? Spausk „Čia“';
      if (st.phase === 'pick') return who(match.players[st.ch.pi]) + ': kur ji iš tikrųjų?';
      if (st.phase === 'placed') return st.ch ? who(match.players[st.ch.pi]) + ' meta iššūkį' : 'Gali perkelti kortelę arba atversti';
      var c = st.ch && st.ch.pos != null ? match.players[st.ch.pi] : null;
      if (st.ok) return '<b class="ok">Teisingai!</b> ' + (solo ? card.y + ' m.' : 'Kortelė atitenka: ' + esc(cur().name)) + (c ? '<small>✗ ' + esc(c.name) + ' – iššūkis nepavyko</small>' : '');
      if (st.stolen) return '<b class="ok">Iššūkis pavyko!</b> Kortelė atitenka: ' + esc(c.name) + '<small>✗ ' + esc(cur().name) + ' – ne ta vieta</small>';
      return '<b class="bad">Ne čia</b> – ' + card.y + ' m.' + (solo ? '' : '<small>Kortelės negauna niekas' + (c ? ': nepataikė ir ' + esc(c.name) : '') + '</small>');
    }
    function verdict() { // kas gavo kortelę: veikėjas, žodžiai ir taškai „buvo → yra“ (apatinė juosta visada matoma)
      var w = st.gain >= 0 ? match.players[st.gain] : null;
      return '<div class="tl-verdict ' + (w ? 'ok' : 'bad') + (st.verdictShown ? '' : ' in') + '"' + (w ? ' style="--pc:' + w.color + '"' : '') + '>' + (w ? HK.av(w, 'big') : '') +
        '<p class="tl-msg">' + msg() + '</p>' + (w ? '<span class="vd-sc" aria-label="Kortelių: ' + w.score + '"><s>' + (w.score - 1) + '</s><b>' + w.score + '</b></span>' : '') + '</div>';
    }
    function showMarks() { // atvertus: kad iškart matytųsi teisinga vieta ir visi spėjimai
      var m = HK.$$('.slot-mark, .tl-card.new', root), e = edges(), top = 1e9, bot = -1e9;
      if (!m.length) return;
      m.forEach(function (x) { var r = x.getBoundingClientRect(); top = Math.min(top, r.top); bot = Math.max(bot, r.bottom); });
      if (top >= e.top && bot <= e.bot) return;
      if (bot - top > e.bot - e.top) { var q = (HK.$('.tl-card.new', root) || HK.$('.slot-mark.right', root) || m[0]).getBoundingClientRect(); top = q.top; bot = q.bottom; } // visos netelpa – bent teisinga
      var dy = Math.round((top + bot) / 2 - (e.top + e.bot) / 2);
      if ('scrollBehavior' in document.documentElement.style) window.scrollBy({top: dy, left: 0, behavior: 'smooth'}); else window.scrollBy(0, dy);
    }
    function slot(k, line, first) { // pirmame ėjime: kuri pusė – anksčiau, kuri – vėliau
      if (!first) return '<button class="slot" data-act="place" data-i="' + k + '" aria-label="Įdėti čia">Čia</button>';
      var y = line[0].y, early = k === 0;
      return '<button class="slot dirs ' + (early ? 'early' : 'late') + '" data-act="place" data-i="' + k + '" aria-label="' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '">' +
        '<b class="dir" aria-hidden="true"><i class="v">' + (early ? '▲' : '▼') + '</i><i class="h">' + (early ? '◀' : '▶') + '</i></b>' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '</button>';
    }
    function lineHtml() {
      var p = cur(), line = p.line, done = st.phase === 'done', items = [];
      var showSlots = !done && !(st.phase === 'placed' && st.ch); // padėtą kortelę galima perkelti ir be tempimo (pultas, klaviatūra)
      var first = !done && line.length === 1; // pirmas žaidėjo ėjimas – dar neaišku, kur anksčiau, kur vėliau
      var chP = st.ch ? match.players[st.ch.pi] : null;
      // atvertus: iššūkio vieta (įdėjus kortelę į juostą, vietos po ja pasislenka)
      var chAt = done && st.ch && st.ch.pos != null ? (st.ok && st.ch.pos > st.pos ? st.ch.pos + 1 : st.ch.pos) : -1;
      for (var k = 0; k <= line.length; k++) {
        var mine = st.pos === k, theirs = st.ch && st.ch.pos === k;
        if (!done && (mine || theirs)) items.push('<div class="tl-card tl-ghost' + (theirs ? ' chg' : '') + (mine && st.phase !== 'pick' && !st.ch ? ' grab' : '') + '" data-k="' + k + '"' +
          (theirs ? '' : ' style="--pc:' + p.color + '"') + '><b class="tm-q">?</b><span>' + (theirs ? HK.av(chP) + esc(chP.name) + ' <small>iššūkis</small>' : (solo ? 'Tavo vieta' : esc(p.name))) + '</span></div>');
        else if (showSlots && !(st.phase === 'pick' && k === st.pos)) items.push(slot(k, line, first));
        if (done) {
          if (!st.ok && st.pos === k) items.push('<div class="slot-mark bad">✗ ' + (solo ? 'Spėta čia' : esc(p.name) + ' spėjo čia') + '</div>');
          if (chAt === k) items.push('<div class="slot-mark ch ' + (st.stolen ? 'ok' : 'bad') + '">' + (st.stolen ? '✓ ' : '✗ ') + esc(chP.name) + ' (iššūkis)</div>');
          if (!st.ok && st.right === k) items.push('<div class="slot-mark ok right">✓ Čia: ' + card.y + ' m.</div>');
        }
        if (k < line.length) {
          var c = line[k], isNew = done && c === card;
          items.push('<div class="tl-card' + (isNew ? ' new flip' : '') + '"><b class="yr">' + c.y + '</b><h4>' + esc(c.t) + '</h4><p>' + esc(c.a) + '</p></div>');
        }
      }
      return '<div class="tl' + (first ? ' first' : '') + '" id="tl">' + items.join('') + '</div>';
    }
    function gres() { // spėjimo rezultatas ir rankinis pataisymas (pvz. kitaip parašytas atlikėjas)
      var g = st.guess, ok = st.guessOk;
      return '<div class="tl-gres ' + (ok ? 'ok' : 'bad') + '"><span>' + (ok ? '✓' : '✗') + ' „' + esc(g.t || '–') + '“ – ' + esc(g.a || '–') + '</span>' +
        '<b>' + (ok ? (st.bonus ? '+1 žetonas' : 'atspėta (žetonų jau daugiausia)') : 'neatspėta') + '</b>' +
        '<button class="btn ghost sm" data-act="gfix">' + (ok ? 'Neįskaityti' : 'Įskaityti') + '</button></div>';
    }
    function bar() {
      var b = [];
      if (st.phase === 'placed') {
        b.push('<button class="btn pri big" data-act="reveal" autofocus>Atversti</button>');
        if (!solo && !st.ch && match.players.some(function (q, i) { return i !== idx() && canPay(q, T.challenge); }))
          b.push('<button class="btn" data-act="challenge">Iššūkis ' + HK.tokensHtml(T.challenge, 'cost') + '</button>');
      }
      if (st.phase === 'pick') b.push('<button class="btn ghost" data-act="nochallenge">Atšaukti iššūkį</button>');
      if (st.phase === 'done') {
        b.push(verdict());
        if (st.gtried) b.push(gres());
        b.push('<button class="btn pri big" data-act="next" autofocus>Toliau</button>');
      }
      return b.length ? '<div class="tl-bar">' + b.join('') + '</div>' : '';
    }
    function draw() {
      var a = document.activeElement, foc = a && (a.id === 'tl-gt' || a.id === 'tl-ga') ? a.id : null;
      root.innerHTML = head() + '<div class="tl-wrap">' + mystery() + (st.phase === 'done' ? '' : '<p class="tl-msg">' + msg() + '</p>') + lineHtml() + bar() + '</div>';
      if (st.phase === 'done' && !st.verdictShown) { st.verdictShown = true; showMarks(); }
      if (HK.$('#tl-gt', root)) {
        HK.mountGuess(root, 'tl', st.guess);
        var f0 = HK.$('#' + (foc || 'tl-gt'), root);
        if (foc || st.gfocus) { // ką tik atidaryta arba buvo rašoma – rašyti galima toliau
          st.gfocus = false;
          HK.focus(f0, {preventScroll: true});
          try { f0.setSelectionRange(f0.value.length, f0.value.length); } catch (e) { /* */ }
          return;
        }
      }
      var f = HK.$('[autofocus]', root) || HK.$('.slot', root);
      if (f && !HK.isTouch) HK.focus(f, {preventScroll: true});
    }
    function setVin(on) { HK.spinSet(root, on); }
    function play() {
      if (!hide || !card) return;
      var me = st;
      HK.yt.clip(card, {start: st.start, dur: T.clip,
        onplay: function () { if (st !== me) return; fails = 0; st.playing = true; setVin(true); },
        onend: function () { if (st !== me) return; st.playing = false; setVin(false); },
        onerr: function (m) {
          if (st !== me || st.phase === 'done') return;
          // „YouTube“ visai nepasiekiamas arba kelios dainos iš eilės negroja – toliau žaidžiam atverstomis kortelėmis
          if (!HK.yt.possible() || ++fails >= 3) { hide = false; HK.toast('Dainos negroja – toliau kortelės atverstos (matai pavadinimą).'); draw(); return; }
          HK.toast(m + ' Imama kita daina.'); newCard(true);
        }});
    }
    function stop() { if (hide) HK.yt.stop(); }
    function newCard(auto) { // daina pasileidžia paspaudus vinilą; auto – kai ką tik paleista daina negrojo ir imama kita
      stop();
      card = HK.drawSpread(deck, cur().line); // metai – kuo toliau nuo jau turimų
      if (!card) { end(); return; }
      HK.sawSong(card);
      st = {phase: 'play', pos: null, ch: null, playing: auto === true && hide, start: hide ? HK.yt.clipStart(card) : 0, guess: {t: '', a: ''}, guessOpen: false};
      draw();
      if (st.playing) play();
    }
    function place(k) {
      if (st.phase === 'pick') {
        if (k === st.pos) return;
        var c = match.players[st.ch.pi];
        if (st.ch.pos == null) c.tokens -= T.challenge;
        st.ch.pos = k; st.phase = 'placed'; HK.sfx('tap'); draw(); return;
      }
      if (st.phase !== 'play' && !(st.phase === 'placed' && !st.ch)) return;
      st.pos = k; st.phase = 'placed'; HK.sfx('tap'); draw();
    }
    function reveal() {
      if (st.phase !== 'placed') return;
      var p = cur(), line = p.line;
      st.right = 0; for (var k = 0; k <= line.length; k++) if (HK.tlFits(line, k, card.y)) { st.right = k; break; }
      st.ok = HK.tlFits(line, st.pos, card.y);
      // atpažinta daina – žetonas, nesvarbu, ar teisinga vieta (kaip originalo muzikinė korta); reikia pavadinimo ir atlikėjo
      var g = st.guess;
      st.gtried = !!(hide && g && (g.t.trim() || g.a.trim()));
      if (st.gtried) { st.guessOk = HK.guessMatch(card, g.t, g.a).ok; if (st.guessOk && p.tokens < T.max) { p.tokens++; st.bonus = true; } }
      st.gain = -1;
      if (st.ok) { line.splice(st.pos, 0, card); p.right++; if (solo) p.score++; st.gain = idx(); HK.sfx('ok'); }
      else {
        p.wrong++; if (solo) lives--; HK.sfx('bad');
        if (st.ch && st.ch.pos != null && HK.tlFits(line, st.ch.pos, card.y)) { st.stolen = true; var c = match.players[st.ch.pi]; HK.tlInsert(c.line, card); c.right++; st.gain = st.ch.pi; }
      }
      st.phase = 'done'; score(); draw();
    }
    function over() {
      var p = match.players[0];
      if (solo) return lives <= 0 || p.score >= goal || !deck.length;
      return !deck.length || match.players.some(function (q) { return q.line.length >= goal; });
    }
    function end() {
      stop(); score();
      var p = match.players[0];
      HK.finish({mode: 'timeline', match: match, opts: opts, won: solo && p.score >= goal, out: solo && lives > 0 && p.score < goal});
    }
    function next() {
      stop();
      if (over()) { end(); return; }
      match.next();
      start();
    }
    function start() {
      if (solo) { newCard(); return; }
      root.innerHTML = '';
      HK.turnSplash(root, match, 'Laiko juostą pildo', newCard);
    }

    /* Tempimas: kortelę (arba jau padėtą „?“) galima nutempti iki bet kurio „Čia“. Arti matomos juostos krašto puslapis slenka pats.
       Viršuje prilipę antraštė ir užversta kortelė, todėl viršutinis kraštas – jų apačia, o ne ekrano viršus (kitaip aukštyn slinkti sunku). */
    function edges() {
      var top = 0, bot = window.innerHeight, r;
      HK.$$('.top, .tl-top', document).forEach(function (el) { // prilipęs, kai stovi ties savo „sticky“ viršumi
        r = el.getBoundingClientRect();
        if (r.top <= (parseFloat(getComputedStyle(el).top) || 0) + 1 && r.bottom > top) top = r.bottom;
      });
      var b = HK.$('.tl-bar', root);
      if (b) { r = b.getBoundingClientRect(); if (r.bottom >= bot - 4 && r.top < bot) bot = r.top; }
      return {top: top, bot: bot};
    }
    function overMyst(x, y) { // paleista ant pačios kortelės – tempimas atšaukiamas
      var m = HK.$('#myst', root), r = m && m.getBoundingClientRect();
      return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }
    function slotAt(x, y) { // artimiausias matomas „Čia“ (telefone juosta stati, kompiuteryje ir TV – gulsčia)
      if (overMyst(x, y)) return null;
      var best = null, bd = 1e9, e = edges();
      HK.$$('.slot', root).forEach(function (el) {
        var r = el.getBoundingClientRect(), cy = (r.top + r.bottom) / 2;
        if (cy < e.top || cy > e.bot) return; // paslėptas po prilipusia dalimi
        var dx = x - (r.left + r.right) / 2, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy);
        if (d < bd) { bd = d; best = el; }
      });
      return bd < 130 ? best : null;
    }
    function autoScroll() { // kas 30 ms: kuo arčiau krašto (ar už jo), tuo greičiau
      if (!drag) return;
      var e = edges(), y = drag.lastY, z = Math.max(50, Math.min(90, (e.bot - e.top) * 0.2)), v = 0;
      if (y > e.top + z && y < e.bot - z) drag.armed = true; // slenkam tik kai pirštas jau buvo juostoje (ne iškart pakėlus kortelę)
      if (!drag.armed) return;
      if (y < e.top + z) v = -(4 + 18 * Math.min(1, (e.top + z - y) / z));
      else if (y > e.bot - z) v = 4 + 18 * Math.min(1, (y - (e.bot - z)) / z);
      if (v) window.scrollBy(0, Math.round(v));
    }
    function onDown(e) {
      var el = e.target.closest ? e.target.closest('.grab') : null;
      if (!el || !st || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = {el: el, x: e.clientX, y: e.clientY, id: e.pointerId, moving: false, fromLine: el.classList.contains('tl-ghost')};
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moving) {
        if (Math.abs(e.clientY - drag.y) + Math.abs(e.clientX - drag.x) < 8) return;
        drag.moving = true;
        if (drag.fromLine) { st.pos = null; st.phase = 'play'; draw(); } // perkeliam jau padėtą kortelę
        var g = document.createElement('div');
        g.className = 'tl-drag'; g.innerHTML = '<b class="tm-q">?</b>';
        if (!hide) g.innerHTML = '<h4>' + esc(card.t) + '</h4>';
        document.body.appendChild(g); drag.g = g;
        document.body.classList.add('tl-dragging');
      }
      e.preventDefault();
      drag.g.style.transform = 'translate(' + (e.clientX - 60) + 'px,' + (e.clientY - 30) + 'px)';
      HK.$$('.slot.near', root).forEach(function (s) { s.classList.remove('near'); });
      var s = slotAt(e.clientX, e.clientY); if (s) s.classList.add('near');
      drag.lastY = e.clientY;
      if (!drag.tick) drag.tick = setInterval(autoScroll, 30);
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null;
      if (d.tick) clearInterval(d.tick);
      if (d.g) d.g.parentNode.removeChild(d.g);
      document.body.classList.remove('tl-dragging');
      if (!d.moving) return;
      dragEnd = Date.now();
      var s = e.type === 'pointerup' ? slotAt(e.clientX, e.clientY) : null;
      if (s) place(+s.getAttribute('data-i')); else draw();
    }

    return {
      title: 'Laiko juosta',
      render: function () { return '<section class="game timeline' + (hide ? ' hidden-card' : '') + '" id="g"></section>'; },
      mount: function (v) {
        root = HK.$('#g', v);
        if (!deck.length) { HK.toast('Šiame pakete per mažai dainų su metais.'); HK.go('home'); return; }
        if (window.PointerEvent) {
          offs = [['pointerdown', onDown, root], ['pointermove', onMove, window], ['pointerup', onUp, window], ['pointercancel', onUp, window]];
          offs.forEach(function (o) { o[2].addEventListener(o[0], o[1], o[0] === 'pointermove' ? {passive: false} : false); });
        }
        score(); start();
      },
      unmount: function () {
        stop();
        offs.forEach(function (o) { o[2].removeEventListener(o[0], o[1], o[0] === 'pointermove' ? {passive: false} : false); });
        if (drag && drag.g && drag.g.parentNode) drag.g.parentNode.removeChild(drag.g);
        document.body.classList.remove('tl-dragging');
      },
      acts: {
        place: function (el) { place(+el.getAttribute('data-i')); },
        reveal: reveal,
        next: function () { if (st.phase === 'done') next(); },
        spin: function () { // vinilas: groti / sustabdyti
          if (!hide || !card || Date.now() - dragEnd < 400) return; // ką tik tempta kortelė – ne paspaudimas
          if (st.playing) { stop(); st.playing = false; setVin(false); return; }
          st.playing = true; setVin(true); play();
        },
        skip: function () { var p = cur(); if (!live() || !canPay(p, T.skip)) return; p.tokens -= T.skip; HK.sfx('tap'); newCard(); }, // visą ėjimą, kol neatversta
        guess: function () { if (st.phase === 'done' || !hide) return; st.guessOpen = true; st.gfocus = true; draw(); },
        gfix: function () { // rankinis pataisymas po atvertimo: „Įskaityti“ / „Neįskaityti“
          if (st.phase !== 'done' || !st.gtried) return;
          var p = cur();
          if (st.guessOk) { st.guessOk = false; if (st.bonus) { p.tokens--; st.bonus = false; } }
          else { st.guessOk = true; if (p.tokens < T.max) { p.tokens++; st.bonus = true; } }
          HK.sfx('tap'); draw();
        },
        challenge: function () {
          if (st.phase !== 'placed' || st.ch) return;
          var who = match.players.map(function (q, i) { return i; }).filter(function (i) { return i !== idx() && canPay(match.players[i], T.challenge); });
          if (who.length === 1) { st.ch = {pi: who[0], pos: null}; st.phase = 'pick'; draw(); return; }
          HK.modal('<h3>Kas meta iššūkį?</h3><p>Kainuoja ' + T.challenge + ' žetoną. Jei teisus būsi tu, o ne ' + esc(cur().name) + ', kortelė atiteks tau.</p><div class="row wrap">' +
            who.map(function (i) { var q = match.players[i]; return '<button class="btn" data-ch="' + i + '" style="border-color:' + q.color + '">' + esc(q.name) + ' ' + HK.tokensHtml(q.tokens) + '</button>'; }).join('') +
            '</div><div class="row end"><button class="btn ghost" data-close>Atšaukti</button></div>');
          HK.$$('[data-ch]').forEach(function (b) {
            b.addEventListener('click', function () { HK.modalClose(); st.ch = {pi: +b.getAttribute('data-ch'), pos: null}; st.phase = 'pick'; draw(); });
          });
        },
        nochallenge: function () { if (st.phase !== 'pick') return; st.ch = null; st.phase = 'placed'; draw(); },
        help: function () { HK.tlHelp({solo: solo, goal: goal, hide: hide, tokens: tokensOn()}); }
      },
      key: function (e, typing) { // tarpas – groti / sustabdyti
        if (typing || !hide || e.key !== ' ') return false;
        this.acts.spin(); return true;
      },
      back: function () { HK.confirmQuit(); }
    };
  };

  /* ======================================================================
   * DVIKOVA – du žaidėjai viename ekrane, kas greičiau
   * ====================================================================== */
  /* Klausimas skambant dainai: dažniausiai „Kokia tai daina?“, kartais – „Kas atlieka šią dainą?“
     (atsakymai trumpi – tik pavadinimai arba atlikėjai, kad tilptų telefone ir dvikovos pultuose) */
  HK.songQ = function (s, rnd) {
    rnd = typeof rnd === 'function' ? rnd : Math.random; // gali būti iškviesta per .map() – tada antras argumentas yra indeksas
    var q = null, fact = HK.fact(s, rnd);
    var tail = function (head) { return fact ? head + ' – ' + fact : head; };
    if (rnd() < 0.3) {
      var w = distinctArtists(s.a, 3, rnd);
      if (w.length === 3) q = makeQ('Kas atlieka šią dainą?', s.a, w, rnd, tail('„' + s.t + '“'), s);
    }
    if (!q) q = makeQ('Kokia tai daina?', s.t, otherSongs(s, 3, rnd).map(function (o) { return o.t; }), rnd, tail(s.a), s);
    q.kind = 'yt';
    q.fact = fact;
    HK.sawSong(s);
    return q;
  };
  HK.games.duel = function (opts) {
    var yt = !!opts.yt; // muzikinė dvikova: vietoj klausimo skamba daina
    var names = (opts.players && opts.players.length >= 2) ? opts.players.slice(0, 2) : ['Žaidėjas 1', 'Žaidėjas 2'];
    var match = new HK.Match(names);
    var spare = [], qs;
    if (yt) {
      var pool = HK.freshSongs(HK.yt.songs(opts.packs));
      qs = pool.slice(0, opts.rounds || 10).map(HK.songQ);
      spare = pool.slice(qs.length); // atsarginės dainos, jei kurios nors įrašas negroja
    } else qs = HK.makeQuestions(opts.rounds || 10, opts.packs);
    // Laiko limito nėra: kas pirmas paspaudžia teisingą atsakymą, tas gauna tašką. Daina skamba iki galo,
    // o jei niekas neatspėjo – ją galima paklausyti dar kartą arba eiti toliau.
    var CLIP = 1200;
    var i = 0, st = null, root = null, auto = null, offTap = null;
    var KEYS = [['1', '2', '3', '4'], ['7', '8', '9', '0']];
    var KEYS2 = [['q', 'w', 'e', 'r'], ['u', 'i', 'o', 'p']];

    function clear() { if (auto) clearTimeout(auto); auto = null; if (yt) HK.yt.stop(); }
    function pad(pi) {
      var p = match.players[pi], q = qs[i];
      return '<div class="pad p' + (pi + 1) + '" style="--pc:' + p.color + '">' +
        '<div class="pad-head">' + HK.av(p) + '<b>' + esc(p.name) + '</b><span class="pad-score">' + p.score + '</span></div>' +
        '<p class="pad-q">' + HK.qHtml(q) + '</p>' +
        '<div class="pad-opts">' + q.o.map(function (o, k) {
          return '<button class="opt" data-act="duel" data-p="' + pi + '" data-i="' + k + '">' +
            (HK.isTouch ? '' : '<kbd>' + KEYS[pi][k] + '</kbd>') + '<span>' + esc(o) + '</span></button>';
        }).join('') + '</div><p class="pad-msg" id="msg' + pi + '"></p></div>';
    }
    function draw() {
      var mid = function (top) { // viršutiniam žaidėjui (telefone) – ta pati juosta, apversta
        return '<div class="dm ' + (top ? 'dm-top' : 'dm-bot') + '"><span>' + (yt ? 'Daina ' : 'Klausimas ') + (i + 1) + ' / ' + qs.length + '</span>' +
          (yt ? '<span class="ans dans"></span>' : '') +
          '<div class="duel-ctl">' + (yt ? '<button class="btn ghost sm dre" data-act="replay" hidden>▶ Dar kartą</button>' : '') +
          '<button class="btn ghost sm dskip" data-act="skip">Nežinom – toliau</button>' +
          (top ? '' : '<button class="btn ghost sm" data-act="quit" aria-label="Baigti žaidimą">✕</button>') + '</div></div>';
      };
      root.innerHTML = pad(1) + '<div class="duel-mid">' + mid(true) +
        (yt ? '<div class="eqz deq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' : '') + mid(false) + '</div>' + pad(0);
      st = {locked: [false, false], done: false, wait: yt};
      if (yt) listen(true);
    }
    function listen(first) {
      var me = st, q = qs[i];
      if (first) { HK.$$('.opt', root).forEach(function (b) { b.disabled = true; }); msg(0, 'Klausykitės…'); msg(1, 'Klausykitės…'); }
      HK.yt.clip(q.s, {start: HK.yt.clipStart(q.s, 'quick'), dur: CLIP,
        onplay: function () {
          if (st !== me || st.done) return;
          if (st.wait) {
            st.wait = false;
            HK.$$('.opt', root).forEach(function (b) { if (!st.locked[+b.getAttribute('data-p')]) b.disabled = false; });
            msg(0, ''); msg(1, '');
          }
          HK.$$('.deq', root).forEach(function (e) { e.classList.add('on'); });
        },
        onend: function () { // daina baigėsi, o atsakymo dar nėra – galima paklausyti dar kartą
          if (st !== me || st.done) return;
          HK.$$('.deq', root).forEach(function (e) { e.classList.remove('on'); });
          HK.$$('.dre', root).forEach(function (r) { r.hidden = false; });
        },
        onerr: function (m) {
          if (st !== me || st.done) return;
          if (spare.length) { HK.toast(m + ' Imama kita daina.'); qs[i] = HK.songQ(spare.shift()); draw(); return; }
          st.done = true; msg(0, m, 'bad'); msg(1, m, 'bad');
          auto = setTimeout(next, 3000);
        }});
    }
    function msg(pi, text, cls) {
      var el = HK.$('#msg' + pi, root);
      if (el) { el.textContent = text; el.className = 'pad-msg ' + (cls || ''); }
    }
    function answer(pi, k) {
      if (!st || st.done || st.wait || st.locked[pi]) return;
      var q = qs[i];
      if (k === q.a) {
        match.players[pi].score++; match.players[pi].right++;
        HK.sfx('ok');
        msg(pi, 'Teisingai! +1', 'ok');
        resolve(pi);
      } else {
        st.locked[pi] = true; match.players[pi].wrong++;
        HK.sfx('bad');
        msg(pi, 'Klaida – lauk kito klausimo', 'bad');
        HK.$$('.p' + (pi + 1) + ' .opt', root).forEach(function (b, j) { b.disabled = true; if (j === k) b.classList.add('wrong'); });
        if (st.locked[0] && st.locked[1]) resolve(-1);
      }
    }
    function resolve(winner) {
      if (st.done) return;
      st.done = true;
      var q = qs[i];
      HK.$$('.opt', root).forEach(function (b) {
        b.disabled = true;
        if (+b.getAttribute('data-i') === q.a) b.classList.add('right');
      });
      HK.$$('.pad-score', root).forEach(function (el, j) { el.textContent = match.players[j === 0 ? 1 : 0].score; });
      if (winner < 0) { msg(0, 'Niekas neatspėjo', 'bad'); msg(1, 'Niekas neatspėjo', 'bad'); }
      else msg(winner === 0 ? 1 : 0, match.players[winner].name + ' buvo greitesnis', 'bad');
      HK.$$('.dre', root).forEach(function (r) { r.hidden = true; });
      HK.$$('.dskip', root).forEach(function (sk) { sk.textContent = 'Toliau'; });
      if (yt) { // daina skamba toliau, kol rodomas atsakymas (abiem žaidėjams)
        HK.$$('.deq', root).forEach(function (e) { e.classList.remove('on'); });
        HK.$$('.dans', root).forEach(function (a) { a.textContent = '„' + q.s.t + '“ – ' + q.s.a; });
      }
      auto = setTimeout(next, yt ? 4000 : 2600);
    }
    function next() {
      clear();
      i++;
      if (i >= qs.length) { HK.finish({mode: yt ? 'y-duel' : 'duel', match: match, opts: opts}); return; }
      draw();
    }
    return {
      title: yt ? 'Muzikinė dvikova' : 'Dvikova',
      render: function () { return '<section class="game duel" id="g"></section>'; },
      mount: function (v) {
        root = HK.$('#g', v);
        if (!qs.length) { HK.go(yt ? 'listen' : 'home'); return; }
        document.body.classList.add('duel-on'); // ekranas nebeslenka – kiekviena pusė slenka atskirai
        offTap = HK.onTap(root, '.opt', function (el) { answer(+el.getAttribute('data-p'), +el.getAttribute('data-i')); });
        draw();
      },
      unmount: function () { clear(); if (offTap) offTap(); document.body.classList.remove('duel-on'); },
      acts: {
        duel: function (el) { answer(+el.getAttribute('data-p'), +el.getAttribute('data-i')); }, // klaviatūra, pultas, pelė
        replay: function () { if (st && !st.done) { HK.$$('.dre', root).forEach(function (r) { r.hidden = true; }); listen(false); } },
        skip: function () { if (!st) return; if (st.done) { clear(); next(); } else resolve(-1); },
        quit: function () { HK.confirmQuit(); }
      },
      key: function (e, typing) {
        if (typing) return false;
        var k = e.key.toLowerCase();
        for (var pi = 0; pi < 2; pi++) {
          var idx = KEYS[pi].indexOf(k); if (idx < 0) idx = KEYS2[pi].indexOf(k);
          if (idx >= 0) { answer(pi, idx); return true; }
        }
        return false;
      },
      back: function () { HK.confirmQuit(); }
    };
  };

  HK.games['y-duel'] = function (o) {
    var c = {}; for (var k in o) c[k] = o[k];
    c.yt = true;
    return HK.games.duel(c);
  };

  /* ======================================================================
   * VAKARĖLIS – niūniuok, paaiškink, parodyk (komandos, laikmatis)
   * ====================================================================== */
  HK.PARTY_TYPES = {
    hum: {label: 'Niūniuok', rule: 'Niūniuok melodiją be žodžių – tik „la-la“ ar „mm-mm“.'},
    explain: {label: 'Paaiškink', rule: 'Apibūdink dainą žodžiais, bet nesakyk žodžių iš pavadinimo ir atlikėjo vardo.'},
    act: {label: 'Parodyk', rule: 'Rodyk pantomima – jokių žodžių ir garsų.'}
  };
  HK.games.party = function (opts) {
    var match = new HK.Match(opts.players && opts.players.length >= 2 ? opts.players : ['Komanda 1', 'Komanda 2']);
    var types = opts.types && opts.types.length ? opts.types : ['hum', 'explain', 'act'];
    var secs = opts.time || 60, target = opts.target || 10;
    var deck = [], root = null, timer = null, st = null, turnNo = 0;

    function card() {
      if (!deck.length) deck = HK.freshSongs(HK.pool(opts.packs)).reverse();
      var c = deck.pop();
      HK.sawSong(c);
      return c;
    }
    function clear() { if (timer) { clearInterval(timer); timer = null; } }
    function splash() {
      var p = match.cur(), ty = HK.PARTY_TYPES[types[turnNo % types.length]];
      root.innerHTML = '<div class="party-splash" style="--pc:' + p.color + '"><p class="kicker">Rodo komanda</p><h2>' + esc(p.name) + '</h2>' +
        '<p class="ptype">' + ty.label + '</p><p class="prule">' + ty.rule + '</p>' +
        '<p class="pnote">Telefoną paima vienas komandos narys – kiti spėja. ' + secs + ' s, kiekviena atspėta daina – 1 taškas. Iki ' + target + ' tšk.</p>' +
        HK.scoreboard(match, match.turn % match.players.length) +
        '<button class="btn pri big" data-act="go" autofocus>Pradėti laikmatį</button></div>';
      var b = HK.$('[data-act="go"]', root); if (b) HK.focus(b);
    }
    function play() {
      var ty = HK.PARTY_TYPES[types[turnNo % types.length]];
      st = {t0: Date.now(), cur: card(), got: [], skipped: [], type: ty};
      root.innerHTML = '<div class="party-play"><div class="party-top"><span class="ptype">' + ty.label + '</span>' +
        '<b class="clock" id="clock">' + secs + '</b><span class="pcount" id="pcount">0</span></div>' +
        '<div class="party-card" id="pcard"></div>' +
        '<div class="party-btns"><button class="btn" data-act="pskip">Praleisti</button>' +
        '<button class="btn pri" data-act="pgot">Atspėjo!</button></div>' +
        (HK.isTouch ? '' : '<p class="hint" style="text-align:center"><kbd>←</kbd> praleisti · <kbd>→</kbd> arba <kbd>Enter</kbd> – atspėjo</p>') + '</div>';
      showCard();
      var gb = HK.$('[data-act="pgot"]', root); if (gb && !HK.isTouch) HK.focus(gb, {preventScroll: true});
      var last = secs;
      timer = setInterval(function () {
        var left = Math.ceil(secs - (Date.now() - st.t0) / 1000);
        if (left !== last) {
          last = left;
          var c = HK.$('#clock', root); if (c) { c.textContent = Math.max(0, left); c.classList.toggle('low', left <= 10); }
          if (left <= 5 && left > 0) HK.sfx('tick');
        }
        if (left <= 0) { clear(); HK.sfx('buzz'); summary(); }
      }, 200);
    }
    function showCard() {
      var s = st.cur;
      HK.$('#pcard', root).innerHTML = '<h2>' + esc(s.t) + '</h2><p>' + esc(s.a) + '</p><span>' + esc(HK.yearLabel(s) || HK.decade(s)) + '</span>';
      var pc = HK.$('#pcount', root); if (pc) pc.textContent = st.got.length;
    }
    function summary() {
      var p = match.cur();
      p.score += st.got.length; p.right += st.got.length; p.wrong += st.skipped.length;
      var all = st.got.map(function (s) { return '<li class="ok">' + esc(s.t) + ' <span>' + esc(s.a) + '</span></li>'; })
        .concat(st.skipped.map(function (s) { return '<li class="skip">' + esc(s.t) + ' <span>' + esc(s.a) + '</span></li>'; }));
      var lastRound = (match.turn + 1) % match.players.length === 0;
      var leader = match.ranking()[0];
      var end = lastRound && leader.score >= target && match.ranking()[1].score < leader.score;
      root.innerHTML = '<div class="party-sum" style="--pc:' + p.color + '"><p class="kicker">Laikas baigėsi!</p><h2>' + esc(p.name) + ': +' + st.got.length + '</h2>' +
        (all.length ? '<ul class="psum">' + all.join('') + '</ul>' : '<p>Šį kartą be taškų.</p>') +
        '<p class="pnote">Paskutinė daina: „' + esc(st.cur.t) + '“ – ' + esc(st.cur.a) + '</p>' +
        HK.scoreboard(match, -1) +
        '<button class="btn pri big" data-act="pnext" autofocus>' + (end ? 'Rezultatai' : 'Kita komanda') + '</button></div>';
      st.end = end;
      var b = HK.$('[data-act="pnext"]', root); if (b) HK.focus(b);
    }
    return {
      title: 'Vakarėlis',
      render: function () { return '<section class="game party" id="g"></section>'; },
      mount: function (v) { root = HK.$('#g', v); splash(); },
      unmount: clear,
      acts: {
        go: function () { HK.sfx('tap'); play(); },
        pgot: function () { if (!timer) return; HK.sfx('ok'); st.got.push(st.cur); st.cur = card(); showCard(); },
        pskip: function () { if (!timer) return; HK.sfx('tap'); st.skipped.push(st.cur); st.cur = card(); showCard(); },
        pnext: function () {
          if (st.end) { HK.finish({mode: 'party', match: match, opts: opts}); return; }
          match.next(); turnNo++; splash();
        }
      },
      key: function (e, typing) {
        if (typing || !timer) return false;
        if (e.key === 'Enter' && document.activeElement && document.activeElement.tagName === 'BUTTON') return false;
        if (e.key === 'ArrowRight' || e.key === 'Enter') { this.acts.pgot(); return true; }
        if (e.key === 'ArrowLeft') { this.acts.pskip(); return true; }
        return false;
      },
      back: function () { HK.confirmQuit(); }
    };
  };
})(window.HK);
