/* Hitų kova – programos karkasas: pradžia, nustatymai, rezultatai, rekordai, taisyklės, dainų sąrašas. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;

  var ICONS = {
    clue: '<path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm4.9 11.4L20 20"/><path d="M9 13.5V8.2l3.5-.9v4.4"/><circle cx="8" cy="13.6" r="1.2"/><circle cx="11.5" cy="12.6" r="1.2"/>',
    trivia: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9a2 2 0 1 1 3 1.7c-.7.4-1 .9-1 1.6"/><path d="M12 14.4v.1"/>',
    timeline: '<path d="M3 12h18"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><path d="M6 5v3M12 16v3M18 5v3"/>',
    duel: '<path d="M4 4l7 7M4 4h4M4 4v4"/><path d="M20 4l-7 7M20 4h-4M20 4v4"/><path d="M8 16l-3 3M16 16l3 3"/><path d="M9 13l2 2M15 13l-2 2"/>',
    party: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    listen: '<circle cx="12" cy="12" r="9"/><path d="M10 8.3v7.4l6-3.7z"/>',
    'y-short': '<path d="M3 10v4M6.5 7v10M10 4v16"/><path d="M13.5 9v6M17 11v2M20.5 11.5v1" opacity=".35"/>',
    phones: '<rect x="7.5" y="2.5" width="9" height="19" rx="2.2"/><path d="M11 18.5h2"/><path d="M4.2 8.6a5.5 5.5 0 0 0 0 6.8M19.8 8.6a5.5 5.5 0 0 1 0 6.8"/>',
    music: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>'
  };
  function icon(k) {
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</svg>';
  }

  HK.MODES = {
    listen: {name: 'Klausyk ir spėk', short: 'Tikros dainos skamba čia pat: rink teisingą iš 4 variantų arba kovok dvikovoje.', team: 'none'},
    phones: {name: 'Kova telefonais', short: 'Iki 4 draugų prisijungia telefonais per QR kodą. Didžiajame ekrane – dainos, klausimai ar Laiko juosta, o atsakymai – telefonuose.',
      team: 'phones', opts: ['src', 'rounds', 'time', 'target', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų', times: [10, 15, 20], targets: [5, 8, 10],
      def: {src: 'songs', rounds: 10, time: 15, target: 10, packs: []}},
    clue: {name: 'Atspėk dainą', short: 'Šeši užuominų sluoksniai: emodži, metai, du faktai, atlikėjas, pavadinimas kita kalba. Kuo anksčiau atspėji, tuo daugiau taškų.',
      team: 'players', opts: ['rounds', 'packs'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5, packs: []}},
    trivia: {name: 'Viktorina', short: 'Klausimai apie atlikėjus, metus, faktus, Euroviziją ir M.A.M.A. Atsakai greičiau – gauni daugiau taškų.',
      team: 'players', opts: ['rounds', 'time', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų kiekvienam', times: [0, 10, 15, 20], def: {rounds: 10, time: 15, packs: []}},
    timeline: {name: 'Laiko juosta', short: 'Įstatyk dainą į savo laiko juostą pagal metus. Kai dainos skamba, kortelė užversta – pavadinimą pamatai tik atvertęs.',
      team: 'players', opts: ['hide', 'target', 'packs'], targets: [5, 8, 10], def: {hide: true, target: 10, packs: []}},
    duel: {name: 'Dvikova', short: 'Du žaidėjai prie vieno ekrano. Tas pats klausimas – kas pirmas paspaus teisingą atsakymą.',
      team: 'duel', opts: ['rounds', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų', def: {rounds: 10, packs: []}},
    party: {name: 'Vakarėlis', short: 'Komandos niūniuoja, aiškina ir rodo dainas, o kiti spėja. Laikmatis, taškai ir daug juoko.',
      team: 'teams', opts: ['time', 'target', 'types', 'packs'], times: [45, 60, 90], def: {time: 60, target: 10, packs: [], types: ['hum', 'explain', 'act']}},
    music: {name: 'Mano muzika', short: 'Įkelk savo MP3 failus ir žaisk tikrais garso fragmentais: trumpiausias klipas ir instrumentų sluoksniai.', team: 'none'}
  };
  HK.modeInfo = function (m) {
    return HK.MODES[m] || (HK.AUDIO_MODES && HK.AUDIO_MODES[m]) || (HK.YT_MODES && HK.YT_MODES[m]) || null;
  };
  HK.modeName = function (m) {
    if (m === 'daily') return 'Dienos daina';
    var M = HK.modeInfo(m);
    if (!M) return m;
    return /^a-/.test(m) ? 'MP3: ' + M.name : M.name; // kad nesusimaišytų su tais pačiais „YouTube“ žaidimais
  };
  /* į kurį meniu grįžti po žaidimo */
  HK.hub = function (m) { return /^a-/.test(m) ? 'music' : /^y-/.test(m) && !(HK.YT_MODES && HK.YT_MODES[m] && HK.YT_MODES[m].home) ? 'listen' : 'home'; };
  function ytOn() { return !!(HK.yt && HK.yt.possible()); }
  function partyOn() { return !!(HK.party && HK.party.on() && HK.games.phones); }

  /* ---------- Navigacija ---------- */
  var route = {name: 'home'};
  HK.go = function (name, arg) {
    route = {name: name, arg: arg};
    if (name === 'home') HK.show(home());
    else if (name === 'setup') HK.show(setup(arg));
    else if (name === 'daily') HK.show(HK.games.clue({daily: true, players: ['Tu']}));
    else if (name === 'songs') HK.show(songs());
    else if (name === 'records') HK.show(records(arg));
    else if (name === 'rules') HK.show(rules());
    else if (name === 'music') HK.show(HK.musicScreen ? HK.musicScreen() : home());
    else if (name === 'listen') HK.show(listen());
    else if (name === 'join' && HK.partyJoin) HK.show(arg && typeof arg === 'object' ? HK.partyJoin(arg.code, arg.auto) : HK.partyJoin(arg));
    else HK.show(home());
  };
  HK.start = function (mode, cfg) {
    route = {name: 'game', arg: mode};
    HK.lastStart = {mode: mode, cfg: cfg};
    var g = HK.games[mode] || (HK.audioGames && HK.audioGames[mode]);
    HK.show(g(cfg));
  };
  HK.confirmQuit = function () {
    HK.modal('<h3>Baigti žaidimą?</h3><p>Šio žaidimo taškai nebus išsaugoti.</p>' +
      '<div class="row"><button class="btn" data-close autofocus>Tęsti</button><button class="btn pri" id="quit-yes">Baigti</button></div>');
    var b = HK.$('#quit-yes');
    if (b) b.addEventListener('click', function () { HK.modalClose(); HK.go(HK.lastStart ? HK.hub(HK.lastStart.mode) : 'home'); });
  };

  /* ---------- Pradžia ---------- */
  function dailyCard() {
    var d = HK.dailyState(), r = d.results[HK.today()], n = HK.dayNumber();
    var status = r ? (r.ok ? 'Atspėta per ' + r.marks.length + ' ' + HK.plural(r.marks.length, 'bandymą', 'bandymus', 'bandymų') : 'Šiandien neatspėta') : 'Nauja daina jau laukia';
    var squares = r ? r.marks.map(function (m) { return '<i class="pip ' + m + '"></i>'; }).join('') : '';
    return '<button class="daily" data-act="daily"><span class="kicker">Dienos daina #' + n + '</span>' +
      '<b>' + (r ? 'Žiūrėti rezultatą' : 'Žaisti dabar') + '</b><span class="d-status">' + status + '</span>' +
      (squares ? '<span class="pips">' + squares + '</span>' : '') +
      '<span class="d-streak">Serija: ' + d.streak + ' d. · Rekordas: ' + d.best + ' d.</span></button>';
  }
  /* Plokštelė – atskiras <svg>, kurį sukame CSS transformacija: naršyklė jį suka vaizdo plokštės (GPU)
     lygmeniu ir neperpiešia kiekviename kadre – svarbu silpnoms televizorių naršyklėms. */
  var VINYL = '<div class="hero-art" aria-hidden="true">' + HK.discSvg() +
    '<svg class="eqs" viewBox="0 0 320 52">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      return '<rect x="' + (18 + i * 42) + '" y="6" width="26" height="46" rx="6" style="animation-delay:' + (i * 0.13).toFixed(2) + 's"/>';
    }).join('') + '</svg></div>';

  function home() {
    function cards() {
      // kai „YouTube“ veikia, Viktorinos vietoje – „Dainos gabalėlis“ (claude.ai „YouTube“ negroja, todėl ten lieka Viktorina)
      return Object.keys(HK.MODES).map(function (k) { return k === 'trivia' && ytOn() && HK.YT_MODES ? 'y-short' : k; })
        .filter(function (k) { return (k !== 'listen' || ytOn()) && (k !== 'phones' || partyOn()); }).map(function (k) {
        var m = HK.modeInfo(k);
        var tag = k === 'duel' ? '2 žaidėjai' : k === 'party' ? '2–4 komandos' : k === 'music' ? 'Su tavo MP3' : k === 'listen' ? 'Tikra muzika' :
          k === 'phones' ? 'Iki 4 telefonų' : 'Vienas arba kova';
        return '<button class="mode m-' + k + '" data-act="mode" data-m="' + k + '">' + icon(k) +
          '<b>' + m.name + '</b><span>' + m.short + '</span><em>' + tag + '</em></button>';
      }).join('');
    }
    function intro() {
      var n = HK.SONGS.length, songs = n + ' ' + HK.plural(n, 'lietuviška daina', 'lietuviškos dainos', 'lietuviškų dainų');
      return ytOn() ?
        'Nuo „Foje“ iki Eurovizijos: ' + songs + ', kurios skamba čia pat. Spėk iš pusės sekundės, iš užuominų ar laiko juostoje – vienas arba su draugais, telefone, kompiuteryje ar televizoriuje.' :
        'Nuo „Foje“ iki Eurovizijos: ' + songs + ', šeši žaidimai. Žaisk vienas arba kovok su draugais – telefone, kompiuteryje ar televizoriuje.';
    }
    return {
      title: '',
      ytDep: true,
      partyDep: true,
      render: function () {
        return '<section class="home"><div class="hero"><div class="hero-txt"><h1>Atspėk lietuvišką hitą</h1>' +
          '<p>' + intro() + '</p>' +
          dailyCard() + '</div>' + VINYL + '</div>' +
          '<h2 class="sec">Žaidimai</h2><div class="modes">' + cards() + '</div>' +
          '<div class="home-links">' + (partyOn() ? '<button class="btn ghost" data-act="join">Prisijungti prie kambario</button>' : '') +
          '<button class="btn ghost" data-act="songs">Dainų sąrašas</button>' +
          '<button class="btn ghost" data-act="records">Rekordai</button>' +
          '<button class="btn ghost" data-act="rules">Kaip žaisti</button></div></section>';
      },
      acts: {
        daily: function () { HK.go('daily'); },
        mode: function (el) {
          var m = el.getAttribute('data-m');
          if (m === 'music' || m === 'listen') HK.go(m); else HK.go('setup', m);
        },
        join: function () { HK.go('join', ''); },
        songs: function () { HK.go('songs'); },
        records: function () { HK.go('records'); },
        rules: function () { HK.go('rules'); }
      }
    };
  }

  /* ---------- Nustatymai prieš žaidimą ---------- */
  HK.setupScreen = setup;
  function setup(mode, extra) {
    var M = HK.modeInfo(mode);
    var backTo = extra && extra.back ? extra.back : HK.hub(mode);
    var cfg = HK.store.get('cfg.' + mode, null) || JSON.parse(JSON.stringify(M.def || {}));
    var names = HK.store.get(M.team === 'teams' ? 'teams' : 'players', null);
    if (!names || !names.length) names = M.team === 'teams' ? ['Komanda 1', 'Komanda 2'] : ['Žaidėjas 1', 'Žaidėjas 2'];
    if (cfg.multi == null) cfg.multi = M.team === 'duel' || M.team === 'teams';
    if (M.team === 'duel') { cfg.multi = true; while (names.length < 2) names.push('Žaidėjas ' + (names.length + 1)); }
    if (M.team === 'teams') { cfg.multi = true; while (names.length < 2) names.push('Komanda ' + (names.length + 1)); }

    function seg(key, values, labels) {
      return '<div class="seg" role="radiogroup">' + values.map(function (v, i) {
        var on = JSON.stringify(cfg[key]) === JSON.stringify(v);
        return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-act="set" data-k="' + key + '" data-v=\'' + JSON.stringify(v) + '\'>' + labels[i] + '</button>';
      }).join('') + '</div>';
    }
    function playersBlock() {
      if (M.team === 'none' && !cfg.multi) return '';
      if (!cfg.multi) return '';
      var max = M.team === 'duel' ? 2 : M.team === 'teams' ? 4 : 6;
      var min = 2;
      var list = names.slice(0, max);
      return '<div class="field"><p class="f-lab">' + (M.team === 'teams' ? 'Komandos' : 'Žaidėjai') + '</p><div class="plist">' +
        list.map(function (n, i) {
          return '<div class="prow" style="--pc:' + HK.COLORS[i] + '"><i></i><input id="pn' + i + '" type="text" maxlength="18" value="' + esc(n) + '" aria-label="Vardas ' + (i + 1) + '">' +
            (list.length > min ? '<button class="btn ghost x" data-act="rm" data-i="' + i + '" aria-label="Pašalinti">×</button>' : '') + '</div>';
        }).join('') + '</div>' +
        (list.length < max ? '<button class="btn ghost" data-act="add">+ Pridėti ' + (M.team === 'teams' ? 'komandą' : 'žaidėją') + '</button>' : '') + '</div>';
    }
    /* Dainų paketai: „Visos dainos“ arba vienas ar keli paketai (jų dainos sudedamos kartu) */
    if (!Array.isArray(cfg.packs)) cfg.packs = [];
    cfg.packs = HK.packKeys(cfg.packs);
    delete cfg.diff; // senų nustatymų sunkumo lygis nebenaudojamas
    // senų nustatymų likučiai (pvz. dvikova nebeturi laiko, Laiko juosta – ėjimų) išmetami, o nauji gauna numatytąsias reikšmes
    ['rounds', 'time', 'target', 'hide', 'src', 'types'].forEach(function (k) { if (!M.opts || M.opts.indexOf(k) < 0) delete cfg[k]; });
    if (M.def) for (var dk in M.def) if (cfg[dk] === undefined) cfg[dk] = JSON.parse(JSON.stringify(M.def[dk]));
    function playable(ks, songsSrc, all) { // kiek dainų tinka šiam žaidimui (all – „Dainos gabalėliui“ ir ne hitai)
      var yt = songsSrc || /^y-/.test(mode) || (mode === 'timeline' && cfg.hide !== false && ytOn());
      var list = yt && HK.yt ? HK.yt.songs(ks) : HK.pool(ks);
      if (mode === 'y-short' && !all) list = list.filter(HK.isHit);
      if (mode === 'timeline' || (mode === 'phones' && cfg.src === 'timeline')) list = list.filter(HK.exactYear);
      if (mode === 'clue') list = list.filter(function (s) { return s.e && HK.facts(s).length; });
      return list.length;
    }
    function packsBlock(songsSrc) {
      var ks = cfg.packs, n = playable(ks, songsSrc);
      var hits = mode === 'y-short', nAll = hits ? playable(ks, songsSrc, true) : n; // „Dainos gabalėlis“ skaičiuoja hitus
      var chip = function (k, name, on, count) {
        return '<button type="button" role="checkbox" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-act="pack" data-p="' + k + '">' +
          esc(name) + (count != null ? ' <small>' + count + '</small>' : '') + '</button>';
      };
      var chips = function (grp) { // grp: '' – pagrindiniai paketai, 'zanras' – žanrai (atskira eilutė)
        var min = grp ? 5 : 1; // žanras, kuriame šiam žaidimui mažiau nei 5 dainos, nerodomas (kad eilutė būtų trumpa)
        return HK.PACKS.filter(function (P) { return (P.grp || '') === grp; }).map(function (P) {
          var on = ks.indexOf(P.k) >= 0, c = playable([P.k], songsSrc);
          return c >= min || on ? chip(P.k, P.name, on, c) : ''; // paketas be tinkamų dainų šiam žaidimui (pvz. kalėdinės užuominų žaidime) nerodomas
        }).join('');
      };
      var genres = chips('zanras');
      return '<div class="field"><p class="f-lab">Dainų paketai</p><div class="seg multi packs">' +
        chip('', 'Visos dainos', !ks.length, null) + chips('') + '</div>' +
        (genres ? '<p class="f-lab f-sub">Žanrai</p><div class="seg multi packs">' + genres + '</div>' : '') +
        '<p class="f-note">' + (ks.length ? ks.map(function (k) { return HK.packOf(k).note; }).join(' + ') :
          'visos dainos' + HK.PACKS.filter(function (P) { return P.solo; }).map(function (P) { return ', be „' + P.name + '“'; }).join('')) +
        ' · ' + n + ' ' + (hits ? HK.plural(n, 'hitas', 'hitai', 'hitų') : HK.plural(n, 'daina', 'dainos', 'dainų')) +
        (hits && n < 10 && nAll > n ? ' (pritrūkus imamos daugiausiai žiūrėtos kitos)' : '') +
        (nAll < 5 ? ' – <b>per mažai šiam žaidimui, pridėk dar vieną paketą</b>' : '') + '</p></div>';
    }
    function readNames() {
      HK.$$('.plist input').forEach(function (el, i) { names[i] = el.value.trim() || (M.team === 'teams' ? 'Komanda ' : 'Žaidėjas ') + (i + 1); });
    }
    function body() {
      var h = '<section class="setup"><div class="setup-head">' + (ICONS[mode] ? icon(mode) : '') + '<div><h1>' + M.name + '</h1><p>' + M.short + '</p></div></div>';
      if (M.team === 'players') h += '<div class="field"><p class="f-lab">Kaip žaisite?</p>' + seg('multi', [false, true], ['Vienas', 'Kova su draugais']) + '</div>';
      h += playersBlock();
      var songsSrc = mode === 'phones' && cfg.src !== 'trivia' && ytOn();
      var tlPh = mode === 'phones' && cfg.src === 'timeline'; // Laiko juosta per telefonus: vietoj klausimų ir laiko – kortelių tikslas
      if (M.opts.indexOf('src') >= 0) {
        if (!ytOn() && cfg.src === 'songs') cfg.src = 'trivia';
        h += '<div class="field"><p class="f-lab">Ką žaisite?</p>' + (ytOn() ? seg('src', ['songs', 'trivia', 'timeline'], ['Dainas iš klausos', 'Viktoriną', 'Laiko juostą']) :
          seg('src', ['trivia', 'timeline'], ['Viktoriną', 'Laiko juostą'])) + '</div>';
      }
      if (M.opts.indexOf('rounds') >= 0 && !(mode === 'timeline' && !cfg.multi) && !tlPh)
        h += '<div class="field"><p class="f-lab">' + (songsSrc ? 'Dainų' : M.roundsLabel) + '</p>' + seg('rounds', M.rounds, M.rounds.map(String)) + '</div>';
      if (M.opts.indexOf('time') >= 0 && !tlPh)
        h += '<div class="field"><p class="f-lab">' + (mode === 'party' ? 'Laikas komandai' : 'Laikas atsakyti') + '</p>' +
          seg('time', M.times, M.times.map(function (t) { return t ? t + ' s' : 'Be laiko'; })) + '</div>';
      if (M.opts.indexOf('hide') >= 0 && ytOn())
        h += '<div class="field"><p class="f-lab">Kortelė</p>' + seg('hide', [true, false], ['Užversta – groja daina', 'Atversta – matai pavadinimą']) + '</div>';
      if (M.opts.indexOf('target') >= 0 && (mode === 'timeline' ? cfg.multi : mode === 'phones' ? tlPh : true)) {
        var tg = M.targets || [10, 15, 20];
        h += '<div class="field"><p class="f-lab">' + (mode === 'party' ? 'Žaidžiama iki' : 'Laimi surinkęs') + '</p>' +
          seg('target', tg, tg.map(function (t) { return t + (mode === 'party' ? ' tšk.' : ' kort.'); })) + '</div>';
      }
      if (M.opts.indexOf('types') >= 0)
        h += '<div class="field"><p class="f-lab">Užduotys (keičiasi kas ėjimą)</p><div class="seg multi">' +
          Object.keys(HK.PARTY_TYPES).map(function (k) {
            var on = cfg.types.indexOf(k) >= 0;
            return '<button type="button" role="checkbox" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-act="type" data-t="' + k + '">' + HK.PARTY_TYPES[k].label + '</button>';
          }).join('') + '</div></div>';
      if (M.opts.indexOf('packs') >= 0) h += packsBlock(songsSrc);
      if (mode === 'phones') {
        h += '<p class="f-note">Šis ekranas bus didysis: jame matysis klausimai' + (ytOn() ? ' ir skambės dainos' : '') +
          '. Kiekvienas žaidėjas atsakinės savo telefone – užteks nuskenuoti QR kodą. Daugiausia 4 telefonai.</p>';
      }
      if (extra && extra.note) h += '<p class="f-note">' + extra.note + '</p>';
      h += '<div class="row end"><button class="btn ghost" data-act="back">Atgal</button><button class="btn pri big" data-act="go" id="go">Pradėti</button></div></section>';
      return h;
    }
    var scr = {
      title: M.name,
      render: body,
      acts: {
        set: function (el) {
          readNames();
          cfg[el.getAttribute('data-k')] = JSON.parse(el.getAttribute('data-v'));
          HK.rerender();
          var again = HK.$('[data-k="' + el.getAttribute('data-k') + '"][data-v=\'' + el.getAttribute('data-v') + '\']');
          if (again && !HK.isTouch) HK.focus(again);
        },
        pack: function (el) {
          var k = el.getAttribute('data-p'), i = cfg.packs.indexOf(k);
          readNames();
          if (!k) cfg.packs = [];
          else if (i >= 0) cfg.packs.splice(i, 1);
          else cfg.packs.push(k);
          HK.rerender();
          var again = HK.$('[data-act="pack"][data-p="' + k + '"]');
          if (again && !HK.isTouch) HK.focus(again);
        },
        type: function (el) {
          var t = el.getAttribute('data-t'), i = cfg.types.indexOf(t);
          readNames();
          if (i >= 0 && cfg.types.length > 1) cfg.types.splice(i, 1); else if (i < 0) cfg.types.push(t);
          HK.rerender();
        },
        add: function () { readNames(); names.push((M.team === 'teams' ? 'Komanda ' : 'Žaidėjas ') + (names.length + 1)); HK.rerender(); var l = HK.$$('.plist input'); if (l.length) l[l.length - 1].select(); },
        rm: function (el) { readNames(); names.splice(+el.getAttribute('data-i'), 1); HK.rerender(); },
        back: function () { leaveSetup(); },
        go: function () {
          readNames();
          if (M.opts.indexOf('packs') >= 0 && playable(cfg.packs, mode === 'phones' && cfg.src !== 'trivia' && ytOn(), true) < 5) {
            HK.toast('Pasirinktuose paketuose per mažai dainų – pridėk dar vieną paketą'); return;
          }
          HK.store.set('cfg.' + mode, cfg);
          var max = M.team === 'duel' ? 2 : M.team === 'teams' ? 4 : 6;
          if (cfg.multi) HK.store.set(M.team === 'teams' ? 'teams' : 'players', names.slice(0, max));
          var run = JSON.parse(JSON.stringify(cfg));
          run.players = cfg.multi ? names.slice(0, max) : ['Tu'];
          if (extra && extra.attach) extra.attach(run);
          HK.sfx('tap');
          HK.start(mode, run);
        }
      },
      back: function () { leaveSetup(); }
    };
    function leaveSetup() {
      if (mode === 'phones' && HK.party) HK.party.endHosting(); // grįžta neprasidėjus naujam žaidimui – kambarys užsidaro
      HK.go(backTo);
    }
    return scr;
  }

  /* ---------- Rezultatai ---------- */
  function saveRecords(mode, rank, detail, solo) {
    var recs = HK.store.get('records', []), now = HK.today();
    rank.forEach(function (p) { recs.push({m: mode, n: p.name, s: p.score, d: now, o: detail, solo: solo}); });
    recs.sort(function (a, b) { return b.s - a.s; });
    var per = {};
    recs = recs.filter(function (r) { var k = r.m; per[k] = (per[k] || 0) + 1; return per[k] <= 40; });
    HK.store.set('records', recs);
  }
  /* rekordai iš žaidimų, kurie rezultatus rodo patys (Kova telefonais) */
  HK.saveRecords = function (mode, rank, opts) {
    saveRecords(mode, rank, describe({mode: mode, opts: opts, match: {solo: function () { return false; }}}), false);
  };
  HK.finish = function (res) {
    var m = res.match, rank = m.ranking(), solo = m.solo();
    var detail = describe(res);
    var best = HK.store.get('records', []).filter(function (r) { return r.m === res.mode && r.solo === solo; })
      .reduce(function (a, r) { return Math.max(a, r.s); }, -1);
    saveRecords(res.mode, rank, detail, solo);
    var newBest = solo && rank[0].score > best && best >= 0;
    HK.sfx('win');
    var unit = 'tšk.';
    HK.show({
      title: 'Rezultatai',
      render: function () {
        var head;
        if (solo) {
          var p = rank[0];
          var line = res.mode === 'timeline' ? (res.won ? 'Juosta sudėta! Puiku.' : res.out ? 'Pakete baigėsi dainos su metais.' : 'Gyvybės baigėsi.') :
            p.right + ' ' + HK.plural(p.right, 'teisingas', 'teisingi', 'teisingų') + ' · ' + p.wrong + ' ' + HK.plural(p.wrong, 'klaida', 'klaidos', 'klaidų');
          head = '<p class="kicker">' + HK.modeName(res.mode) + ' · ' + esc(detail) + '</p><h1 class="big-score">' + p.score + ' <span>' + unit + '</span></h1>' +
            '<p>' + line + '</p>' + (newBest ? '<p class="newbest">Naujas asmeninis rekordas!</p>' : '');
        } else {
          var tie = rank[1] && rank[1].score === rank[0].score;
          head = '<p class="kicker">' + HK.modeName(res.mode) + ' · ' + esc(detail) + '</p><h1>' + (tie ? 'Lygiosios!' : 'Laimėjo ' + esc(rank[0].name) + '!') + '</h1>' +
            '<ol class="podium">' + rank.map(function (p, i) {
              return '<li style="--pc:' + p.color + '"><span class="place">' + (i + 1) + '</span><span class="pn">' + esc(p.name) + '</span><b>' + p.score + '</b></li>';
            }).join('') + '</ol>';
        }
        return '<section class="results">' + head + '<div class="row"><button class="btn pri big" data-act="again" autofocus>Žaisti dar kartą</button>' +
          '<button class="btn" data-act="home">Kiti žaidimai</button><button class="btn ghost" data-act="rec">Rekordai</button></div></section>';
      },
      acts: {
        again: function () { HK.start(HK.lastStart.mode, HK.lastStart.cfg); },
        home: function () { HK.go(HK.hub(res.mode)); },
        rec: function () { HK.go('records', res.mode); }
      },
      back: function () { HK.go('home'); }
    });
  };
  function describe(res) {
    var o = res.opts || {}, parts = [];
    if (o.rounds && !(res.mode === 'timeline' && res.match.solo())) parts.push(o.rounds + ' ' + (res.mode === 'clue' || /^[ay]-/.test(res.mode) ? HK.plural(o.rounds, 'daina', 'dainos', 'dainų') : res.mode === 'timeline' ? HK.plural(o.rounds, 'ėjimas', 'ėjimai', 'ėjimų') : 'kl.'));
    if (o.time && res.mode !== 'party') parts.push(o.time + ' s');
    if (o.packs && o.packs.length) parts.push(HK.packLabel(o.packs));
    if (res.mode === 'party') parts.push('iki ' + o.target);
    if (res.mode === 'timeline' && !res.match.solo() && o.target) parts.push('iki ' + o.target + ' kort.');
    return parts.join(', ');
  }

  /* ---------- Rekordai ---------- */
  function records(sel) {
    var recs = HK.store.get('records', []);
    var modes = (HK.YT_MODES && ytOn() ? Object.keys(HK.YT_MODES) : []).concat(partyOn() || recs.some(function (r) { return r.m === 'phones'; }) ? ['phones'] : [])
      .concat(['clue', 'trivia', 'timeline', 'duel', 'party']).concat(HK.AUDIO_MODES ? Object.keys(HK.AUDIO_MODES) : []);
    sel = sel && modes.indexOf(sel) >= 0 ? sel : (ytOn() ? 'y-short' : 'trivia');
    var d = HK.dailyState();
    return {
      title: 'Rekordai',
      render: function () {
        var list = recs.filter(function (r) { return r.m === sel; }).slice(0, 10);
        return '<section class="records"><h1>Rekordai</h1>' +
          '<div class="stats"><div><b>' + d.played + '</b><span>dienos dainų</span></div><div><b>' + (d.played ? Math.round(d.won / d.played * 100) : 0) + '%</b><span>atspėta</span></div>' +
          '<div><b>' + d.streak + '</b><span>dabartinė serija</span></div><div><b>' + d.best + '</b><span>ilgiausia serija</span></div></div>' +
          '<div class="seg wrap">' + modes.map(function (m) {
            return '<button type="button" class="' + (m === sel ? 'on' : '') + '" data-act="sel" data-m="' + m + '">' + HK.modeName(m) + '</button>';
          }).join('') + '</div>' +
          (list.length ? '<ol class="rec-list">' + list.map(function (r, i) {
            return '<li><span class="place">' + (i + 1) + '</span><span class="pn">' + esc(r.n) + (r.solo ? '' : ' <small>kova</small>') + '</span><span class="meta">' + esc(r.o) + ' · ' + esc(r.d) + '</span><b>' + r.s + '</b></li>';
          }).join('') + '</ol>' : '<p class="empty">Dar nėra rezultatų – sužaisk ir būsi pirmas!</p>') +
          '<p class="f-note">Rekordai saugomi šioje naršyklėje.</p><div class="row"><button class="btn" data-act="home">Atgal</button>' +
          (recs.length ? '<button class="btn ghost" data-act="clear">Išvalyti rekordus</button>' : '') + '</div></section>';
      },
      acts: {
        sel: function (el) { sel = el.getAttribute('data-m'); HK.rerender(); var b = HK.$('[data-m="' + sel + '"]'); if (b && !HK.isTouch) HK.focus(b); },
        home: function () { HK.go('home'); },
        clear: function () {
          HK.modal('<h3>Ištrinti visus rekordus?</h3><p>Dienos dainos serija liks.</p><div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="clr">Ištrinti</button></div>');
          HK.$('#clr').addEventListener('click', function () { HK.store.set('records', []); recs = []; HK.modalClose(); HK.rerender(); });
        }
      },
      back: function () { HK.go('home'); }
    };
  }

  /* ---------- Taisyklės ---------- */
  function rules() {
    var R = [
      ['Dainos gabalėlis', ytOn, 'Kaip „Songless“: išgirsti vos pusę sekundės dainos. Neatspėjai ar spaudei „Praleisti“ – tas pats gabalėlis skamba ilgiau: 0,5 → 1 → 2 → 4 → 8 → 15 s. Atspėjus iš pirmo karto – 6 taškai, iš šešto – 1. ' +
        'Dainos – tik hitai (bent milijonas peržiūrų „YouTube“ arba visiems žinomos), o gabalėlis visada ta pati vieta prie priedainio, nes iš pusės sekundės atpažįstamas tik jis. ' +
        'Jei kurios nors dainos gabalėlis prasideda ne ten, „Dainų sąraše“ spausk „Kitas įrašas“ ir įklijuok nuorodą su laiku (pvz. …&t=62s).'],
      ['Klausyk ir spėk', ytOn, 'Dainos skamba čia pat žaidime – be vaizdo, tik garsas ir besisukanti plokštelė. „Greitas raundas“: 4 variantai, kuo greičiau – tuo daugiau taškų. „Muzikinė dvikova“: du žaidėjai prie vieno ekrano, laimi greitesnis. Po kiekvienos dainos gali jos pasiklausyti: grotuve yra pauzė ir laiko juosta (spausk ją – peršoksi į tą vietą), o mygtukas „Vaizdas“ parodo vaizdo įrašą, jei jo prireiktų.'],
      ['Kova telefonais', partyOn, 'Didysis ekranas (televizorius ar kompiuteris) sukuria kambarį ir parodo QR kodą. Iki 4 draugų jį nuskenuoja telefonais ir įrašo savo vardus. Dainos skamba ir klausimai rodomi didžiajame ekrane, o atsakymą kiekvienas spaudžia savo telefone. Teisingas atsakymas – 100 taškų ir iki 100 papildomų už greitį. Klausimas baigiasi, kai visi atsako arba baigiasi laikas. Jei telefono ryšys dingsta ar puslapis persikrauna, jis grįžta į žaidimą pats. Laiko juosta per telefonus: didysis ekranas groja dainą, eilė eina per telefonus – kieno eilė, tas savo telefone deda kortelę į juostą, o kiti per 7 sekundes gali mesti iššūkį (žetonas).'],
      ['Dainų paketai', 'Nustatymuose pasirink, iš kokių dainų žaisti: Eurovizija, Lietuviški hitai, Iki 2000, Po 2000, Kalėdinės – arba visos dainos. Eilutėje „Žanrai“ – Pop, Rokas, Hiphopas, Elektronika, Folk, Estrada. Galima pažymėti kelis paketus – jų dainos sudedamos kartu (kalėdinės skamba tik pasirinkus jų paketą). Žaidimas atsimena, ką neseniai matei: pirmiau rodomos dainos, klausimai ir faktai, kurių seniausiai nebuvo.'],
      ['Dienos daina', 'Kasdien viena paslaptinga daina, ta pati visiems. Turi 6 bandymus; kiekvienas klaidingas spėjimas ar „Praleisti“ atidaro naują užuominą. Rezultatą gali nukopijuoti ir pasigirti draugams. Nauja daina – po vidurnakčio.'],
      ['Atspėk dainą', 'Užuominos atsiveria po vieną: emodži → metai ir žanras → faktas → dar vienas faktas → atlikėjas → pavadinimas kita kalba (latviškai, lenkiškai, ispaniškai arba vokiškai). Faktai kaskart parenkami kiti. Atspėjus po pirmos užuominos – 6 taškai, po paskutinės – 1. Spėjimą rink iš sąrašo (rašyk kelias raides arba spausk „Visos“). Kovoje žaidėjai spėja paeiliui, kiekvienas savo dainą.'],
      ['Viktorina', 'Keturi atsakymai, vienas teisingas. Klausimai vis kitokie: kas atlieka, kurių metų daina, kuri seniausia ar naujausia, apie kurią dainą faktas, kuri daina Eurovizijoje buvo aukščiausiai, kuri joje visai neskambėjo… Teisingas atsakymas – 100 taškų ir iki 100 papildomų už greitį. Klaviatūroje gali spausti 1–4. Kovoje žaidėjai atsako paeiliui.' + (ytOn() ? ' Pradžios ekrane Viktorinos vietoje dabar „Dainos gabalėlis“, o jos klausimai liko „Dvikovoje“ ir „Kovoje telefonais“.' : '')],
      ['Laiko juosta', 'Kaip „Muzikiniame žaidime“: kiekvienas turi savo juostą, pradžioje – viena kortelė su metais. Kai dainos skamba, nauja kortelė užversta: groja daina, o tu ją nutempi (arba spaudi „Čia“) į vietą pagal metus ir atverti. Teisingai – kortelė lieka. Žetonai – tai tavo „pinigai“ pagalbai (pradžioje 2, daugiausia 5; monetos ant mygtukų rodo kainą): už 1 praleidi sunkią dainą ir gauni kitą, už 3 kortelė be spėjimo pati atsistoja į vietą, o kovoje už 1 meti iššūkį – jei kitas padėjo ne ten, o tu parodai teisingą vietą, kortelė tavo. Žetoną gauni, kai garsiai pasakai atlikėją ir pavadinimą, o atvertus kortelę pasirodo, kad pataikei (spausk „Atspėjau…“). Paspaudus žetonus žaidimo viršuje, tai paaiškinama dar kartą. Kovoje laimi pirmas surinkęs 5, 8 ar 10 kortelių; vienam – 3 gyvybės ir tikslas 10.'],
      ['Dvikova', 'Du žaidėjai mato tą patį klausimą. Kas pirmas paspaudžia teisingą atsakymą, gauna tašką; suklydęs tame klausime nebeatsako. Laiko limito nėra: jei niekas nežino – „Nežinom – toliau“. Telefoną padėkite ant stalo tarp savęs – kiekvienas slenka tik savo pusę. Klaviatūroje: 1–4 ir 7–0 (arba Q–R ir U–P).'],
      ['Vakarėlis', 'Komandos keičiasi paeiliui. Vienas narys mato dainą ir per nustatytą laiką ją niūniuoja, aiškina arba rodo pantomima, kiti spėja. „Atspėjo!“ – taškas, „Praleisti“ – kita daina. Laimi pirmoji pasiekusi tikslą (po pilno rato).'],
      ['Mano muzika', 'Įkelk savo garso failus (MP3, M4A, OGG, WAV) – jie lieka tik tavo naršyklėje. Režimai: „Trumpiausias klipas“ (0,5 → 16 s), „Sluoksniai“ (bosas → instrumentai → visas mišinys) ir „Greitas raundas“ (4 variantai, greitis = taškai).'],
      ['Valdymas televizoriuje', 'Rodyklės juda tarp mygtukų, „OK“/Enter – paspaudimas, „Atgal“/Esc – išeiti. Viršuje esantis mygtukas „Didinti“ padidina tekstą, kai žiūrima iš toli.']
    ];
    return {
      title: 'Kaip žaisti',
      partyDep: true,
      render: function () {
        // [pavadinimas, (kada rodyti,) tekstas]
        return '<section class="rules"><h1>Kaip žaisti</h1>' + R.filter(function (r) { return r.length < 3 || r[1](); }).map(function (r) {
          return '<div class="rule"><h3>' + r[0] + '</h3><p>' + r[r.length - 1] + '</p></div>';
        }).join('') +
          '<div class="rule about"><h3>Apie dainas ir garsą</h3><p>Dainų sąrašą sudaro žinomiausi lietuviški hitai: visos Lietuvos Eurovizijos dainos (1994–2026), M.A.M.A. ir „Radiocentro“ metų dainos, „YouTube“ ir „Spotify“ rekordininkės bei klasika. Faktai patikrinti pagal viešus šaltinius (2026 m. gruodis).</p>' +
          (ytOn() ?
            '<p>Dainos groja iš „YouTube“ įrašų (dažniausiai oficialių atlikėjų ar leidėjų) – nieko nesiunčiama į šį serverį. Jei kuri nors daina negroja (įrašo savininkas neleidžia jo įterpti) arba groja ne ta, atsidaryk ją „Dainų sąraše“, spausk „Klausyti“, tada „Kitas įrašas“ ir įklijuok tinkamo vaizdo įrašo nuorodą.</p></div>' :
            '<p>Šis puslapis neleidžia groti muzikos iš kitų svetainių (pavyzdžiui, claude.ai saugumo taisyklės draudžia „YouTube“ grotuvą), o dainų įrašai saugomi autorių teisių. Todėl čia žaidimai remiasi užuominomis, o tikrą garsą gali įjungti per „Mano muziką“ su savo failais. ' +
            'Su dainomis, kurios skamba čia pat, žaisk žaidimo svetainėje: <a href="' + HK.SITE + '" target="_blank" rel="noopener">' + esc(HK.SITE.replace(/^https?:\/\/|\/$/g, '')) + '</a>.</p></div>') +
          '<div class="row"><button class="btn pri" data-act="home" autofocus>Atgal</button></div></section>';
      },
      acts: { home: function () { HK.go('home'); } },
      back: function () { HK.go('home'); }
    };
  }

  /* ---------- Dainų sąrašas ---------- */
  function eraKey(s) { var e = HK.era(s); return e == null ? 9999 : e; } // nežinomo laikotarpio dainos – sąrašo gale
  function packNames(s) { return (s.p || []).map(function (k) { var P = HK.packOf(k); return P ? P.name : ''; }).join(' '); }
  function songs() {
    var q = '';
    function rows() {
      var t = HK.norm(q).split(' ').filter(Boolean);
      var list = HK.SONGS.filter(function (s) {
        var k = HK.norm(s.t + ' ' + s.a + ' ' + (s.y || s.dec || '') + ' ' + (s.ev ? 'eurovizija' : '') + ' ' + (s.mama ? 'mama' : '') + ' ' + packNames(s));
        return t.every(function (x) { return k.indexOf(x) >= 0; });
      }).sort(function (a, b) { return eraKey(a) - eraKey(b) || a.t.localeCompare(b.t, 'lt'); });
      if (!list.length) return '<p class="empty">Nieko nerasta.</p>';
      return '<ul class="song-list">' + list.map(function (s) {
        var tags = [];
        if (s.ev) tags.push('Eurovizija ' + s.ev[0]);
        if (s.mama) tags.push('M.A.M.A. ' + s.mama);
        if (s.p) tags.push(packNames(s));
        return '<li><span class="yr">' + esc(s.y || HK.periodLabel(s)) + '</span><div><b>' + esc(s.t) + '</b><span>' + esc(s.a) + '</span>' +
          '<small>' + tags.map(esc).join(' · ') + '</small></div>' +
          (ytOn() ? '<button type="button" class="btn ghost listen-b" data-yt="' + esc(s.id) + '" aria-label="Klausyti: ' + esc(s.t) + '">▶ Klausyti</button>' :
            '<a href="' + HK.ytWatch(s) + '" target="_blank" rel="noopener" aria-label="Klausyti „YouTube“">Klausyti</a>') + '</li>';
      }).join('') + '</ul>';
    }
    return {
      title: 'Dainų sąrašas',
      render: function () {
        return '<section class="songs"><h1>Dainų sąrašas <small>' + HK.SONGS.length + '</small></h1>' +
          '<input id="song-q" type="search" placeholder="Ieškok: pavadinimas, atlikėjas, metai, „eurovizija“…" autocomplete="off">' +
          '<div id="song-rows">' + rows() + '</div><div class="row"><button class="btn" data-act="home">Atgal</button></div></section>';
      },
      ytDep: true,
      mount: function (v) {
        var inp = HK.$('#song-q', v);
        inp.addEventListener('input', function () { q = inp.value; HK.$('#song-rows', v).innerHTML = rows(); });
        if (ytOn()) HK.yt.warm(); // grotuvą paruošiam iš anksto – pirmas „Klausyti“ suveiks greičiau
      },
      acts: { home: function () { HK.go('home'); } },
      back: function () { HK.go('home'); }
    };
  }

  /* ---------- Klausyk ir spėk („YouTube“ žaidimai) ---------- */
  function listen() {
    var M = HK.YT_MODES || {};
    return {
      title: 'Klausyk ir spėk',
      ytDep: true,
      render: function () {
        if (!ytOn()) {
          return '<section class="music"><h1>Klausyk ir spėk</h1><p class="empty">Čia „YouTube“ grotuvas neveikia (pavyzdžiui, claude.ai puslapyje arba kai jį blokuoja naršyklės plėtinys). ' +
            'Su dainomis, kurios skamba čia pat, žaisk žaidimo svetainėje <a href="' + HK.SITE + '" target="_blank" rel="noopener">' + esc(HK.SITE.replace(/^https?:\/\/|\/$/g, '')) + '</a>, ' +
            'o čia tikrą garsą gali įjungti per „Mano muziką“ su savo failais.</p><div class="row"><button class="btn" data-act="home">Atgal</button></div></section>';
        }
        return '<section class="music listen"><div class="setup-head">' + icon('listen') + '<div><h1>Klausyk ir spėk</h1>' +
          '<p>Dainos skamba čia pat žaidime – jokio vaizdo, tik garsas ir besisukanti plokštelė. Po kiekvienos dainos gali jos pasiklausyti ilgiau.</p></div></div>' +
          '<div class="modes three">' + Object.keys(M).filter(function (k) { return !M[k].home; }).map(function (k) {
            return '<button class="mode m-' + k + '" data-act="play" data-m="' + k + '"><b>' + M[k].name + '</b><span>' + M[k].short + '</span>' +
              '<em>' + (M[k].team === 'duel' ? '2 žaidėjai' : 'Vienas arba kova') + '</em></button>';
          }).join('') + '</div>' +
          '<p class="f-note">Jei pirmą kartą daina neprasideda, paspausk pasirodžiusį vaizdą – kai kurios naršyklės (ypač „iPhone“) to prašo. ' +
          'Jei kuri nors daina negroja arba groja ne ta, ją pakeisti gali „Dainų sąraše“.</p>' +
          '<div class="row"><button class="btn" data-act="home">Atgal</button><button class="btn ghost" data-act="songs">Dainų sąrašas</button></div></section>';
      },
      mount: function () { if (ytOn()) HK.yt.warm(); },
      acts: {
        play: function (el) { HK.go('setup', el.getAttribute('data-m')); },
        home: function () { HK.go('home'); },
        songs: function () { HK.go('songs'); }
      },
      back: function () { HK.go('home'); }
    };
  }

  /* ---------- Antraštės mygtukai ---------- */
  var SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var HDR = {
    on: SVG + '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    off: SVG + '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    big: SVG + '<path d="M3 18l4.5-12L12 18M4.6 14h5.8"/><path d="M18 8v8M14 12h8"/></svg>',
    fs: SVG + '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'
  };
  function applySettings() {
    document.documentElement.classList.toggle('big', !!HK.settings.big);
    var s = HK.$('#btn-sfx');
    if (s) { s.setAttribute('aria-pressed', HK.settings.sfx ? 'true' : 'false'); s.innerHTML = (HK.settings.sfx ? HDR.on : HDR.off) + '<span class="lg">Garsas</span>'; }
    var b = HK.$('#btn-big');
    if (b) { b.setAttribute('aria-pressed', HK.settings.big ? 'true' : 'false'); b.innerHTML = HDR.big + '<span class="lg">Didinti</span>'; }
    var f = HK.$('#btn-fs');
    if (f && !f.innerHTML) f.innerHTML = HDR.fs + '<span class="lg">Visas ekranas</span>';
  }
  function bindHeader() {
    HK.$('#brand').addEventListener('click', function () {
      var c = HK.current();
      if (c && c.back && /game/.test(HK.view().innerHTML.slice(0, 40))) c.back(); else HK.go('home');
    });
    HK.$('#btn-sfx').addEventListener('click', function () { HK.settings.sfx = !HK.settings.sfx; HK.store.set('settings', HK.settings); applySettings(); HK.sfx('tap'); });
    HK.$('#btn-big').addEventListener('click', function () { HK.settings.big = !HK.settings.big; HK.store.set('settings', HK.settings); applySettings(); });
    var fs = HK.$('#btn-fs');
    var canFs = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!canFs) fs.hidden = true;
    fs.addEventListener('click', function () {
      try {
        var d = document, el = d.documentElement;
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else {
          var r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
          if (r && r.catch) r.catch(function () { HK.toast('Visas ekranas čia neleidžiamas'); });
        }
      } catch (e) { HK.toast('Visas ekranas čia neleidžiamas'); }
    });
    applySettings();
  }

  /* ---------- Paleidimas ---------- */
  function boot(data) {
    bindHeader();
    if (HK.yt) {
      HK.yt.init();
      // jei „YouTube“ nepavyko įkelti, perpiešiam ekraną be jo mygtukų
      HK.yt.onChange(function (state) { var c = HK.current(); if (state === 'blocked' && c && c.ytDep) HK.rerender(); });
    }
    var pb = null;
    if (HK.party) {
      HK.party.check();
      // jei kambarių serverio nėra, paslepiam „Kova telefonais“
      HK.party.onChange(function (state) { var c = HK.current(); if (state === 'no' && c && c.partyDep) HK.rerender(); });
      pb = HK.party.boot();
    }
    var r = data && data.route;
    if (pb && pb.join != null) HK.go('join', {code: pb.join, auto: !!pb.auto}); // telefonas: nuskenuotas QR kodas arba grįžimas į kambarį
    else if (pb && pb.host) HK.start('phones', pb.host);                     // didysis ekranas perkrautas žaidžiant
    else if (r && (r.name === 'setup' || r.name === 'songs' || r.name === 'records' || r.name === 'rules' || r.name === 'music' || r.name === 'listen')) HK.go(r.name, r.arg);
    else HK.go('home');
    try {
      if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
        window.claude.hot.snapshot(function () { return {route: route.name === 'game' ? {name: 'home'} : route}; });
      }
    } catch (e) { /* nebūtina */ }
  }
  function ready() {
    var hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(boot);
    else boot(hot && hot.data ? hot.data : {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})(window.HK);
