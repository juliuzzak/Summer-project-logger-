/* Hitų kova – „Kova telefonais“: Dainos gabalėlis (kambarys – party.js, telefono pusė – phone.js).
 *
 * Kaip „Songless“, tik visi žaidžia kartu. Didysis ekranas pagroja pusę sekundės dainos, o kiekvienas savo telefone ją spėja:
 * rašo pavadinimą ar atlikėją ir pasirenka iš sąrašo. Suklydai ar spaudei „Nežinau“ – lauki to paties, tik ilgesnio gabalėlio:
 * 0,5 → 1 → 2 → 4 → 8 → 15 s. Jis suskamba, kai visi pasisakė arba baigėsi laikas.
 * Kad galėtų žaisti visi:
 *   – niekas neiškrenta: klaida kainuoja tik vieną laiptelį, taškai neatimami;
 *   – visi girdi tą patį, o pakartoti gabalėlį gali paprašyti bet kas (vinilas telefone ar ekrane);
 *   – spėję tame pačiame gabalėlyje gauna po lygiai (6…1), greitis duoda tik vieną tašką pirmam – lėčiau rašantis nenukenčia;
 *   – paskutiniame gabalėlyje rašyti nebereikia: telefonuose – keturi variantai (kaip Dainų spėjime);
 *   – nieko nespaudžiančio žaidėjo ilgai nelaukiam.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, P = HK.party, T = HK.qTools;
  var AUTO = 12, GAP = 650; // po kiek sekundžių pati prasideda kita daina; kiek ms tarp „visi pasisakė“, naujo laiptelio ir jo garso
  var X = P.SNIP = { // tą patį naudoja ir telefonas
    steps: [0.5, 1, 2, 4, 8, 15],
    lab: function (i) { return String(X.steps[i]).replace('.', ',') + '\u00a0s'; }, // „0,5 s“ per eilutę nelūžta
    pts: function (i) { return X.steps.length - i; } // 6, 5, 4, 3, 2, 1
  };
  var LAST = X.steps.length - 1;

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
    var G = {src: 'snip'}, c0 = R.cfg(), rounds = c0.rounds || 10, think = c0.think || 20, packs = c0.packs || [];
    var deck = [], spare = [], qi = -1, s = null, qid = Date.now(), at = 0; // at – nuo kur groja gabalėlis (visada ta pati vieta)
    /* phase: get – „Klausyk!“ ir pirmas gabalėlis, on – spėjama, res – atsakymas; k – kelintas gabalėlis.
       got – kas atspėjo (id → gabalėlis), first – pirmas atspėjęs, marks – kas pasisakė šiame gabalėlyje (skip, near, twin, bad),
       picks – paskutinio gabalėlio variantai, idle – kelintą gabalėlį iš eilės žaidėjas nieko nespaudžia */
    var phase = 'get', k = 0, got = {}, first = null, marks = {}, picks = {}, idle = {}, opts = null, res = null;
    var t0 = 0, total = 0, tick = null, later = null, lastSec = 0; // t0 – kada pradėtas skaičiuoti laikas (0 – dar laukiama garso)
    var playing = false, seq = 0, fresh = true, cold = false, look = {}; // seq – kelintas grojimas: pasenusio grojimo žinios nebegalioja

    function yt() { return !!HK.yt && HK.yt.possible(); }
    function last() { return qi + 1 >= deck.length; }
    function clear() { clearInterval(tick); clearTimeout(later); tick = later = null; }
    function hush() { seq++; playing = false; if (HK.yt) HK.yt.stop(); }

    /* ----- dainos eiga ----- */
    function ask() {
      clear(); R.stopAuto(); seq++; playing = false;
      if (HK.yt) HK.yt.close();
      qi++;
      if (qi < deck.length && !yt()) { HK.toast('„YouTube“ neveikia – žaidimas baigtas'); deck.length = qi; }
      if (qi >= deck.length) { R.finish(); return; }
      s = deck[qi]; at = HK.yt.clipStart(s, 'hook'); HK.sawSong(s);
      qid++; phase = 'get'; k = 0; t0 = 0; got = {}; first = null; marks = {}; picks = {}; opts = null; res = null; look = {};
      fresh = true; R.show(); fresh = false;
      HK.sfx('intro');
      later = setTimeout(sound, 900); // pirma nutyla pradžios garsas, tada – pusė sekundės dainos
    }
    /* Pagroja dabartinį gabalėlį. Laikas pradedamas skaičiuoti tik jam suskambus, o pirmam – nuskambėjus */
    function sound() {
      var my = ++seq;
      later = null;
      HK.yt.clip(s, {start: at, dur: X.steps[k],
        onplay: function () {
          if (my !== seq) return;
          if (phase === 'on' && !t0) { count(k === LAST ? think : X.steps[k] + think); R.part('#sn-ring', ring()); }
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
      phase = 'on'; count(think);
      fresh = true; R.show(); fresh = false;
      soon();
    }
    function count(sec) { clearInterval(tick); total = sec; t0 = Date.now(); lastSec = 0; tick = setInterval(onTick, 100); }
    function secs() { return t0 ? Math.max(0, total - (Date.now() - t0) / 1000) : think; }
    function shown() { return Math.ceil(Math.min(think, secs())); } // kol gabalėlis skamba, laikas dar neina
    function onTick() {
      var n = shown(), r = R.root(), el = r && HK.$('#ph-sec', r);
      if (n !== lastSec) {
        lastSec = n;
        if (el) { el.textContent = String(n); el.parentNode.classList.toggle('low', n <= 5); }
        if (n <= 5 && n > 0 && !playing) HK.sfx('tick');
      }
      if (secs() > 0 || !R.list().some(function (p) { return p.online; })) return; // jei ryšį prarado visi – palaukiam, kol kas nors grįš
      R.list().forEach(function (p) { if (got[p.id] == null && !acted(p.id)) idle[p.id] = (idle[p.id] || 0) + 1; });
      onward();
    }
    function acted(id) { return k === LAST ? picks[id] != null : !!marks[id]; }
    function soon() { // visi, kurių laukiam, jau pasisakė – laiko pabaigos nelaukiam
      var on = R.list().filter(function (p) { return p.online; }), l = on.filter(function (p) { return got[p.id] == null; });
      var act = l.filter(function (p) { return !(idle[p.id] > 1); }); // du gabalėlius iš eilės nieko nepaspaudęs – tikriausiai ne prie telefono
      if (phase !== 'on' || !t0 || later || !on.length) return;
      if (!l.length || (act.length && act.every(function (p) { return acted(p.id); }))) later = setTimeout(onward, GAP);
    }
    function onward() { // ilgesnis gabalėlis, o jei spėti nebėra kam ar nebėra kur ilginti – atsakymas
      var on = R.list().filter(function (p) { return p.online; });
      clear(); hush();
      if (k === LAST || (on.length && on.every(function (p) { return got[p.id] != null; }))) { reveal(); return; }
      k++; marks = {}; t0 = 0;
      if (k === LAST) opts = T.make('', s.t, T.songs(s, 3, null, HK.isHit).map(function (o) { return o.t; }), null, '', null);
      HK.sfx('pop');
      fresh = 'up'; R.show(); fresh = false;
      later = setTimeout(sound, GAP);
    }
    function reveal() {
      phase = 'res'; t0 = 0;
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
    function replay() { if (phase === 'on' && t0 && !later && !HK.yt.busy()) sound(); }

    G.msg = function (from, d, held) { // tik šios dainos paspaudimai, tik šio kambario žaidėjų
      var o = d.t === 'sg' && typeof d.s === 'string' ? HK.byId[d.s] : null, v;
      if (phase !== 'on' || d.id !== qid || !R.score[from]) return;
      if (d.t === 'sr') { if (!held) replay(); return; }
      if (got[from] != null || (acted(from) && marks[from] !== 'skip')) return; // vienam gabalėliui – vienas spėjimas (po „Nežinau“ dar galima)
      if (d.t === 'sx') { // „Nežinau“
        if (k === LAST || d.k !== k || !t0 || marks[from]) return;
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
      idle[from] = 0;
      HK.session.touch();
      if (held) return;
      HK.sfx(v === 'ok' ? 'ok' : 'pop');
      R.send(); R.part('#ph-who', who()); if (v === 'ok') climb();
      soon();
    };

    /* ----- ką mato telefonai ----- */
    G.state = function () {
      var o = {t: phase, id: qid, n: qi + 1, of: deck.length, src: 'snip', k: 'song', players: R.players(phase === 'res')};
      if (phase === 'get') return o;
      o.got = got; o.first = first;
      if (phase === 'res') { o.text = s.t; o.by = s.a; o.gains = res.gains; o.fin = last(); return o; }
      o.dur = think; o.left = t0 ? Math.round(secs() * 10) / 10 : null; // null – gabalėlis dar nesuskambo
      if (k === LAST) { // toks pat klausimas kaip Dainų spėjime
        o.t = 'q'; o.q = 'Paskutinė proga!'; o.x = ''; o.o = opts.o; o.done = Object.keys(picks); o.a = null;
        if (!t0) o.left = think;
        return o;
      }
      o.t = 'snip'; o.s = k; o.on = playing; o.marks = marks;
      return o;
    };

    /* ----- didžiojo ekrano vaizdas ----- */
    function ring() { // likęs laikas – žiedas aplink vinilą
      var n = shown();
      return '<div class="qz-ring sn-ring' + (n <= 5 ? ' low' : '') + '" id="sn-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="fg" cx="50" cy="50" r="44" style="animation-duration:' + think + 's;animation-delay:' +
        (secs() - think).toFixed(2) + 's' + (t0 ? '' : ';animation-play-state:paused') + '"/></svg><b id="ph-sec">' + n + '</b></div>';
    }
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
    function who() {
      var l = R.players(), n = l.filter(function (p) { return got[p.id] != null; }).length;
      return '<div class="ph-who" id="ph-who">' + l.map(function (p) {
        var c = got[p.id] != null ? ' did' : k === LAST ? (picks[p.id] != null ? ' set' : '') : marks[p.id] === 'skip' ? ' zz' : marks[p.id] ? ' no' : '';
        var now = c && look[p.id] !== k + c; look[p.id] = k + c;
        return '<span class="qz-p' + c + (now ? ' now' : '') + (p.online ? '' : ' off') + '" style="--pc:' + p.color + '">' + HK.av(p) + '<b>' + esc(p.name) + '</b></span>';
      }).join('') + '<span class="ph-cnt">Atspėjo ' + n + ' iš ' + l.length + '</span></div>';
    }
    function onHtml() {
      return '<div class="sn-mid"><div class="sn-disc">' + ring() + HK.spinBtn(playing, 'replay', 'Pakartoti gabalėlį') + '</div>' + stairs() + '</div>' +
        (k < LAST ? '' : '<div class="ph-opts n4">' + opts.o.map(function (o, i) {
          return '<div class="ph-o oc' + i + (o.length > 28 ? ' long' : '') + '" style="--i:' + i + '"><span class="ph-l">' + 'ABCD'.charAt(i) + '</span><span class="ph-t">' + esc(o) + '</span></div>';
        }).join('') + '</div>') + who();
    }
    function headline() { // kas atpažino iš trumpiausio gabalėlio
      var best = LAST + 1, l = [];
      R.players().forEach(function (p) { var g = got[p.id]; if (g == null || g > best) return; if (g < best) { best = g; l = []; } l.push(p.name); });
      if (!l.length) return 'Šįkart niekas neatspėjo';
      return esc(l.length > 1 && l.length === R.list().length ? 'Visi' : l.length > 3 ? l.length + ' žaidėjai' : l.length > 1 ? l.slice(0, -1).join(', ') + ' ir ' + l[l.length - 1] : l[0]) + (best === LAST ? ' atspėjo paskutinę akimirką!' : ' atpažino iš ' + X.lab(best) + '!');
    }
    G.html = function () {
      var more = phase !== 'on' ? '' : '<button type="button" class="btn ghost sm sn-more" data-act="longer">' + (k === LAST ? 'Rodyti atsakymą' : 'Groti ilgiau') + '</button>';
      return '<div class="qz qz-' + (phase === 'on' ? 'snip' : phase) + (fresh === true ? '' : ' still') + (fresh === 'up' ? ' up' : '') + (k === LAST ? ' end' : '') + '">' + P.bar('Daina', qi, deck.length, more + R.pauseBtn()) +
        (phase === 'get' ? P.intro(HK.vinyl(playing, 'qz-vin'), 'Klausyk!', '<button class="btn ghost sm qz-skip" data-act="skip">Praleisti dainą</button>') : phase === 'on' ? onHtml() : // „Praleisti“ atsiranda tik jei daina ilgai nesikrauna
          '<h2 class="ph-q">' + headline() + '</h2><div class="qz-two"><div>' + P.songCard(s) + stairs() + '</div><div>' + P.board(R.players(true), res) + '<div class="row end">' + R.nextBtn() + '</div></div></div>') + '</div>';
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
      ask();
    };
    G.stop = function () { clear(); seq++; playing = false; if (HK.yt) HK.yt.close(); };
    G.roster = function () { // kas nors prisijungė, išėjo ar pasikeitė gyvūną
      if (phase !== 'on') { R.show(); return; }
      R.send(); R.part('#ph-who', who()); climb(); soon();
    };
    G.hold = function (on) { // po pauzės tas pats gabalėlis pagrojamas iš naujo ir vėl duodama visas laikas; kas jau spėjo – tas spėjo
      if (on) {
        clear();
        if (phase === 'res') HK.yt.hold(true); else { hush(); t0 = 0; }
        return false;
      }
      if (phase === 'res' && !cold) { HK.yt.hold(false); return false; }
      if (phase !== 'on') { if (phase === 'get') qi--; cold = false; ask(); return true; }
      cold = false;
      R.show();
      later = setTimeout(sound, GAP);
      return true;
    };
    G.next = function () { if (phase === 'res') ask(); };
    G.last = last;
    G.end = function () { return {unit: 'tšk.', rec: {rounds: deck.length, songs: true, packs: packs}}; };
    G.pack = function () {
      return {deck: HK.ids(deck), spare: HK.ids(spare), qi: qi, id: qid, phase: phase, k: k, got: got, first: first, marks: marks, picks: picks, opts: opts && {o: opts.o, a: opts.a}, think: think, packs: packs};
    };
    G.load = function (o) {
      deck = HK.songsOf(o.deck); spare = HK.songsOf(o.spare); qi = o.qi; qid = o.id; phase = o.phase; k = o.k; got = o.got; first = o.first;
      marks = o.marks; picks = o.picks; opts = o.opts; think = o.think; packs = o.packs; s = deck[qi]; at = HK.yt.clipStart(s, 'hook'); cold = true;
    };
    G.acts = {
      replay: replay,
      longer: function () { if (phase === 'on') onward(); }, // vedėjas nelaukia, kol visi pasisakys
      skip: function () { if (phase === 'get') broken('Daina praleista.'); }
    };
    return G;
  }

  P.games.snip = {
    name: 'Dainos gabalėlis', short: 'Atpažink iš pusės sekundės', ico: 'y-short', make: make,
    sum: function (c) { var n = c.rounds || 10; return n + ' ' + HK.plural(n, 'daina', 'dainos', 'dainų') + ' · ' + (c.think || 20) + ' s · ' + HK.packLabel(c.packs); }
  };
})(window.HK);
