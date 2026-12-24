/* Hitų kova – „Kova telefonais“: Dainos gabalėlis (kambarys – party.js, telefono pusė – phone.js).
 *
 * Kaip „Songless“, tik visi žaidžia kartu. Didysis ekranas pagroja pusę sekundės dainos, o kiekvienas savo telefone ją spėja:
 * rašo pavadinimą ar atlikėją ir pasirenka iš sąrašo. Suklydai ar spaudei „Praleisti“ – lauki to paties, tik ilgesnio gabalėlio:
 * 0,5 → 1 → 2 → 4 → 8 → 15 s. Laikrodžio nėra: ilgesnis suskamba, kai visi pasisakė arba didžiajame ekrane paspausta „Praleisti“.
 * Kad galėtų žaisti visi:
 *   – prieš pirmą dainą ekrane ir telefonuose – trys žingsniai, kaip žaisti;
 *   – niekas neiškrenta: klaida kainuoja tik vieną laiptelį, taškai neatimami;
 *   – visi girdi tą patį, o pakartoti gabalėlį gali paprašyti bet kas (vinilas telefone ar ekrane);
 *   – spėję tame pačiame gabalėlyje gauna po lygiai (6…1), greitis duoda tik vieną tašką pirmam – lėčiau rašantis nenukenčia;
 *   – visada matyti, ko laukiama: ekrane – kas dar galvoja, telefone – „Laukiam: …“ arba „Visi laukia tavęs“;
 *   – paskutiniame gabalėlyje rašyti nebereikia: telefonuose – keturi variantai (kaip Dainų spėjime).
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, P = HK.party, T = HK.qTools;
  var AUTO = 12, GAP = 650; // po kiek sekundžių pati prasideda kita daina; kiek ms tarp „visi pasisakė“, naujo laiptelio ir jo garso
  var SKIP = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M4.5 5.3v13.4c0 .9 1 1.4 1.7.9l9-6.7c.6-.4.6-1.4 0-1.8l-9-6.7c-.7-.5-1.7 0-1.7.9z"/><rect x="17" y="4" width="3.2" height="16" rx="1.4"/></svg>';
  var PHONE = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.6"/><path d="M9.2 7.5h5.6M9.2 11h3.4M11 18.6h2"/></svg>';
  var X = P.SNIP = { // tą patį naudoja ir telefonas
    skip: SKIP,
    steps: [0.5, 1, 2, 4, 8, 15],
    lab: function (i) { return String(X.steps[i]).replace('.', ',') + '\u00a0s'; }, // „0,5 s“ per eilutę nelūžta
    pts: function (i) { return X.steps.length - i; }, // 6, 5, 4, 3, 2, 1
    how: [['Klausyk', 'Skamba tik pusė sekundės dainos'], ['Rašyk telefone', 'Dainos pavadinimą arba atlikėją'], ['Nežinai? Praleisk', 'Skambės ilgiau, bet taškų – mažiau']],
    howHtml: function () {
      var pic = [HK.vinyl(true), PHONE, SKIP];
      return '<ol class="sn-how">' + X.how.map(function (h, i) { return '<li style="--i:' + i + '"><i>' + pic[i] + '</i><b>' + h[0] + '</b><span>' + h[1] + '</span></li>'; }).join('') + '</ol>';
    }
  };
  var LAST = X.steps.length - 1, taught = false; // taught – kaip žaisti, šiame puslapyje jau parodyta

  /* Ką žaidėjas spėjo (o) ir kas skamba (s): ok, near – to paties atlikėjo kita daina, twin – kita daina tuo pačiu pavadinimu, bad */
  function sameArtist(a, b) { // bent vienas bendras: „Jazzu“ ir „Jazzu ir Leon Somov“ (bet ne „SEL“ kito vardo viduryje)
    var x = ' ' + HK.norm(a) + ' ', y = ' ' + HK.norm(b) + ' ', l = T.split(b).map(HK.norm);
    return x.indexOf(y) >= 0 || y.indexOf(x) >= 0 || T.split(a).some(function (n) { return !!n && l.indexOf(HK.norm(n)) >= 0; });
  }
  function verdict(o, s) {
    var t = HK.norm(o.t) === HK.norm(s.t), a = sameArtist(o.a, s.a);
    return o.id === s.id || (t && a) ? 'ok' : a ? 'near' : t ? 'twin' : 'bad';
  }

  function make(R) {
    var G = {src: 'snip'}, c0 = R.cfg(), rounds = c0.rounds || 10, packs = c0.packs || [];
    var deck = [], spare = [], qi = -1, s = null, qid = Date.now(), at = 0; // at – nuo kur groja gabalėlis (visada ta pati vieta)
    /* phase: how – kaip žaisti (prieš pirmą dainą), get – „Klausyk!“ ir pirmas gabalėlis, on – spėjama, res – atsakymas; k – kelintas gabalėlis.
       got – kas atspėjo (id → gabalėlis), first – pirmas atspėjęs, marks – kas pasisakė šiame gabalėlyje (skip, near, twin, bad),
       picks – paskutinio gabalėlio variantai; quiet – kas nuo šios dainos pradžios dar nieko nepaspaudė, idle – kas taip ištylėjo visą dainą */
    var phase = 'get', k = 0, got = {}, first = null, marks = {}, picks = {}, quiet = {}, idle = {}, opts = null, res = null;
    var later = null, heard = false; // heard – dabartinis gabalėlis jau suskambo (iki tol praleisti dar nėra ko)
    var playing = false, seq = 0, fresh = true, cold = false, look = {}; // seq – kelintas grojimas: pasenusio grojimo žinios nebegalioja

    function yt() { return !!HK.yt && HK.yt.possible(); }
    function last() { return qi + 1 >= deck.length; }
    function clear() { clearTimeout(later); later = null; }
    function hush() { seq++; playing = false; if (HK.yt) HK.yt.stop(); }
    function here() { return R.list().filter(function (p) { return p.online; }); }

    /* ----- dainos eiga ----- */
    function ask() {
      clear(); R.stopAuto(); seq++; playing = false;
      if (HK.yt) HK.yt.close();
      qi++;
      if (qi < deck.length && !yt()) { HK.toast('„YouTube“ neveikia – žaidimas baigtas'); deck.length = qi; }
      if (qi >= deck.length) { R.finish(); return; }
      s = deck[qi]; at = HK.yt.clipStart(s, 'hook'); HK.sawSong(s);
      qid++; phase = 'get'; k = 0; heard = false; got = {}; first = null; marks = {}; picks = {}; quiet = {}; opts = null; res = null; look = {};
      here().forEach(function (p) { quiet[p.id] = 1; });
      fresh = true; R.show(); fresh = false;
      HK.sfx('intro');
      later = setTimeout(sound, 900); // pirma nutyla pradžios garsas, tada – pusė sekundės dainos
    }
    function sound() { // pagroja dabartinį gabalėlį
      var my = ++seq;
      later = null;
      HK.yt.clip(s, {start: at, dur: X.steps[k],
        onplay: function () {
          if (my !== seq) return;
          heard = true;
          spin(true);
          soon();
        },
        onend: function () {
          if (my !== seq) return;
          spin(false);
          if (phase === 'get') begin();
        },
        onerr: function (m) { if (my === seq) broken(m); }});
    }
    function spin(on) { // vinilas sukasi tik kai daina tikrai skamba – ir ekrane, ir telefonuose
      var r = R.root();
      playing = on;
      if (r) { HK.spinSet(r, on); HK.$$('.qz-card .vin', r).forEach(function (v) { v.classList.toggle('on', on); }); }
      R.send();
    }
    function begin() {
      phase = 'on';
      fresh = true; R.show(); fresh = false;
      soon();
    }
    function acted(id) { return k === LAST ? picks[id] != null : !!marks[id]; }
    function soon() { // visi, kurių laukiam, jau pasisakė. Kas ištylėjo visą dainą, tikriausiai padėjo telefoną – jo laukiam tik prie paskutinio gabalėlio
      var on = here(), l = on.filter(function (p) { return got[p.id] == null; });
      var wait = l.filter(function (p) { return k === LAST || !idle[p.id]; });
      if (phase !== 'on' || !heard || later || !on.length) return;
      if (!l.length || (wait.length && wait.every(function (p) { return acted(p.id); }))) later = setTimeout(onward, GAP);
    }
    function onward() { // ilgesnis gabalėlis, o jei spėti nebėra kam ar nebėra kur ilginti – atsakymas
      var on = here();
      clear(); hush();
      if (k === LAST || (on.length && on.every(function (p) { return got[p.id] != null; }))) { reveal(); return; }
      k++; marks = {}; heard = false;
      if (k === LAST) opts = T.make('', s.t, T.songs(s, 3, null, HK.isHit).map(function (o) { return o.t; }), null, '', null);
      HK.sfx('pop');
      fresh = 'up'; R.show(); fresh = false;
      later = setTimeout(sound, GAP);
    }
    function reveal() {
      phase = 'res';
      if (k === LAST) here().forEach(function (p) { if (quiet[p.id]) idle[p.id] = 1; });
      res = P.tally(R.players(true));
      R.list().forEach(function (p) {
        var sc = R.score[p.id], g = 0;
        if (opts && picks[p.id] === opts.a && got[p.id] == null) got[p.id] = LAST;
        if (got[p.id] != null) g = X.pts(got[p.id]) + (first === p.id ? 1 : 0);
        if (g) sc.right++; else sc.wrong++;
        sc.score += g; res.gains[p.id] = g;
      });
      if (first != null) res.hot[first] = '⚡'; // už ką pirmam – taškas daugiau
      HK.sfx('reveal');
      if (yt()) HK.yt.clip(s, {start: at, dur: HK.TL.clip}); // atspėta ar ne – daina skamba toliau
      R.auto(AUTO);
      fresh = true; R.show(); fresh = false;
    }
    function broken(msg) { // įrašas negroja: kol niekas neatspėjo – imam atsarginę dainą, kitaip – iš karto atsakymas
      var o = Object.keys(got).length ? null : spare.shift();
      HK.toast(msg + (o ? ' Imama kita daina.' : ''));
      if (Object.keys(got).length) { clear(); hush(); reveal(); return; }
      if (o) deck[qi] = o; else deck.splice(qi, 1);
      qi--;
      ask();
    }
    function replay() { if (phase === 'on' && heard && !later && !HK.yt.busy()) sound(); }

    G.msg = function (from, d, held) { // tik šios dainos paspaudimai, tik šio kambario žaidėjų
      var o = d.t === 'sg' && typeof d.s === 'string' ? HK.byId[d.s] : null, v;
      if (phase !== 'on' || d.id !== qid || !R.score[from]) return;
      delete quiet[from]; delete idle[from]; // ką nors paspaudė – vadinasi, žaidžia
      if (d.t === 'sr') { if (!held) replay(); return; }
      if (got[from] != null || (acted(from) && marks[from] !== 'skip')) return; // vienam gabalėliui – vienas spėjimas (po „Praleisti“ dar galima)
      if (d.t === 'sx') { // „Praleisti“
        if (k === LAST || d.k !== k || !heard || marks[from]) return;
        marks[from] = 'skip';
      } else if (d.t === 'a') { // paskutinio gabalėlio variantas
        if (k !== LAST || !(d.i >= 0 && d.i < opts.o.length) || d.i !== Math.floor(d.i)) return;
        picks[from] = d.i;
      } else if (o && o.id) {
        v = verdict(o, s);
        if (v === 'ok') { got[from] = k; delete marks[from]; if (first == null && R.list().length > 1) first = from; }
        else if (d.k !== k || k === LAST) return; // spėta dar per ankstesnį gabalėlį – šio neatima
        else marks[from] = v;
      } else return;
      HK.session.touch();
      if (held) return;
      HK.sfx(v === 'ok' ? 'ok' : 'pop');
      R.send(); R.part('#ph-who', who()); if (v === 'ok') climb();
      soon();
    };

    /* ----- ką mato telefonai ----- */
    G.state = function () {
      var o = {t: phase, id: qid, n: qi + 1, of: deck.length, src: 'snip', k: 'song', players: R.players(phase === 'res')};
      if (phase === 'how') { o.t = 'get'; o.how = 1; o.n = 1; }
      if (phase === 'get' || phase === 'how') return o;
      o.got = got; o.first = first;
      if (phase === 'res') { o.text = s.t; o.by = s.a; o.gains = res.gains; o.fin = last(); return o; }
      o.free = 1; o.dur = 99; o.left = heard || k === LAST ? 99 : null; // free – be laikrodžio; left – null, kol gabalėlis dar nesuskambo (pats skaičius – tik telefonui, kuriame liko ankstesnis puslapis: jis dar rodo laiką)
      if (k === LAST) { o.t = 'q'; o.q = 'Paskutinė proga!'; o.x = ''; o.o = opts.o; o.done = Object.keys(picks); o.a = null; return o; } // toks pat klausimas kaip Dainų spėjime
      o.t = 'snip'; o.s = k; o.on = playing; o.marks = marks;
      return o;
    };

    /* ----- didžiojo ekrano vaizdas ----- */
    function stairs() { // laiptai: kuo trumpesnis gabalėlis, tuo aukščiau; atspėjęs užšoka ant savo laiptelio
      var l = R.players();
      return '<ol class="sn-st" id="sn-st" aria-label="Gabalėliai ir taškai">' + X.steps.map(function (d, i) {
        var by = l.filter(function (p) { return got[p.id] === i; });
        return '<li class="' + (phase === 'res' ? (by.length ? 'hit' : '') : i < k ? 'was' : i === k ? 'now' : '') + '" style="--h:' + X.pts(i) + ';--i:' + i + '"><span class="sn-av' + (by.length > 2 ? ' many' : '') + '">' + by.map(function (p) {
          var isNew = look['st' + p.id] !== i; look['st' + p.id] = i;
          return '<span' + (isNew || fresh === true ? ' class="new"' : '') + ' style="--pc:' + p.color + '">' + HK.av(p) + '</span>';
        }).join('') + '</span><span class="sn-bar"><b>+' + X.pts(i) + '</b></span><small>' + X.lab(i) + '</small></li>';
      }).join('') + '</ol>';
    }
    function climb() { // atspėjęs užšoka ant laiptelio; patys laiptai antrą kartą nebeįvažiuoja
      var q = R.root() && HK.$('.qz', R.root());
      if (q) { q.classList.add('still'); q.classList.remove('up'); }
      R.part('#sn-st', stairs());
    }
    var SAYS = {did: 'atspėjo!', no: 'ne ta daina', zz: 'praleido', set: 'pasirinko', th: 'galvoja…'};
    function who() { // kas jau pasisakė, o ko dar laukiama
      return '<div class="ph-who sn-who" id="ph-who">' + R.players().map(function (p) {
        var c = got[p.id] != null ? 'did' : k === LAST ? (picks[p.id] != null ? 'set' : 'th') : marks[p.id] === 'skip' ? 'zz' : marks[p.id] ? 'no' : 'th';
        var now = c !== 'th' && look[p.id] !== k + c; look[p.id] = k + c;
        return '<span class="qz-p ' + c + (now ? ' now' : '') + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<span><b>' + esc(p.name) + '</b><small>' + (p.online || c !== 'th' ? SAYS[c] : 'trumpam išėjo') + '</small></span></span>';
      }).join('') + '</div>';
    }
    function onHtml() {
      return '<h2 class="ph-q sn-q">' + (k < LAST ? 'Kokia tai daina?' : 'Paskutinė proga!') + ' <small>' + PHONE + (k < LAST ? 'Rašykite telefonuose' : 'Rinkitės telefonuose') + '</small></h2>' +
        '<div class="sn-mid"><div class="sn-disc">' + HK.spinBtn(playing, 'replay', 'Pakartoti gabalėlį') + '</div>' + stairs() + '</div>' +
        (k < LAST ? '' : '<div class="ph-opts n4">' + opts.o.map(function (o, i) {
          return '<div class="ph-o oc' + i + (o.length > 28 ? ' long' : '') + '" style="--i:' + i + '"><span class="ph-l">' + 'ABCD'.charAt(i) + '</span><span class="ph-t">' + esc(o) + '</span></div>';
        }).join('') + '</div>') + '<div class="sn-foot">' + who() +
        '<button type="button" class="btn pri big sn-skip" data-act="longer">' + (k < LAST ? SKIP + '<span>Praleisti<small>skambės ' + X.lab(k + 1) + '</small></span>' : 'Rodyti atsakymą') + '</button></div>';
    }
    function howHtml() {
      return '<h1>Dainos gabalėlis</h1>' + X.howHtml() + '<button type="button" class="btn pri big" data-act="begin" autofocus>Pradėti</button>';
    }
    function headline() { // kas atpažino iš trumpiausio gabalėlio
      var best = LAST + 1, l = [];
      R.players().forEach(function (p) { var g = got[p.id]; if (g == null || g > best) return; if (g < best) { best = g; l = []; } l.push(p.name); });
      if (!l.length) return 'Šįkart niekas neatspėjo';
      return esc(l.length > 1 && l.length === R.list().length ? 'Visi' : l.length > 3 ? l.length + ' žaidėjai' : l.length > 1 ? l.slice(0, -1).join(', ') + ' ir ' + l[l.length - 1] : l[0]) + (best === LAST ? ' atspėjo paskutinę akimirką!' : ' atpažino iš ' + X.lab(best) + '!');
    }
    G.html = function () {
      return '<div class="qz qz-' + (phase === 'on' ? 'snip' : phase) + (fresh === true ? '' : ' still') + (fresh === 'up' ? ' up' : '') + (k === LAST ? ' end' : '') + '">' + (phase === 'how' ? howHtml() : P.bar('Daina', qi, deck.length, R.pauseBtn()) +
        (phase === 'get' ? P.intro(HK.vinyl(playing, 'qz-vin'), 'Klausyk!', '<button class="btn ghost sm qz-skip" data-act="skip">Praleisti dainą</button>') : phase === 'on' ? onHtml() : // „Praleisti dainą“ atsiranda tik jei ji ilgai nesikrauna
          '<h2 class="ph-q">' + headline() + '</h2><div class="qz-two"><div>' + P.songCard(s) + stairs() + '</div><div>' + P.board(R.players(true), res) + '<div class="row end">' + R.nextBtn() + '</div></div></div>')) + '</div>';
    };
    G.drawn = function (root) {
      if (fresh && phase === 'res') P.countUp(root);
      if (phase === 'on' && !HK.isTouch) HK.focus(HK.$('.sn-disc .spin-b', root), {preventScroll: true}); // pultelio „OK“ ir tarpas – pakartoti
    };

    /* ----- ryšys su kambariu ----- */
    G.ready = function () { return HK.yt.songs(packs).length >= 5; };
    G.start = function () { // tik hitai: iš pusės sekundės atpažįstama tik labai žinoma daina
      var pool = HK.freshSongs(HK.yt.hits(HK.yt.songs(packs), rounds + 5));
      deck = pool.slice(0, rounds);
      spare = pool.slice(deck.length, deck.length + 10); // atsarginės, jei kurios nors įrašas negroja
      if (taught) { ask(); return; }
      taught = true; phase = 'how';
      fresh = true; R.show(); fresh = false;
    };
    G.stop = function () { clear(); seq++; playing = false; if (HK.yt) HK.yt.close(); };
    G.roster = function () { // kas nors prisijungė, išėjo ar pasikeitė gyvūną
      if (phase !== 'on') { R.show(); return; }
      R.send(); R.part('#ph-who', who()); climb(); soon();
    };
    G.hold = function (on) { // po pauzės tas pats gabalėlis pagrojamas iš naujo; kas jau spėjo – tas spėjo
      if (on) {
        clear();
        if (phase === 'res') HK.yt.hold(true); else { hush(); heard = false; }
        return false;
      }
      if (phase === 'res' && !cold) { HK.yt.hold(false); return false; }
      if (phase === 'get' || phase === 'res') { if (phase === 'get') qi--; cold = false; ask(); return true; }
      cold = false;
      R.show();
      if (phase === 'on') later = setTimeout(sound, GAP);
      return true;
    };
    G.next = function () { if (phase === 'res') ask(); };
    G.last = last;
    G.end = function () { return {unit: 'tšk.', rec: {rounds: deck.length, songs: true, packs: packs}}; };
    G.pack = function () {
      return {deck: HK.ids(deck), spare: HK.ids(spare), qi: qi, id: qid, phase: phase, k: k, got: got, first: first, marks: marks, picks: picks, opts: opts && {o: opts.o, a: opts.a}, packs: packs};
    };
    G.load = function (o) {
      deck = HK.songsOf(o.deck); spare = HK.songsOf(o.spare); qi = o.qi; qid = o.id; phase = o.phase; k = o.k; got = o.got; first = o.first;
      marks = o.marks; picks = o.picks; opts = o.opts; packs = o.packs; s = deck[qi] || null; at = s ? HK.yt.clipStart(s, 'hook') : 0; cold = true;
    };
    G.acts = {
      begin: function () { if (phase === 'how') ask(); },
      replay: replay,
      longer: function () { // „Praleisti“ didžiajame ekrane: nelaukiama, kol pasisakys visi (netyčia paspaudus dukart praleidžiama vieną kartą)
        if (phase === 'on' && !later) onward();
      },
      skip: function () { if (phase === 'get') broken('Daina praleista.'); }
    };
    return G;
  }

  P.games.snip = {
    name: 'Dainos gabalėlis', short: 'Atpažink iš pusės sekundės', ico: 'y-short', make: make,
    sum: function (c) { var n = c.rounds || 10; return n + ' ' + HK.plural(n, 'daina', 'dainos', 'dainų') + ' · ' + HK.packLabel(c.packs); }
  };
})(window.HK);
