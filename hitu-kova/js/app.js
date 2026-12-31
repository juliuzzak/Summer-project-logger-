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
    'y-quick': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'y-duel': '<path d="M4 4l7 7M4 4h4M4 4v4"/><path d="M20 4l-7 7M20 4h-4M20 4v4"/><circle cx="12" cy="17" r="3.2"/><path d="M12 15.8v1.2"/>',
    'a-layers': '<path d="M12 3.5l8.5 4.7L12 13 3.5 8.2z"/><path d="M3.5 12.2L12 17l8.5-4.8"/><path d="M3.5 16.2L12 21l8.5-4.8"/>',
    'l-join': '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M14 14h2.5v2.5M20.5 14v6.5H14"/>',
    'l-songs': '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.1M4.5 12h.1M4.5 18h.1"/>',
    'l-records': '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.5a2.5 2.5 0 0 0 2.5 4M16 6h2.5a2.5 2.5 0 0 1-2.5 4"/><path d="M12 13v4M8.5 20h7M10 17h4"/>',
    'l-rules': '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.5"/><path d="M12 17.2v.1"/>',
    phones: '<rect x="7.5" y="2.5" width="9" height="19" rx="2.2"/><path d="M11 18.5h2"/><path d="M4.2 8.6a5.5 5.5 0 0 0 0 6.8M19.8 8.6a5.5 5.5 0 0 1 0 6.8"/>',
    music: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>'
  };
  ICONS['a-short'] = ICONS['y-short']; ICONS['a-quick'] = ICONS['y-quick'];
  HK.icon = function (k) { return ICONS[k] ? icon(k) : ''; }; // „Mano muzikos“ ekranui (audio.js)
  function icon(k) { // i-… – žaidimo spalva (style.css), todėl ikona visur tos pačios spalvos: meniu, pranešimuose, kambaryje
    return '<svg class="ico i-' + k + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</svg>';
  }

  HK.MODES = {
    listen: {name: 'Klausyk ir spėk', short: 'Greitas raundas ir dvikova', team: 'none'},
    phones: {name: 'Kova telefonais', short: 'Draugai atsako telefonais',
      team: 'phones', opts: ['src', 'rounds', 'time', 'target', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų', times: [10, 15, 20], targets: [5, 8, 10],
      def: {src: 'songs', rounds: 10, time: 15, target: 10, packs: []}},
    clue: {name: 'Atspėk dainą', short: 'Šešios užuominos',
      team: 'players', opts: ['rounds', 'packs'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5, packs: []}},
    trivia: {name: 'Viktorina', short: 'Klausimai apie hitus',
      team: 'players', opts: ['rounds', 'time', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų kiekvienam', times: [0, 10, 15, 20], def: {rounds: 10, time: 15, packs: []}},
    timeline: {name: 'Laiko juosta', short: 'Dėliok dainas pagal metus',
      team: 'players', opts: ['hide', 'target', 'packs'], targets: [5, 8, 10], def: {hide: true, target: 10, packs: []}},
    duel: {name: 'Dvikova', short: 'Vienas prieš vieną',
      team: 'duel', opts: ['rounds', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Klausimų', def: {rounds: 10, packs: []}},
    party: {name: 'Vakarėlis', short: 'Niūniuok, aiškink, rodyk',
      team: 'teams', opts: ['time', 'target', 'packs'], times: [45, 60, 90], targets: [5, 10, 15], def: {time: 60, target: 10, packs: []}},
    music: {name: 'Mano muzika', short: 'Žaisk su savo MP3', team: 'none'}
  };
  /* Kaip žaisti: po tris trumpus žingsnius. Rodoma nustatymuose (mygtukas „?“) ir taisyklėse – vienas šaltinis abiem. */
  HK.HOW = {
    daily: ['Kasdien – viena daina, ta pati visiems.', 'Šeši bandymai: kiekvienas atveria naują užuominą.', 'Pasidalink rezultatu su draugais.'],
    'y-short': ['Skamba pusė sekundės hito.', 'Neatspėji – tas pats gabalėlis skamba ilgiau, iki 15 s.', 'Atspėjus iš karto – 6 taškai, vėliau – mažiau.'],
    'y-quick': ['Skamba daina.', 'Rink pavadinimą iš keturių.', 'Kuo greičiau atsakai, tuo daugiau taškų.'],
    'y-duel': ['Du žaidėjai, vienas ekranas.', 'Skamba daina – spausk jos pavadinimą.', 'Suklydai – šioje dainoje nebespėji.'],
    phones: ['Didysis ekranas parodo QR kodą – iki 6 draugų jį nuskenuoja telefonais.', 'Atsakymai – telefonuose. Kuo greičiau paspaudi, tuo daugiau taškų.', 'Kambarys lieka atidarytas: baigę galite rinktis kitą žaidimą.'],
    snip: ['Klausyk: didysis ekranas pagroja tik pusę sekundės dainos.', 'Rašyk telefone: pavadinimą arba atlikėją. Laikas neribojamas.', 'Nežinai? Spausk „Praleisti“ – kai pasisako visi, skamba ilgiau, bet taškų mažiau (nuo 6 iki 1).', 'Paskutinis gabalėlis – su keturiais variantais. Pirmam atspėjusiam – taškas daugiau.'],
    clue: ['Užuominos atsiveria po vieną: emodži, metai, faktai…', 'Rašyk pavadinimą arba atlikėją.', 'Kuo mažiau užuominų prireikė, tuo daugiau taškų.'],
    trivia: ['Keturi atsakymai, vienas teisingas.', 'Klausimai apie atlikėjus, metus ir Euroviziją.', 'Greičiau atsakai – daugiau taškų.'],
    timeline: ['Spausk vinilą – pasigirs daina, o jos kortelė užversta.', 'Įstatyk ją į juostą pagal metus: telefone naujausios viršuje, kompiuteryje – dešinėje. Pataikei – kortelė lieka.', 'Žinai dainą? Spausk „Žinau dainą“ ir įrašyk pavadinimą bei atlikėją – atspėjęs gausi žetoną.'],
    duel: ['Du žaidėjai prie vieno ekrano.', 'Abu mato tą patį klausimą.', 'Kas pirmas atsako teisingai, gauna tašką.'],
    party: ['Komanda pasirenka, ką darys: niūniuos, aiškins ar rodys.', 'Vienas mato dainą, kiti spėja, kol eina laikas.', 'Kas pirmas surenka tikslą, laimi – kitos komandos dar sužaidžia paskutinį ratą.'],
    music: ['Įkelk savo MP3 – jie lieka tik šioje naršyklėje.', 'Rink režimą: klipas, sluoksniai ar greitas raundas.', 'Atspėk iš kuo trumpesnio gabalo.'],
    packs: ['Nustatymuose pasirink, iš kokių dainų žaisti.', 'Galima pažymėti kelis paketus – dainos sudedamos.', 'Pirmiausia skamba tos, kurių seniausiai negirdėjai.'],
    tv: ['Rodyklės – judėti, OK – spausti, Atgal – išeiti.', 'Krumpliaratis viršuje – didesnis tekstas.', 'Kovoje telefonais televizorius – ekranas, telefonai – pultai.']
  };
  HK.HOW['a-short'] = HK.HOW['y-short']; HK.HOW['a-quick'] = HK.HOW['y-quick'];
  HK.HOW['a-layers'] = ['Pirma girdi tik bosą ir ritmą.', 'Po kiekvieno spėjimo prisideda vis daugiau muzikos.', 'Kuo anksčiau atspėji, tuo daugiau taškų.'];
  HK.howModal = function (k) {
    var H = HK.HOW[k];
    if (!H) return;
    HK.modal('<h2>' + esc(k === 'snip' ? HK.party.games.snip.name : HK.modeName(k)) + '</h2><ol class="how">' + H.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<div class="row"><button class="btn pri" data-close autofocus>Aišku</button></div>');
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
    else if (name === 'room') HK.start('phones', cfgOf('phones')); // kambarys: naujas arba tas pats, jei jau atidarytas
    else if (name === 'daily') HK.show(HK.games.clue({daily: true, players: ['Tu']}));
    else if (name === 'songs') HK.show(songs());
    else if (name === 'records') HK.show(records(arg));
    else if (name === 'rules') HK.show(rules());
    else if (name === 'music') HK.show(HK.musicScreen ? HK.musicScreen() : home());
    else if (name === 'listen') HK.show(listen());
    else if (name === 'join' && HK.partyJoin) HK.show(arg && typeof arg === 'object' ? HK.partyJoin(arg.code, arg.auto) : HK.partyJoin(arg));
    else HK.show(home());
  };
  HK.start = function (mode, cfg, old) { // old – tęsiamas nebaigtas žaidimas (HK.session.get())
    var g = HK.games[mode] || (HK.audioGames && HK.audioGames[mode]), scr = g(cfg, old && old.s);
    route = {name: 'game', arg: mode};
    HK.lastStart = {mode: mode, cfg: cfg};
    if (scr.ses && (!old || old.id === scr.ses.id)) scr.ses.c = cfg; else HK.session.tag(scr, mode, cfg, old); // į tą patį kambarį grįžtama ne kartą
    HK.show(scr);
  };
  /* Nustatymai žaidimo metu ir po jo: „Atgal“ grąžina į tą patį žaidimą. Vakarėlyje pakeitus nustatymus taškai lieka, kituose – iš naujo. */
  HK.tweak = function () {
    route = {name: 'setup', arg: HK.lastStart.mode};
    HK.show(setup(HK.lastStart.mode, {play: true}));
  };
  function canTweak() { var m = route.name === 'game' && HK.lastStart ? HK.lastStart.mode : ''; return !!m && !!HK.modeInfo(m).opts && m !== 'phones' && !/^a-/.test(m); }
  /* Tęsti nebaigtą žaidimą. Jei įrašas netinka (pvz. pasikeitė dainų sąrašas), jis ištrinamas – kad klaida nesikartotų kaskart atidarius. */
  HK.resume = function () {
    var g = HK.session.get();
    if (!g) return false;
    try { HK.start(g.m, g.c, g); return true; } catch (e) { console.error(e); }
    HK.session.clear(); HK.go('home'); HK.toast('Šio žaidimo tęsti nepavyko');
    return true;
  };
  HK.confirmQuit = function (keep) { // keep – žaidimas lieka išsaugotas, jį bus galima tęsti
    if (keep === undefined) keep = HK.session.on();
    var set = keep && canTweak() ? '<button class="btn" id="quit-set">Keisti nustatymus</button>' : '';
    HK.modal(keep ? '<h3>Išeiti iš žaidimo?</h3><p>Žaidimas liks išsaugotas – tęsti galėsi iš pradžios ekrano.</p>' +
      '<div class="row"><button class="btn" data-close autofocus>Likti</button>' + set + '<button class="btn pri" id="quit-yes">Išeiti</button></div>' :
      '<h3>Baigti žaidimą?</h3><p>Šio žaidimo taškai nebus išsaugoti.</p>' +
      '<div class="row"><button class="btn" data-close autofocus>Tęsti</button><button class="btn pri" id="quit-yes">Baigti</button></div>');
    HK.$('#quit-yes').addEventListener('click', function () { HK.modalClose(); HK.go(HK.lastStart ? HK.hub(HK.lastStart.mode) : 'home'); });
    if (set) HK.$('#quit-set').addEventListener('click', function () { HK.modalClose(); HK.tweak(); });
  };

  /* ---------- Pradžia ---------- */
  function dailyCard() {
    var d = HK.dailyState(), r = d.results[HK.today()], n = HK.dayNumber();
    var squares = r ? r.marks.map(function (m) { return '<i class="pip ' + m + '"></i>'; }).join('') : '';
    var status = r ? (r.ok ? 'Atspėta iš ' + r.marks.length + '-o karto' : 'Šiandien neatspėta') : '';
    return '<button class="daily" data-act="daily"><span class="kicker">Dienos daina #' + n + '</span>' +
      '<b>' + (r ? 'Rezultatas' : 'Žaisti') + '</b>' +
      (status ? '<span class="d-status">' + status + '</span>' : '') +
      (squares ? '<span class="pips">' + squares + '</span>' : '') +
      (d.best ? '<span class="d-streak">Serija ' + d.streak + ' d. · rekordas ' + d.best + ' d.</span>' : '') + '</button>';
  }
  function bigCard(cls, act, ico, title, text, ps, x, xLabel) { // kortelė pradžios viršuje; ps – žaidėjai (su taškais, jei žaidžiama)
    return '<div class="resume m-' + cls + '"><button class="rs-go" data-act="' + act + '">' + icon(ico) +
      '<span class="rs-t"><b>' + esc(title) + '</b><small>' + esc(text) + '</small></span>' +
      (ps.length ? '<span class="rs-p">' + ps.map(function (p) {
        return '<span style="--pc:' + esc(p.color) + '" aria-label="' + esc(p.name) + (p.score == null ? '' : ': ' + p.score) + '">' + HK.av(p) + (p.score == null ? '' : '<b>' + p.score + '</b>') + '</span>';
      }).join('') + '</span>' : '') +
      '</button><button class="rs-x" data-act="' + x + '" aria-label="' + xLabel + '">✕</button></div>';
  }
  /* Nebaigtas žaidimas: kas žaidė, kiek taškų – ir vienas didelis mygtukas „Tęsti“ */
  function resumeCard() {
    var g = HK.session.get();
    if (!g || (/^y-/.test(g.m) && !ytOn()) || g.m === 'phones') return ''; // kova telefonais – kambario kortelėje
    var i = g.i || {};
    return bigCard(g.m, 'resume', g.m, 'Tęsti žaidimą', [HK.modeInfo(g.m).name, i.t].filter(Boolean).join(' · '), i.p || [], 'drop', 'Ištrinti nebaigtą žaidimą');
  }
  /* Atidarytas kambarys: telefonai laukia, kol bus parinktas žaidimas (arba tęsiamas pristabdytas) */
  function roomCard() {
    var r = partyOn() ? HK.party.card() : null;
    if (!r) return '';
    return bigCard('phones', 'room', 'phones', 'Kambarys ' + r.code, r.game ? r.game + ' – pauzė' : 'Rinktis žaidimą',
      r.game ? r.players : r.players.map(function (p) { return {name: p.name, animal: p.animal, color: p.color}; }), 'shut', 'Uždaryti kambarį');
  }
  HK.paintRoom = function () { var el = HK.$('#room-card'); if (el) el.innerHTML = roomCard(); };
  /* Plokštelė – atskiras <svg>, kurį sukame CSS transformacija: naršyklė jį suka vaizdo plokštės (GPU)
     lygmeniu ir neperpiešia kiekviename kadre – svarbu silpnoms televizorių naršyklėms. */
  var VINYL = '<div class="hero-art" aria-hidden="true">' + HK.discSvg() + '</div>';

  /* Pradžios ekrano žaidimai, svarbiausi pirmi. Kai „YouTube“ negroja (claude.ai), muzikinių žaidimų nėra, o jų vietoje – Viktorina. */
  function homeModes() {
    var yt = ytOn() && !!HK.YT_MODES;
    return [yt && 'y-short', 'timeline', yt && 'listen', partyOn() && 'phones', 'clue', !yt && 'trivia', 'duel', 'party', 'music']
      .filter(function (k) { return !!k; });
  }
  HK.homeModes = homeModes;

  function home() {
    function tile(k) {
      var m = HK.modeInfo(k);
      return '<button class="mode m-' + k + '" data-act="mode" data-m="' + k + '">' + icon(k) + '<b>' + m.name + '</b><span>' + m.short + '</span></button>';
    }
    function link(act, label) { return '<button class="hl" data-act="' + act + '">' + icon('l-' + act) + '<span>' + label + '</span></button>'; }
    return {
      title: '',
      ytDep: true,
      partyDep: true,
      render: function () {
        var n = HK.SONGS.length;
        return '<section class="home"><div id="room-card">' + roomCard() + '</div>' + resumeCard() + '<div class="hero"><div class="hero-txt"><h1>Atspėk lietuvišką hitą</h1>' +
          '<p class="lead">' + n + ' ' + HK.plural(n, 'daina', 'dainos', 'dainų') + ' – nuo „Foje“ iki Eurovizijos</p>' +
          dailyCard() + '</div>' + VINYL + '</div>' +
          '<div class="modes">' + homeModes().map(tile).join('') + '</div>' +
          '<nav class="home-links" aria-label="Daugiau">' + (partyOn() ? link('join', 'Prisijungti') : '') +
          link('songs', 'Dainos') + link('records', 'Rekordai') + link('rules', 'Taisyklės') + '</nav></section>';
      },
      acts: {
        resume: function () { HK.sfx('tap'); if (!HK.resume()) HK.go('home'); },
        drop: function () {
          HK.modal('<h3>Ištrinti nebaigtą žaidimą?</h3><p>Jo tęsti nebegalėsi.</p><div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="drop-yes">Ištrinti</button></div>');
          HK.$('#drop-yes').addEventListener('click', function () { HK.session.clear(); HK.modalClose(); HK.rerender(); });
        },
        room: function () { HK.sfx('tap'); HK.go('room'); },
        shut: function () {
          HK.modal('<h3>Uždaryti kambarį?</h3><p>Visi telefonai atsijungs.</p><div class="row"><button class="btn" data-close autofocus>Ne</button><button class="btn pri" id="shut-yes">Uždaryti</button></div>');
          HK.$('#shut-yes').addEventListener('click', function () { HK.modalClose(); HK.party.close(); HK.paintRoom(); });
        },
        daily: function () { HK.go('daily'); },
        mode: function (el) {
          var m = el.getAttribute('data-m');
          if (m === 'phones') { HK.sfx('tap'); HK.go('room'); } // žaidimas ir jo nustatymai renkami pačiame kambaryje
          else if (m === 'music' || m === 'listen') HK.go(m);
          else HK.go('setup', m);
        },
        join: function () { HK.go('join', ''); },
        songs: function () { HK.go('songs'); },
        records: function () { HK.go('records'); },
        rules: function () { HK.go('rules'); }
      }
    };
  }

  /* ---------- Nustatymai prieš žaidimą ---------- */
  /* Išsaugoti nustatymai: senų versijų likučiai išmetami (pvz. dvikova nebeturi laiko, Laiko juosta – ėjimų), nauji gauna numatytąsias reikšmes */
  function cfgOf(mode) {
    var M = HK.modeInfo(mode), cfg = HK.store.get('cfg.' + mode, null) || {}, k;
    delete cfg.diff; delete cfg.players;
    ['rounds', 'time', 'target', 'hide', 'src', 'types'].forEach(function (x) { if (!M.opts || M.opts.indexOf(x) < 0) delete cfg[x]; });
    if (M.def) for (k in M.def) if (cfg[k] === undefined) cfg[k] = JSON.parse(JSON.stringify(M.def[k]));
    cfg.packs = HK.packKeys(cfg.packs);
    // žanrai – tik įjungus nustatymuose (krumpliaratis viršuje); kitaip seni pasirinkimai nebegalioja
    if (!HK.settings.genres) cfg.packs = cfg.packs.filter(function (p) { return HK.packOf(p).grp !== 'zanras'; });
    return cfg;
  }
  HK.setupScreen = setup;
  function setup(mode, extra) { // extra: back – kur grįžti, note – pastaba, attach – papildo nustatymus, play – atidaryta iš žaidimo (žr. HK.tweak)
    var M = HK.modeInfo(mode);
    var backTo = extra && extra.back ? extra.back : HK.hub(mode);
    var room = mode === 'phones'; // kambaryje pasirinkto žaidimo nustatymai: baigus grįžtama į kambarį
    var cfg = cfgOf(mode);
    function live() { var g = extra && extra.play ? HK.session.get() : null; return g && g.m === mode ? g : null; } // žaidimas, iš kurio čia ateita
    var shown = []; // sąraše rodomi veikėjai (js/animals.js)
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
      shown = HK.animalsOf(list);
      return '<div class="field"><p class="f-lab">' + (M.team === 'teams' ? 'Komandos' : 'Žaidėjai') + '</p><div class="plist">' +
        list.map(function (n, i) {
          return '<div class="prow" style="--pc:' + HK.COLORS[i] + '">' +
            (list.length > 1 ? '<button type="button" class="grip" aria-label="Perkelti: ' + esc(n) + ' (rodyklės aukštyn ir žemyn)">' + HK.GRIP + '</button>' : '') +
            '<button type="button" class="avb" data-act="animal" data-i="' + i + '" aria-label="Veikėjas: ' + HK.animal(shown[i]).n + '. Pakeisti">' + HK.av({animal: shown[i], color: HK.COLORS[i]}) + '</button>' +
            '<input id="pn' + i + '" type="text" maxlength="18" value="' + esc(n) + '" aria-label="Vardas ' + (i + 1) + '">' +
            (list.length > min ? '<button class="btn ghost x" data-act="rm" data-i="' + i + '" aria-label="Pašalinti">×</button>' : '') + '</div>';
        }).join('') + '</div>' +
        (list.length < max ? '<button class="btn ghost" data-act="add">+ Pridėti ' + (M.team === 'teams' ? 'komandą' : 'žaidėją') + '</button>' : '') + '</div>';
    }
    /* Dainų paketai: „Visos dainos“ arba vienas ar keli paketai (jų dainos sudedamos kartu) */
    function snips() { return mode === 'y-short' || (room && cfg.src === 'snip'); } // „Dainos gabalėlis“ – vienas ar su telefonais: tik hitai
    function playable(ks, songsSrc, all) { // kiek dainų tinka šiam žaidimui (all – „Dainos gabalėliui“ ir ne hitai)
      var yt = songsSrc || /^y-/.test(mode) || (mode === 'timeline' && cfg.hide !== false && ytOn());
      var list = yt && HK.yt ? HK.yt.songs(ks) : HK.pool(ks);
      if (snips() && !all) list = list.filter(HK.isHit);
      if (mode === 'timeline' || (room && cfg.src === 'timeline')) list = list.filter(HK.exactYear);
      if (mode === 'clue') list = list.filter(HK.clueSong);
      return list.length;
    }
    function packsBlock(songsSrc) {
      if (!HK.settings.genres) cfg.packs = cfg.packs.filter(function (k) { return HK.packOf(k).grp !== 'zanras'; }); // žanrai išjungti nustatymuose
      var ks = cfg.packs, n = playable(ks, songsSrc);
      var hits = snips(), nAll = hits ? playable(ks, songsSrc, true) : n; // „Dainos gabalėlis“ skaičiuoja hitus
      var chip = function (k, name, on, count) {
        return '<button type="button" role="checkbox" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-act="pack" data-p="' + k + '">' +
          esc(name) + (count != null ? ' <small>' + count + '</small>' : '') + '</button>';
      };
      var chips = function (grp) { // grp: '' – pagrindiniai paketai, 'zanras' – žanrai (atskira eilutė)
        var min = grp ? 5 : 1; // žanras, kuriame šiam žaidimui mažiau nei 5 dainos, nerodomas (kad eilutė būtų trumpa)
        return HK.PACKS.filter(function (P) { return (P.grp || '') === grp; }).map(function (P) {
          var on = ks.indexOf(P.k) >= 0, c = playable([P.k], songsSrc);
          return c >= min || on ? chip(P.k, P.name, on, c) : ''; // paketas be tinkamų dainų šiam žaidimui nerodomas
        }).join('');
      };
      var genres = HK.settings.genres ? chips('zanras') : '';
      return '<div class="field"><p class="f-lab">Dainų paketai</p><div class="seg multi packs">' +
        chip('', 'Visos dainos', !ks.length, null) + chips('') + '</div>' +
        (genres ? '<p class="f-lab f-sub">Žanrai</p><div class="seg multi packs">' + genres + '</div>' : '') +
        '<p class="f-note">' + (ks.length ? ks.map(function (k) { return HK.packOf(k).note; }).join(' + ') :
          'visos dainos') +
        ' · ' + n + ' ' + (hits ? HK.plural(n, 'hitas', 'hitai', 'hitų') : HK.plural(n, 'daina', 'dainos', 'dainų')) +
        (hits && n < 10 && nAll > n ? ' (pritrūkus imamos daugiausiai žiūrėtos kitos)' : '') +
        (nAll < 5 ? ' – <b>per mažai šiam žaidimui, pridėk dar vieną paketą</b>' : '') + '</p></div>';
    }
    function readNames() {
      HK.$$('.plist input').forEach(function (el, i) {
        var n = el.value.trim() || (M.team === 'teams' ? 'Komanda ' : 'Žaidėjas ') + (i + 1);
        if (HK.norm(n) !== HK.norm(names[i]) && shown[i]) HK.setAnimal(n, shown[i]); // pervadintas žaidėjas pasilieka matomą gyvūną
        names[i] = n;
      });
    }
    function body() {
      var G = room ? HK.party.games[cfg.src] : M, ico = room ? G.ico : mode;
      var h = '<section class="setup"><div class="setup-head">' + (ICONS[ico] ? icon(ico) : '') + '<div><h1>' + G.name + '</h1><p>' + G.short + '</p></div>' +
        (HK.HOW[mode] ? '<button type="button" class="qbtn" data-act="how" aria-label="Kaip žaisti">?</button>' : '') + '</div>';
      if (M.team === 'players') h += '<div class="field"><p class="f-lab">Žaidėjai</p>' + seg('multi', [false, true], ['Vienas', 'Su draugais']) + '</div>';
      h += playersBlock();
      var songsSrc = room && cfg.src !== 'trivia' && ytOn();
      var tlPh = room && cfg.src === 'timeline'; // Laiko juosta per telefonus: vietoj klausimų ir laiko – kortelių tikslas
      if (M.opts.indexOf('rounds') >= 0 && !(mode === 'timeline' && !cfg.multi) && !tlPh)
        h += '<div class="field"><p class="f-lab">' + (room && cfg.src !== 'trivia' ? 'Dainų' : M.roundsLabel) + '</p>' + seg('rounds', M.rounds, M.rounds.map(String)) + '</div>';
      if (M.opts.indexOf('time') >= 0 && !tlPh && !(room && snips())) // Dainos gabalėlis – be laikrodžio
        h += '<div class="field"><p class="f-lab">' + (mode === 'party' ? 'Laikas komandai' : 'Laikas atsakyti') + '</p>' +
          seg('time', M.times, M.times.map(function (t) { return t ? t + ' s' : 'Be laiko'; })) + '</div>';
      if (M.opts.indexOf('hide') >= 0 && ytOn())
        h += '<div class="field"><p class="f-lab">Kortelė</p>' + seg('hide', [true, false], ['Užversta', 'Atversta']) + '</div>';
      if (M.opts.indexOf('target') >= 0 && (mode === 'timeline' ? cfg.multi : room ? tlPh : true)) {
        var tg = M.targets;
        h += '<div class="field"><p class="f-lab">' + (mode === 'party' ? 'Žaidžiama iki' : 'Laimi surinkęs') + '</p>' +
          seg('target', tg, tg.map(function (t) { return t + (mode === 'party' ? ' tšk.' : ' kort.'); })) + '</div>';
      }
      if (M.opts.indexOf('packs') >= 0) h += packsBlock(songsSrc);
      if (extra && extra.note) h += '<p class="f-note">' + extra.note + '</p>';
      if (live()) h += '<p class="f-note">' + (mode === 'party' ? 'Taškai lieka.' : '„Atgal“ grąžina į žaidimą, o pradėjus taškai skaičiuojami iš naujo.') + '</p>';
      h += '<div class="row end"><button class="btn ghost" data-act="back">Atgal</button><button class="btn pri big" data-act="go" id="go">' +
        (room ? 'Gerai' : live() && mode === 'party' ? 'Tęsti' : 'Pradėti') + '</button></div></section>';
      return h;
    }
    var scr = {
      title: room ? HK.party.games[cfg.src].name : M.name,
      render: body,
      mount: function (v) { // žaidėjų eilę galima keisti tempiant (ar rodyklėmis ant rankenėlės)
        HK.dragSort(HK.$('.plist', v), '.prow', '.grip', function (from, to) {
          readNames();
          var n = names.splice(from, 1)[0];
          names.splice(to, 0, n);
          HK.rerender();
        });
      },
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
        add: function () { readNames(); names.push((M.team === 'teams' ? 'Komanda ' : 'Žaidėjas ') + (names.length + 1)); HK.rerender(); var l = HK.$$('.plist input'); if (l.length) l[l.length - 1].select(); },
        rm: function (el) { readNames(); names.splice(+el.getAttribute('data-i'), 1); HK.rerender(); },
        animal: function (el) { // kitas laisvas gyvūnas
          readNames();
          var i = +el.getAttribute('data-i'), at = 0;
          HK.ANIMALS.forEach(function (a, k) { if (a.k === shown[i]) at = k; });
          for (var j = 1; j < HK.ANIMALS.length; j++) {
            var k = HK.ANIMALS[(at + j) % HK.ANIMALS.length].k;
            if (shown.indexOf(k) < 0) { HK.setAnimal(names[i], k); break; }
          }
          HK.sfx('tap'); HK.rerender();
          var b = HK.$('.avb[data-i="' + i + '"]'); if (b && !HK.isTouch) HK.focus(b);
        },
        how: function () { readNames(); HK.howModal(room && (cfg.src === 'timeline' || cfg.src === 'snip') ? cfg.src : mode); },
        back: function () { leaveSetup(); },
        go: function () {
          readNames();
          if (M.opts.indexOf('packs') >= 0 && playable(cfg.packs, room && cfg.src !== 'trivia' && ytOn(), true) < 5) {
            HK.toast('Pasirinktuose paketuose per mažai dainų – pridėk dar vieną paketą'); return;
          }
          HK.store.set('cfg.' + mode, cfg);
          if (room) { HK.sfx('tap'); HK.go('room'); return; }
          var max = M.team === 'duel' ? 2 : M.team === 'teams' ? 4 : 6;
          if (cfg.multi) HK.store.set(M.team === 'teams' ? 'teams' : 'players', names.slice(0, max));
          var run = JSON.parse(JSON.stringify(cfg));
          run.players = cfg.multi ? names.slice(0, max) : ['Tu'];
          if (extra && extra.attach) extra.attach(run);
          HK.sfx('tap');
          var g = mode === 'party' ? live() : null; // tos pačios komandos žaidžia toliau su naujais nustatymais
          HK.start(mode, run, g && g.c.players.length === run.players.length ? g : undefined);
        }
      },
      back: function () { leaveSetup(); }
    };
    function leaveSetup() {
      if (room) { HK.go('room'); return; }
      if (live() && HK.resume()) return;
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
  HK.finish = function (res) { // res.undo – grįžti į žaidimą atšaukiant paskutinį veiksmą (pvz. netyčia baigta)
    var m = res.match, rank = m.ranking(), solo = m.solo();
    var detail = describe(res), before = HK.store.get('records', []);
    HK.session.clear();
    var best = before.filter(function (r) { return r.m === res.mode && r.solo === solo; })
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
              return '<li style="--pc:' + p.color + '"><span class="place">' + (i + 1) + '</span><span class="pn">' + HK.av(p) + esc(p.name) + '</span><b>' + p.score + '</b></li>';
            }).join('') + '</ol>';
        }
        return '<section class="results">' + head + '<div class="row"><button class="btn pri big" data-act="again" autofocus>Žaisti dar kartą</button>' +
          (canTweak() ? '<button class="btn" data-act="cfg">Nustatymai</button>' : '') + '<button class="btn" data-act="home">Kiti žaidimai</button><button class="btn ghost" data-act="rec">Rekordai</button></div></section>';
      },
      acts: {
        again: function () { HK.start(HK.lastStart.mode, HK.lastStart.cfg); },
        cfg: function () { HK.tweak(); },
        home: function () { HK.go(HK.hub(res.mode)); },
        rec: function () { HK.go('records', res.mode); }
      },
      undo: res.undo ? {n: function () { return 1; }, go: function () { HK.store.set('records', before); res.undo(); }} : null, // šio rezultato rekordas irgi atšaukiamas
      back: function () { HK.go('home'); }
    });
  };
  function describe(res) {
    var o = res.opts || {}, parts = o.game ? [o.game] : []; // game – kuris kambario žaidimas
    if (o.rounds && !(res.mode === 'timeline' && res.match.solo())) parts.push(o.rounds + ' ' + (o.songs || res.mode === 'clue' || /^[ay]-/.test(res.mode) ? HK.plural(o.rounds, 'daina', 'dainos', 'dainų') : res.mode === 'timeline' ? HK.plural(o.rounds, 'ėjimas', 'ėjimai', 'ėjimų') : 'kl.'));
    if (o.time && res.mode !== 'party') parts.push(o.time + ' s');
    if (o.packs && o.packs.length) parts.push(HK.packLabel(o.packs));
    if (res.mode === 'party') parts.push('iki ' + o.target);
    if ((res.mode === 'timeline' || res.mode === 'phones') && !res.match.solo() && o.target) parts.push('iki ' + o.target + ' kort.');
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
    /* Kiekvienas žaidimas – atsiveriantis langelis su trimis žingsniais (HK.HOW). Ilgesnio teksto čia nėra:
       smulkmenos paaiškinamos pačiame žaidime (pvz. Laiko juostos žetonai – paspaudus juos). */
    function item(k, name, sub, ico) {
      return '<details class="rule m-' + k + '"><summary>' + (ico ? icon(ico) : '') + '<span><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></summary>' +
        '<ol class="how">' + HK.HOW[k].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></details>';
    }
    function list() {
      var ks = ['daily'];
      homeModes().forEach(function (k) { if (k === 'listen') ks.push('y-quick', 'y-duel'); else ks.push(k); });
      return ks.map(function (k) {
        if (k === 'daily') return item(k, 'Dienos daina', 'Kasdien nauja', 'l-rules');
        var M = HK.modeInfo(k);
        return item(k, M.name, M.short, ICONS[k] ? k : /^y-/.test(k) ? 'listen' : null);
      }).join('');
    }
    return {
      title: 'Kaip žaisti',
      partyDep: true,
      ytDep: true,
      render: function () {
        return '<section class="rules"><h1>Kaip žaisti</h1>' + list() +
          '<h2 class="sec">Kita</h2>' + item('packs', 'Dainų paketai', 'Iš kokių dainų žaisti') + item('tv', 'Televizoriuje', 'Pultelis ir didesnis tekstas') +
          '<p class="about">' + (ytOn() ?
            'Dainos groja iš „YouTube“. Jei kuri negroja ar groja ne ta – „Dainų sąraše“ spausk „Klausyti“, tada „Kitas įrašas“.' :
            'Čia muzika negroja. Su muzika žaisk <a href="' + HK.SITE + '" target="_blank" rel="noopener">' + esc(HK.SITE.replace(/^https?:\/\/|\/$/g, '')) + '</a> arba su savo MP3.') + '</p>' +
          '<div class="row"><button class="btn pri" data-act="home" autofocus>Atgal</button></div></section>';
      },
      acts: { home: function () { HK.go('home'); } },
      back: function () { HK.go('home'); }
    };
  }

  /* ---------- Dainų sąrašas ---------- */
  function eraKey(s) { var e = HK.era(s); return e == null ? 9999 : e; } // nežinomo laikotarpio dainos – sąrašo gale
  function packNames(s) { return (s.p || []).map(function (k) { var P = HK.packOf(k); return P ? P.name : ''; }).join(' '); }
  var KEYS = {}; // kiekvienos dainos paieškos žodžiai (skaičiuojami vieną kartą)
  function songKeys(s) {
    return KEYS[s.id] = KEYS[s.id] || HK.norm([s.t, s.a, s.y || s.dec || '', s.ev ? 'eurovizija' : '', s.mama ? 'mama' : '', packNames(s), s.alb || '', HK.artNames(s)].join(' '));
  }
  function songs() {
    var q = '';
    function rows() {
      var t = HK.norm(q).split(' ').filter(Boolean);
      var list = HK.SONGS.filter(function (s) {
        return t.every(function (x) { return songKeys(s).indexOf(x) >= 0; });
      }).sort(function (a, b) { return eraKey(a) - eraKey(b) || a.t.localeCompare(b.t, 'lt'); });
      if (!list.length) return '<p class="empty">Nieko nerasta.</p>';
      return '<ul class="song-list">' + list.map(function (s) {
        var tags = [];
        if (s.ev) tags.push('Eurovizija ' + s.ev[0]);
        if (s.mama) tags.push('M.A.M.A. ' + s.mama);
        if (s.p) tags.push(packNames(s));
        if (s.alb && s.alb !== s.t) tags.push('albumas „' + s.alb + '“');
        return '<li>' + HK.yearBand(s) + '<div><b>' + esc(s.t) + '</b><span>' + esc(s.a) + '</span>' +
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
          return '<section class="music"><h1>Klausyk ir spėk</h1><p class="empty">Čia muzika negroja. Su muzika žaisk <a href="' + HK.SITE + '" target="_blank" rel="noopener">' +
            esc(HK.SITE.replace(/^https?:\/\/|\/$/g, '')) + '</a> arba su savo MP3.</p><div class="row"><button class="btn" data-act="home">Atgal</button></div></section>';
        }
        // ICONS[k] gali nebūti – tada plytelėje lieka tik pavadinimas
        return '<section class="music listen"><div class="setup-head">' + icon('listen') + '<div><h1>Klausyk ir spėk</h1><p>' + HK.MODES.listen.short + '</p></div></div>' +
          '<div class="modes">' + Object.keys(M).filter(function (k) { return !M[k].home; }).map(function (k) {
            return '<button class="mode m-' + k + '" data-act="play" data-m="' + k + '">' + (ICONS[k] ? icon(k) : '') + '<b>' + M[k].name + '</b><span>' + M[k].short + '</span></button>';
          }).join('') + '</div>' +
          '<div class="row"><button class="btn" data-act="home">Atgal</button></div></section>';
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
    set: SVG + '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.6M12 18.9v2.6M4.6 4.6l1.9 1.9M17.5 17.5l1.9 1.9M2.5 12h2.6M18.9 12h2.6M4.6 19.4l1.9-1.9M17.5 6.5l1.9-1.9"/><circle cx="12" cy="12" r="6.6"/></svg>',
    fs: SVG + '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
    fsx: SVG + '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>'
  };
  function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function paintFs() { // per visą ekraną mygtukas siūlo sumažinti
    var f = HK.$('#btn-fs'), text = fsOn() ? 'Sumažinti ekraną' : 'Visas ekranas';
    if (!f) return;
    f.innerHTML = (fsOn() ? HDR.fsx : HDR.fs) + '<span class="lg">' + text + '</span>';
    f.setAttribute('aria-label', text);
  }
  function applySettings() {
    document.documentElement.classList.toggle('big', !!HK.settings.big);
    var s = HK.$('#btn-sfx');
    if (s) { s.setAttribute('aria-pressed', HK.settings.sfx ? 'true' : 'false'); s.innerHTML = (HK.settings.sfx ? HDR.on : HDR.off) + '<span class="lg">Garsas</span>'; }
    var b = HK.$('#btn-set');
    if (b && !b.innerHTML) b.innerHTML = HDR.set + '<span class="lg">Nustatymai</span>';
    HK.music.sync();
  }
  /* Nustatymai: retai keičiami dalykai – vienoje vietoje, o ne ant kiekvieno ekrano */
  var SETS = [
    ['big', 'Didesnis tekstas', 'Kai žiūri iš toli, pvz. per televizorių'],
    ['music', 'Foninė muzika', 'Tyliai groja laukiamajame ir Viktorinoje'],
    ['genres', 'Žanrai', 'Pop, rokas, hiphopas… prie dainų paketų'],
    ['fromStart', 'Nuo pirmos natos', 'Dainos skamba nuo pat pradžių. Išjungus vietą parenka žaidimas, dažniausiai arti priedainio']
  ];
  function settingsModal() {
    function rows() {
      return SETS.map(function (x) {
        var on = !!HK.settings[x[0]];
        return '<button type="button" class="sw" role="switch" aria-checked="' + on + '" data-set="' + x[0] + '"><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span><i></i></button>';
      }).join('');
    }
    HK.modal('<h2>Nustatymai</h2><div class="sws">' + rows() + '</div><div class="row"><button class="btn pri" data-close autofocus>Gerai</button></div>', function () {
      if (HK.$('#view .setup')) HK.rerender(); // nustatymų ekrane žanrų eilutė atsiranda (ar dingsta) iš karto
    });
    var box = HK.$('#modal-root .sws');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-set]');
      if (!b) return;
      var k = b.getAttribute('data-set');
      HK.settings[k] = !HK.settings[k];
      HK.store.set('settings', HK.settings);
      b.setAttribute('aria-checked', HK.settings[k] ? 'true' : 'false');
      applySettings();
      HK.sfx('tap');
    });
  }
  HK.settingsModal = settingsModal;
  function bindHeader() {
    // antraštės aukštis → CSS kintamasis --hdr: prilipę elementai (pvz. Laiko juostos kortelė) stoja tiesiai po antrašte, be plyšio
    var hdr = HK.$('.top');
    var hdrH = function () { document.documentElement.style.setProperty('--hdr', Math.floor(hdr.getBoundingClientRect().height) + 'px'); };
    if (hdr) { hdrH(); if (window.ResizeObserver) new ResizeObserver(hdrH).observe(hdr); else window.addEventListener('resize', hdrH); }
    HK.$('#brand').addEventListener('click', function () {
      var c = HK.current();
      if (c && c.back && /game/.test(HK.view().innerHTML.slice(0, 40))) c.back(); else HK.go('home');
    });
    HK.$('#btn-undo').insertAdjacentHTML('afterbegin', HK.UNDO);
    HK.$('#btn-undo').addEventListener('click', HK.undo);
    HK.$('#btn-sfx').addEventListener('click', function () { HK.settings.sfx = !HK.settings.sfx; HK.store.set('settings', HK.settings); applySettings(); HK.sfx('tap'); });
    HK.$('#btn-set').addEventListener('click', function () { settingsModal(); });
    var fs = HK.$('#btn-fs');
    var canFs = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!canFs) fs.hidden = true;
    fs.addEventListener('click', function () {
      try {
        var d = document, el = d.documentElement;
        if (fsOn()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else {
          var r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
          if (r && r.catch) r.catch(function () { HK.toast('Visas ekranas čia neleidžiamas'); });
        }
      } catch (e) { HK.toast('Visas ekranas čia neleidžiamas'); }
    });
    document.addEventListener('fullscreenchange', paintFs);
    document.addEventListener('webkitfullscreenchange', paintFs);
    paintFs(); applySettings();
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
      HK.party.onRoom(HK.paintRoom);
      pb = HK.party.boot();
    }
    var r = data && data.route, g = HK.session.get();
    // puslapis perkrautas ar ką tik uždarytas – žaidimas tęsiasi iš karto (tik tie, kuriems nereikia iškart garso ar laikmačio; kiti – mygtuku „Tęsti“)
    var again = !!g && HK.session.soon(g) && (g.m === 'timeline' || g.m === 'clue' || (g.m === 'phones' && partyOn()));
    if (pb && pb.join != null) HK.go('join', {code: pb.join, auto: !!pb.auto}); // telefonas: nuskenuotas QR kodas arba grįžimas į kambarį
    else if (again && HK.resume()) { /* tęsiama */ }
    else if (pb && pb.host) HK.start('phones', pb.host);                     // didysis ekranas perkrautas laukiant žaidėjų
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
