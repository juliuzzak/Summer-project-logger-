/* Hitų kova – „Kova telefonais“: Laiko juosta (kambarys – party.js, telefono pusė – phone.js).
 * Didysis ekranas groja dainą, laiko visas juostas ir skaičiuoja; eilė eina per telefonus. Tas pats vaizdas – ir telefonuose:
 * visų žaidėjų juostos, padėta kortelė, iššūkiai ir rezultatas (žr. state). Taisyklės ir žetonai – HK.TL faile modes.js.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc, P = HK.party, T = HK.TL;
  var AUTO = 12, ASK = 10, PICK = 20; // sekundės: iki kito ėjimo, apsispręsti dėl iššūkio, parinkti iššūkio vietą
  var MANY = 99; // žetonų skaičiaus riba – tik tam, kad jis tilptų į ekraną

  function cut(s) { return s.length > 40 ? s.slice(0, 39) + '…' : s; } // kad visų juostos tilptų į vieną pranešimą telefonams
  function small(s) { return [s.y, cut(s.t), cut(s.a)]; }               // kortelė juostoje: metai, daina, atlikėjas
  function mark(cls, text) { return '<div class="slot-mark ' + cls + '">' + esc(text) + '</div>'; }
  function dirSlot(k, y) { // pirmame ėjime: kuri pusė anksčiau, kuri vėliau
    var early = k === 0;
    return '<button class="slot dirs ' + (early ? 'early' : 'late') + '" data-act="tlk" data-i="' + k + '" aria-label="' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '">' +
      '<b class="dir" aria-hidden="true">' + (early ? '▼' : '▲') + '</b>' + (early ? 'Anksčiau' : 'Vėliau') + ' nei ' + y + '</button>'; // telefone juosta stati: naujausios viršuje
  }

  /* Vieno žaidėjo juosta – ta pati didžiajame ekrane ir telefonuose: kortelės, padėta „?“, iššūkiai, laisvos vietos „Čia“ (act – galima
     spausti; move – padėtą galima ir nutempti), o atvertus (done) – kas kur spėjo ir kur buvo teisinga vieta. pl(id) – žaidėjo veidukas su vardu, name(id) – tik vardas. */
  P.tlLine = function (o) {
    var n = o.line.length, items = n, at = {}, h = '', key = o.done && o.ok ? o.card.join('|') : '', got = -1; // got – kur įdėta nauja kortelė
    o.line.forEach(function (c, i) { if (key && c.join('|') === key) got = i; });
    (o.chs || []).forEach(function (c) { at[o.done && o.ok && c.pos > o.pos ? c.pos + 1 : c.pos] = c; }); // įdėjus kortelę, vietos po ja pasislenka
    for (var k = 0; k <= n; k++) {
      if (o.done) {
        if (!o.ok && o.pos === k) { items++; h += mark('bad', '✗ ' + o.name(o.who) + ' spėjo čia'); }
        if (at[k]) { items++; h += HK.tlChMark(at[k], at[k].id, o.name(at[k].id)); }
        if (!o.ok && o.right === k) { items++; h += mark('ok right', '✓ Čia: ' + o.card[0] + '\u00a0m.'); }
      } else if (o.pos === k || at[k]) {
        var ch = o.pos !== k;
        items++;
        h += '<div class="tl-card tl-ghost' + (ch ? ' chg' : o.move ? ' grab' : '') + '" data-k="' + k + '"><b class="tm-q">?</b><span>' + o.pl(ch ? at[k].id : o.who) + (ch ? ' <small>iššūkis</small>' : '') + '</span>' + (o.move && !ch ? HK.tlGrip : '') + '</div>';
      } else if (o.act) h += n === 1 ? dirSlot(k, o.line[0][0]) : '<button class="slot" data-act="tlk" data-i="' + k + '">Čia</button>';
      if (k < n) {
        var c = o.line[k], eq = got < 0 ? '' : HK.tlSame(got, k, function (j) { return o.line[j] && o.line[j][0]; });
        if (eq === '=') h += HK.tlEq(o.fresh);
        h += HK.tlCard(c[0], c[1], c[2], (k === got ? 'new ' + (o.fresh ? 'flip' : 'still') : '') + (eq && o.fresh ? ' same' : ''));
      }
    }
    return HK.tlBox(items, (o.cls || '') + (items > 11 ? ' dense' : ''), h); // dense – ankšta: vietoj vardo lieka tik veidukas
  };

  P.games.timeline = {
    name: 'Laiko juosta', short: 'Sudėk dainas pagal metus', ico: 'timeline',
    sum: function (c) { return 'Iki ' + (c.target || 10) + ' kortelių · ' + HK.packLabel(c.packs); },
    make: function (R) {
      var G = {src: 'timeline'}, target = R.cfg().target || 10, packs = R.cfg().packs || [];
      /* tl: all – visa kaladė, used – ištrauktų dainų id, lines ir tokens – žaidėjų juostos ir žetonai, card – dabartinė daina, who – kieno eilė,
         said – spėjimai ir known – jau matytos dainos (pagal dainos id), pos – kur padėta, chs – iššūkiai [{id, pos}] eilės tvarka,
         pk – kas dabar renkasi iššūkio vietą, ask – ar kiti mes iššūkį: ask (dar svarsto), yes, no, done; rv – didėja kaskart paspaudus „Atgal“,
         was – ką tik praleista daina {c, at, t}: ir ekrane, ir telefonuose parodoma, kokia ji buvo (žaidime jau nauja kortelė).
         phase: play – renkasi vietą, placed – kiti sprendžia dėl iššūkio, pick – renkamasi iššūkio vieta, done – atversta, wait – nėra žaidėjų */
      var tl = null, hist = [], qid = 0, top = Date.now(), seenTok = {}; // hist – „Atgal“: [ką pasakyti atšaukus, būsena prieš veiksmą]; top – paskutinis dainos numeris
      var winT = null, winF = null, frozen = null; // iššūkio laikas: laikmatis, kas toliau, pristabdytas likutis
      var gotAt = 0; // kada paskutinį kartą spaustas žetono mygtukas
      var drawn = {}, fly = null; // kas ekrane jau nupiešta (id – kortelė, who – kieno juosta) – judesys tik vieną kartą; fly – ką tik padėta kortelė: [iš kur ji atskrenda, jos vieta]

      /* ----- kortelės ir eilė ----- */
      function yt() { return !!HK.yt && HK.yt.possible(); }
      function songs() {
        var all = HK.pool(packs).filter(HK.exactYear);
        return yt() ? all.filter(function (s) { return HK.yt.ids(s).length > 0; }) : all;
      }
      function ensure(id) { // ir vėliau prisijungęs gauna pradinę kortelę bei žetonus
        if (tl.lines[id]) return;
        var c = tl.deck.pop();
        if (c) tl.used.push(c.id);
        tl.lines[id] = c ? [c] : [];
        tl.tokens[id] = T.start;
      }
      function each(fn) { R.list().forEach(fn); }
      function all() { each(function (p) { ensure(p.id); }); scores(); }
      function scores() { each(function (p) { if (tl.lines[p.id]) R.score[p.id].score = tl.lines[p.id].length; }); }
      function over() { return !tl.deck.length || R.list().some(function (p) { return tl.lines[p.id] && tl.lines[p.id].length >= target; }); }
      function ring() { // žaidėjai ratu nuo einančiojo (jis – paskutinis); eilė mena ir išėjusiuosius, todėl nesusimaišo
        var o = R.order(), at = o.indexOf(tl.who) + 1;
        return o.slice(at).concat(o.slice(0, at)).filter(R.inRoom);
      }
      function others() { return ring().filter(function (id) { return id !== tl.who; }); } // tokia tvarka eina iššūkiai

      /* ----- „Atgal“ -----
       * Prieš kiekvieną veiksmą įsimenama būsena (dainos – tik id). Atšaukus grąžinama ir ji, ir dainos numeris qid, o rv padidėja –
       * telefonai supranta, kad ekraną reikia rodyti iš naujo, o didysis ekranas nebepriima senų paspaudimų. */
      var KEEP = ['who', 'turn', 'phase', 'pos', 'chs', 'pk', 'ask', 'ok', 'stolen', 'bonus', 'gtried', 'gain', 'right', 'start', 'played'];
      function snap() {
        var o = {id: qid, card: tl.card ? tl.card.id : null, used: tl.used.length, tokens: tl.tokens, score: R.score, lines: {}};
        KEEP.forEach(function (k) { o[k] = tl[k]; });
        Object.keys(tl.lines).forEach(function (id) { o.lines[id] = HK.ids(tl.lines[id]); });
        return JSON.parse(JSON.stringify(o));
      }
      function put(o) {
        var now = tl.lines;
        tl.used = tl.used.slice(0, o.used); tl.lines = {}; tl.tokens = o.tokens; R.score = o.score;
        Object.keys(o.lines).forEach(function (id) { tl.lines[id] = HK.songsOf(o.lines[id]); });
        Object.keys(now).forEach(function (id) { // prisijungusio vėliau pradinė kortelė lieka ta pati
          if (!tl.lines[id] && now[id].length === 1) { tl.lines[id] = now[id]; tl.tokens[id] = T.start; tl.used.push(now[id][0].id); }
        });
        tl.deck = tl.all.filter(function (s) { return tl.used.indexOf(s.id) < 0; });
        KEEP.forEach(function (k) { tl[k] = o[k]; });
        tl.card = HK.byId[o.card] || null; qid = o.id;
        tl.shown = true; seenTok = {}; drawn = {id: qid, who: tl.who}; fly = null; // animacijos nesikartoja
        each(function (p) { if (!R.score[p.id]) R.score[p.id] = {score: 0, right: 0, wrong: 0}; });
        all();
      }
      function step(back) {
        if ((tl.phase === 'placed' || tl.phase === 'pick') && hist.length) { hist[hist.length - 1][0] = back; return; } // iššūkių metu grįžtama prieš atvertimą
        hist.push([back, snap()]);
        if (hist.length > 40) hist.shift();
      }
      function mineUndo() { return hist.length > 0 && hist[hist.length - 1][1].turn === tl.turn; } // telefonu – tik savo ėjimo veiksmus, didžiajame ekrane – visus
      function undo() {
        if (!hist.length) return;
        var h = hist.pop(), was = tl.card;
        if (HK.modalClose) HK.modalClose();
        shut(); R.stopAuto(); wasEnd();
        if (was && tl.phase === 'done') tl.known[was.id] = 1; // daina jau matyta – ją galima pakeisti nemokamai
        R.reopen();
        if (HK.yt && !(was && was.id === h[1].card)) HK.yt.close(); // ta pati daina skamba toliau
        put(h[1]);
        tl.playing = tl.hide && HK.yt.busy();
        tl.rv++; tl.um = h[0];
        HK.fxStop();
        HK.sfx('tap'); R.show(); HK.toast(h[0]);
      }

      /* ----- ėjimas ----- */
      function turn(keep) { // kito žaidėjo eilė. Telefonas gali būti užrakintas – eilė vis tiek jo (praleidžia tik mygtukas ekrane). keep – dar rodoma praleista daina
        G.stop(keep === true); R.stopAuto(); scores();
        if (over()) { R.finish(); return; }
        var who = ring().filter(function (id) { return tl.lines[id]; })[0];
        if (!who) { tl.phase = 'wait'; R.show(); return; }
        tl.who = who; tl.turn++;
        draw1();
      }
      /* Praleista: užversta kortelė atsiverčia, visi pamato, kokia tai buvo daina, tada ji nuskrenda. Jei bus paspausta „Atgal“,
         daina jau matyta – kitą galima imti nemokamai. */
      function wasEnd() { if (tl.was) clearTimeout(tl.was.t); tl.was = null; }
      function wasSeen() { if (!tl.was) return false; wasEnd(); R.show(); return true; }
      function skip(then) {
        var c = tl.card;
        G.stop();
        if (tl.known[c.id]) HK.sfx('tap');
        else { tl.known[c.id] = 1; HK.sfx('reveal'); tl.was = {c: c, at: Date.now(), t: setTimeout(wasSeen, HK.PEEK)}; }
        then();
      }
      function draw1(auto) { // nauja kortelė; daina skamba tik paspaudus vinilą (auto – ką tik paleista negrojo, todėl kita paleidžiama iš karto)
        if (auto) hist = hist.filter(function (h) { return h[1].card !== tl.card.id; }); // į negrojusią dainą „Atgal“ nebegrąžina
        tl.card = tl.deck.pop();
        if (!tl.card) { R.finish(); return; }
        tl.used.push(tl.card.id);
        HK.sawSong(tl.card);
        qid = ++top; // numeris niekada nesikartoja – telefonai pagal jį atskiria dainas
        tl.phase = 'play'; tl.pos = null; tl.chs = []; tl.pk = null; tl.ask = {}; tl.ok = null; tl.stolen = false; tl.bonus = false;
        tl.gtried = false; tl.gain = null; tl.shown = false;
        tl.playing = tl.played = !!auto && tl.hide;
        tl.start = tl.hide ? HK.yt.clipStart(tl.card) : 0;
        R.show();
        if (tl.playing) play();
      }
      function vin(on) { // vinilas sukasi, kol daina skamba; telefonams pranešam tik pasikeitus
        if (tl.playing === on) return;
        tl.playing = on;
        if (R.root()) HK.spinSet(R.root(), on);
        R.send();
      }
      function spin() { // vinilas: groti / sustabdyti (eilės žaidėjo telefone arba čia, ekrane)
        if (!tl.hide || !tl.card || tl.phase === 'wait' || tl.phase === 'done') return;
        if (tl.playing) { HK.yt.stop(); vin(false); return; }
        var first = !tl.played;
        wasEnd(); tl.played = true;
        vin(true); play();
        if (first) R.show(); // „paleisk dainą“ → „padėk kortelę“
      }
      function play() {
        var my = qid;
        HK.yt.clip(tl.card, {start: tl.start, dur: T.clip + 30,
          onplay: function () { if (my === qid) { tl.fails = 0; vin(true); } },
          onend: function () { if (my === qid) vin(false); },
          onerr: function (m) {
            if (my !== qid) return;
            if (tl.phase === 'done') { vin(false); return; }
            if (!HK.yt.possible() || ++tl.fails >= 3) { tl.hide = false; HK.toast('Dainos negroja – toliau kortelės atverstos.'); R.show(); return; }
            HK.toast(m + ' Imama kita daina.'); draw1(true);
          }});
      }
      function guess() { return (tl.card && tl.said[tl.card.id]) || null; } // „Žinau dainą“ – pavadinimas ir atlikėjas iš eilės žaidėjo telefono
      function wrote(g) { return !!(g && (g.t || g.a)); }

      /* ----- iššūkiai: paklausiami visi kartu, bet vietas renkasi ratu – pirmas kitas žaidėjas po einančiojo, tada dar kitas ----- */
      function open(sec, then) { // laikas apsispręsti ar parinkti vietą
        shut();
        tl.until = Date.now() + sec * 1000; winF = then;
        winT = setInterval(function () {
          var el = R.root() && HK.$('#tl-left', R.root()), f = winF;
          if (el) el.textContent = String(Math.max(0, Math.ceil((tl.until - Date.now()) / 1000)));
          if (Date.now() >= tl.until) { shut(); f(); }
        }, 250);
      }
      function shut() { clearInterval(winT); winT = winF = frozen = null; }
      function ask(p) { if (p.id !== tl.who && p.online && !tl.ask[p.id] && tl.lines[p.id] && tl.tokens[p.id] >= T.challenge) tl.ask[p.id] = 'ask'; } // užmigusio telefono nelaukiam
      function confirm() { // kortelė padėta galutinai: kiti, turintys žetoną, gali mesti iššūkį
        step('Kortelė vėl neatversta');
        tl.phase = 'placed'; tl.ask = {};
        each(ask);
        go();
      }
      function go() { // kas toliau: renkasi pirmas norintis, laukiam svarstančių, o kai norinčių (ar laisvų vietų) nebėra – atverčiam
        if (tl.phase !== 'placed' && tl.phase !== 'pick') return;
        if (!tl.pk) {
          var id = tl.chs.length < tl.lines[tl.who].length ? others().filter(function (x) { return tl.ask[x] === 'ask' || tl.ask[x] === 'yes'; })[0] : null;
          if (!id) { reveal(); return; }
          if (tl.ask[id] === 'yes') { tl.pk = id; tl.phase = 'pick'; open(PICK, skipPick); }
          else if (tl.phase === 'pick' || !winT) { tl.phase = 'placed'; open(ASK, noWait); }
        }
        R.show();
      }
      function decline(id) { tl.ask[id] = 'no'; if (tl.pk === id) { tl.pk = null; shut(); } go(); }
      function skipPick() { if (tl.pk) decline(tl.pk); }
      function noWait() { Object.keys(tl.ask).forEach(function (id) { if (tl.ask[id] === 'ask') tl.ask[id] = 'no'; }); shut(); go(); } // kas nespėjo apsispręsti – be iššūkio
      function reveal() {
        shut();
        var line = tl.lines[tl.who], y = tl.card.y, g = guess(), sc = R.score, j = HK.tlJudge(line, tl.pos, tl.chs, y), w = j.win; // w – iššūkis, kuriam atitenka kortelė
        tl.right = j.right; tl.ok = j.ok; tl.stolen = !!w;
        tl.gtried = !!(tl.hide && g && (g.t.trim() || g.a.trim()));
        named(tl.gtried && HK.guessMatch(tl.card, g.t, g.a).ok); // atpažinta daina – žetonas, nesvarbu, ar vieta teisinga
        tl.gain = null; tl.pk = null;
        if (tl.ok) { line.splice(tl.pos, 0, tl.card); if (sc[tl.who]) sc[tl.who].right++; tl.gain = tl.who; HK.sfx('ok'); }
        else {
          if (sc[tl.who]) sc[tl.who].wrong++;
          HK.sfx('bad');
          if (w) { HK.tlInsert(tl.lines[w.id], tl.card); if (sc[w.id]) sc[w.id].right++; tl.gain = w.id; }
        }
        backs().forEach(function (c) { tl.tokens[c.id] = Math.min(MANY, tl.tokens[c.id] + T.challenge); });
        tl.phase = 'done'; tl.shown = false; scores();
        R.auto(AUTO); R.show();
      }
      function backs() { return tl.chs.filter(function (c) { return c.back; }); } // iššūkis irgi pataikė – žetonas grįžo
      function named(ok) { // daina atpažinta (įrašyta arba pasakyta žodžiu) – +1 žetonas; nebe – jis atimamas
        if (!!tl.bonus !== ok) tl.tokens[tl.who] = Math.max(0, tl.tokens[tl.who] + (ok ? 1 : -1)); // ranka jau galėjo būti atimtas
        tl.bonus = ok;
      }
      function got() { // „Atspėjo dainą“ +1, o jei jau duota – „Atimti žetoną“ −1 (čia ir eilės žaidėjo telefone): spėjama žodžiu, patvirtinama vienu paspaudimu
        if (tl.phase !== 'done' || !tl.hide || Date.now() - gotAt < 700) return; // du greiti paspaudimai – tai vienas (antrasis jau atimtų)
        gotAt = Date.now();
        step('Žetono pakeitimas atšauktas');
        named(!tl.bonus);
        R.more(8); // spėtum pamatyti ir, jei paspausta netyčia, atšaukti
        R.show();
        if (!tl.bonus) HK.coinFx(-1); // gauto moneta įkrenta pati (žr. tokFx)
      }

      /* ----- paspaudimai telefonuose ----- */
      G.msg = function (from, d, held) {
        if (d.id !== qid || !tl.lines[from]) return;
        var mine = from === tl.who, k = d.k, line = tl.lines[tl.who], ch = tl.phase === 'placed' || tl.phase === 'pick', a = tl.ask[from];
        var spot = typeof k === 'number' && k === Math.floor(k) && k >= 0 && k <= line.length; // vieta juostoje
        if (d.t === 'tlq') { // pats spėjimas lieka paslaptis iki atvertimo; jis priimamas ir per pauzę
          if (!mine || !tl.hide || (tl.phase !== 'play' && !ch)) return;
          var had = wrote(guess());
          tl.said[tl.card.id] = {t: String(d.gt || '').slice(0, 60), a: String(d.ga || '').slice(0, 60)};
          if (had !== wrote(guess())) R.show(); else HK.session.touch();
          return;
        }
        if (held) return;
        if (d.t === 'tlv') { if (mine) spin(); return; }
        if (d.rv !== tl.rv) return; // paspausta dar prieš „Atgal“ – ta būsena nebegalioja
        if (d.t === 'tlu') { if (mine && mineUndo()) undo(); }
        else if (d.t === 'tlnx') { if (mine && tl.phase === 'done') R.next(); }
        else if (d.t === 'tlg') { if (mine) got(); }
        else if (d.t === 'tlp' && mine && tl.phase === 'play') { // padėta – dar galima perkelti, kol nepaspausta „Atversti“
          if (!spot || k === tl.pos) return;
          step(tl.pos == null ? 'Kortelė vėl nepadėta' : 'Kortelė grįžo į ankstesnę vietą');
          wasEnd();
          fly = [rect(tl.pos == null ? '.tl-myst' : '.tl-ghost'), k];
          tl.pos = k; HK.sfx('tap'); R.show();
        } else if (d.t === 'tla' && mine && tl.phase === 'play' && tl.pos != null) confirm();
        else if (d.t === 'tls' && mine && (tl.phase === 'play' || (tl.phase === 'placed' && !Object.keys(tl.ask).some(function (id) { return tl.ask[id] === 'yes' || tl.ask[id] === 'done'; })))) {
          var free = !!tl.known[tl.card.id];
          if (!free && tl.tokens[from] < T.skip) return;
          step(free ? 'Grįžo ankstesnė daina' : 'Grįžo praleista daina ir žetonai');
          if (!free) tl.tokens[from] -= T.skip;
          skip(draw1);
        } else if (d.t === 'tlx' && ch && a === 'ask' && tl.tokens[from] >= T.challenge) { tl.ask[from] = 'yes'; HK.sfx('tick'); go(); }
        else if (d.t === 'tln' && ch && (a === 'ask' || a === 'yes')) decline(from); // „Ne“ arba persigalvojo rinkdamasis
        else if (d.t === 'tlc' && tl.phase === 'pick' && from === tl.pk) {
          if (!spot || k === tl.pos || tl.chs.some(function (c) { return c.pos === k; })) return;
          fly = [rect('.board-p[data-id="' + from + '"]'), k];
          tl.chs.push({id: from, pos: k}); tl.tokens[from] -= T.challenge; tl.ask[from] = 'done'; tl.pk = null;
          shut(); HK.sfx('tap'); go();
        }
      };

      /* ----- ką mato telefonai: visų juostos, eilė, žetonai; užverstos kortelės pavadinimo ir metų nesiunčiam ----- */
      G.state = function () {
        var done = tl.phase === 'done', g = guess(), c = tl.card, lines = {};
        Object.keys(tl.lines).forEach(function (id) { if (R.inRoom(id) || id === tl.who) lines[id] = tl.lines[id].map(small); });
        return {t: 'tl', id: qid, rv: tl.rv, um: tl.um, undo: mineUndo(), ph: tl.phase, who: tl.who, whoName: R.name(tl.who), target: target, hide: tl.hide, cost: T,
          lines: lines, pos: tl.pos, right: tl.right, chs: tl.chs || [], pk: tl.pk || null, ask: tl.ask || {}, free: !!(c && tl.known[c.id]),
          card: c && (done || !tl.hide) ? {t: cut(c.t), a: cut(c.a), y: done ? c.y : null} : null, was: tl.was ? small(tl.was.c) : null,
          ok: tl.ok, stolen: tl.stolen, bonus: tl.bonus, playing: !!tl.playing, guessed: wrote(g),
          guess: done && tl.gtried ? g : null, gain: done ? tl.gain : null, fin: done && over(),
          left: winT ? Math.max(0, Math.round((tl.until - Date.now()) / 100) / 10) : null, tokens: tl.tokens, players: R.players()};
      };

      /* ----- didžiojo ekrano vaizdas ----- */
      function pl(id) { var p = R.players().filter(function (x) { return x.id === id; })[0]; return p ? '<span class="who">' + HK.av(p) + '<b>' + esc(p.name) + '</b></span>' : ''; }
      function pls(l) { return l.map(function (c) { return pl(c.id); }).join(' '); }
      function tokFx(id, n) {
        var was = seenTok[id], fx = was == null || was === n ? null : n > was ? {gain: n - was} : {lost: was - n};
        seenTok[id] = n;
        if (drawn.fresh && backs().some(function (c) { return c.id === id; })) return {back: T.challenge}; // moneta parskrenda iš juostos (žr. G.drawn); ji sumokama ir grįžta tuo pačiu paspaudimu, todėl skaičius gali ir nepasikeisti
        if (fx && fx.gain) HK.coinFx(1);
        return fx;
      }
      function rect(sel) { var el = R.root() && HK.$(sel, R.root()); return el ? el.getBoundingClientRect() : null; }
      function queue() { // iššūkių eilė: kas pirmesnis, kas dar svarsto (…), kas atsisakė (✕)
        var ids = tl.phase === 'placed' || tl.phase === 'pick' ? others().filter(function (id) { return tl.ask[id]; }) : [];
        if (ids.length < 2) return ''; // vienas varžovas – eilės nėra
        return '<p class="tl-queue' + (ids.length > 3 ? ' many' : '') + '">' + ids.map(function (id) {
          var a = tl.ask[id];
          return '<span class="' + a + (tl.pk === id ? ' now' : '') + '">' + pl(id) + '<i>' + (a === 'no' ? '✕' : a === 'ask' ? '…' : '✓') + '</i></span>';
        }).join('<em>→</em>') + '</p>';
      }
      function message() {
        var miss = tl.chs.filter(function (c) { return !c.fit; }), back = backs(), y = tl.card.y; // miss – kam iššūkis nepavyko
        var no = function (t) { return back.length || miss.length ? '<small>' + (back.length ? HK.tlBackHtml(pls(back)) : '') + (miss.length ? '<span>✗ ' + pls(miss) + ' ' + t + '</span>' : '') + '</small>' : ''; };
        if (tl.was) return pl(tl.who) + ' – tuoj nauja kortelė';
        if (tl.phase === 'play') {
          return 'Eilė: ' + pl(tl.who) + ' – ' + (!R.here(tl.who) ? 'telefonas užmigęs, laukiam' : tl.pos != null ? 'padėjo; gali perkelti arba atversti' :
            tl.hide && !tl.played ? 'paleisk dainą telefone' : 'padėk kortelę telefone') + (wrote(guess()) ? ' · ✎ spėjimas įrašytas' : '');
        }
        if (tl.phase === 'placed') return (tl.chs.length ? pls(tl.chs) + ' meta iššūkį. Kas dar?' : pl(tl.who) + ' padėjo. Kas nesutinka?') + ' <b id="tl-left"></b>';
        if (tl.phase === 'pick') return pl(tl.pk) + ' meta iššūkį – renkasi vietą telefone <b id="tl-left"></b>';
        return tl.ok ? '<b class="ok">Teisingai!</b> ' + (back.length ? 'Kortelė atitenka: ' + pl(tl.who) : pl(tl.who) + ' – ' + y + ' m.') + no('iššūkis nepavyko') :
          tl.stolen ? '<b class="ok">Iššūkis pavyko!</b> Kortelė atitenka: ' + pl(tl.gain) + no('– ne ta vieta') : '<b class="bad">Ne čia</b> – ' + y + ' m.' + no('irgi nepataikė');
      }
      function btn(act, text, cls) { return '<button class="btn' + (cls ? ' ' + cls : '') + '" data-act="' + act + '">' + text + '</button>'; }
      G.html = function () {
        if (tl.phase === 'wait') return '<div class="ph-wait">' + P.EQ + '<p>Laukiam žaidėjų…</p>' + R.pauseBtn() + '</div>';
        var done = tl.phase === 'done', fresh = done && !tl.shown, line = tl.lines[tl.who] || [], g = guess(), c = tl.card; // fresh – ką tik atversta: animacijos – vieną kartą
        if (done) tl.shown = true;
        drawn.fresh = fresh;
        var board = R.players().map(function (p) {
          var n = tl.tokens[p.id] || 0;
          return P.chip(p, (p.id === tl.who ? ' on' : '') + (fresh && p.id === tl.gain ? ' gain' : ''), '<small>/' + target + '</small>' + (tl.hide || n ? HK.tokenSlots(n, 'sm', tokFx(p.id, n)) : ''));
        }).join('');
        var card = tl.was ? HK.tlPeek(tl.was.c.y, tl.was.c.t, tl.was.c.a, tl.was.at) :
          '<div class="tl-myst' + (done ? ' open' + (fresh ? '' : ' still') : '') + '">' + (done || !tl.hide ? HK.tlFace(done ? c.y : null, c.t, c.a) : HK.tlBack(tl.playing, 'tlspin')) + '</div>';
        var said = done && tl.hide ? '<p class="tl-gres">' + HK.tlSaid(tl.bonus, tl.gtried ? g : null) + '</p>' : ''; // eilutė lieka ir tuščia – mygtukai nešokinėja
        var btns = done ? (tl.hide ? HK.tlCoinBtn(tl.bonus, 'tlgot', 'Atspėjo dainą') + btn('listen', HK.NOTE + 'Klausyti toliau') : '') + R.nextBtn() :
          tl.phase === 'play' ? btn('tlpass', 'Praleisti ėjimą', 'ghost') + (tl.pos != null ? btn('tlconf', 'Atversti') : '') :
          tl.phase === 'pick' ? btn('tlpass', 'Be iššūkio', 'ghost') : btn('tlreveal', 'Nebelaukti');
        return '<div class="ph-bar"><div class="board' + (R.players().length > 4 ? ' many' : '') + '">' + board + '</div>' + R.pauseBtn() + '</div>' +
          '<div class="ph-tl' + (tl.was ? ' peeking" data-act="tlseen' : '') + '"><div class="tl-head">' + card + '<div class="tl-side"><p class="tl-msg">' + message() + '</p>' + queue() + said + '<div class="row">' + btns + '</div></div></div>' +
          '<div>' + (!done && line.length === 1 ? '<p class="tl-dir"><span class="h">◀ senesnės · naujesnės ▶</span><span class="v">▲ naujesnės · senesnės ▼</span></p>' : '') + // pirmame žaidėjo ėjime
          P.tlLine({line: line.map(small), pos: tl.pos, right: tl.right, who: tl.who, chs: tl.chs, done: done, ok: tl.ok, card: small(c), fresh: fresh, cls: ' fit', pl: pl, name: R.name}) + '</div></div>';
      };
      G.drawn = function (root) {
        var el = HK.$('#tl-left', root);
        if (el) el.textContent = String(Math.max(0, Math.ceil((tl.until - Date.now()) / 1000)));
        HK.tlStill();
        if (drawn.fresh) {
          var miss = !tl.ok && HK.tlMiss(root, small(tl.card));
          HK.coinBack(root, backs().map(function (c) { return [c.id, '.board-p[data-id="' + c.id + '"]']; }), miss || tl.bonus);
        }
        if (fly) { HK.tlFly(HK.$('.tl-ghost[data-k="' + fly[1] + '"]', root), fly[0]); fly = null; }
        if (tl.was || tl.phase === 'wait' || drawn.id === qid) return;
        HK.tlDeal(root, drawn.who !== tl.who); // nauja kortelė iš kaladės, o ėjimo pradžioje – ir žaidėjo juosta
        drawn.id = qid; drawn.who = tl.who;
      };

      /* ----- ryšys su kambariu ----- */
      G.ready = function () { return songs().length >= Math.max(10, R.list().length * 4); };
      G.start = function () {
        var hide = yt(), deck = HK.mixDeck(songs());
        tl = {hide: hide, closed: hide, all: deck, deck: deck.slice(), used: [], lines: {}, tokens: {}, said: {}, known: {}, who: null, turn: 0, phase: 'play', pos: null, chs: [], pk: null, ask: {}, fails: 0, rv: 0, um: ''};
        hist = [];
        all(); turn();
      };
      G.stop = function (keep) { shut(); if (!keep) wasEnd(); if (HK.yt) HK.yt.close(); };
      G.roster = function () { // kas nors prisijungė, išėjo, užmigo ar atsibudo
        all();
        if (tl.phase === 'wait' || (tl.phase !== 'done' && !R.inRoom(tl.who))) turn();
        else if (tl.pk && !R.inRoom(tl.pk)) decline(tl.pk);
        else if (tl.phase === 'placed') { each(ask); go(); } // grįžęs dar spėja mesti iššūkį
        else R.show();
      };
      G.hold = function (on) { // pauzė: daina ir iššūkio laikas sustoja, po jos tęsiasi nuo tos pačios vietos
        if (on) {
          var f = winF, left = tl.until - Date.now();
          wasEnd();
          if (winT) { shut(); frozen = {f: f, left: Math.max(2000, left)}; }
          if (HK.yt) HK.yt.hold(true);
          return false;
        }
        if (HK.yt) HK.yt.hold(false);
        all();
        if (tl.phase === 'wait' || !tl.card) { turn(); return true; }
        if (frozen) open(frozen.left / 1000, frozen.f);
        return false;
      };
      G.next = function () { if (tl.phase === 'done') { step('Grįžta į ankstesnį ėjimą'); turn(); } };
      G.last = over;
      G.end = function () { return {unit: 'kort.', rec: {target: target, packs: packs}}; };
      G.undo = {n: function () { return hist.length; }, go: undo};
      G.pack = function () { return {all: HK.ids(tl.all), used: tl.used, said: tl.said, known: tl.known, closed: tl.closed, rv: tl.rv, now: snap(), hist: hist, top: top, target: target, packs: packs}; };
      G.load = function (o) {
        hist = o.hist; top = o.top; target = o.target; packs = o.packs;
        tl = {hide: o.closed && yt(), closed: o.closed, all: HK.songsOf(o.all), used: o.used, said: o.said, known: o.known, rv: o.rv + 1, um: '', fails: 0, lines: {}, tokens: {}};
        put(o.now);
        tl.playing = false;
        frozen = tl.phase === 'placed' ? {f: noWait, left: ASK * 1000} : tl.phase === 'pick' ? {f: skipPick, left: PICK * 1000} : null; // iššūkio laikas – iš naujo
      };
      G.player = function (id) { // paspaustas žaidėjo ženkliukas: žetonus galima pataisyti ranka
        if (!tl.lines[id]) return null;
        return {
          html: function () {
            var n = tl.tokens[id];
            return '<div class="pm-tok"><button class="btn x" data-d="-1" aria-label="Atimti žetoną"' + (n > 0 ? '' : ' disabled') + '>−</button>' + HK.tokenSlots(n) +
              '<button class="btn x" data-d="1" aria-label="Pridėti žetoną"' + (n < MANY ? '' : ' disabled') + '>+</button></div>';
          },
          change: function (d) {
            var n = Math.max(0, Math.min(MANY, tl.tokens[id] + d)), mid = tl.phase === 'placed' || tl.phase === 'pick';
            if (mid) { if (hist.length) hist[hist.length - 1][1].tokens[id] = n; } else step('Žetonų pakeitimas atšauktas');
            tl.tokens[id] = n; HK.sfx('tap'); R.show();
          }
        };
      };
      G.acts = {
        tlseen: wasSeen,
        tlreveal: function () { if (tl.phase === 'placed') noWait(); },
        tlpass: function () { if (tl.phase === 'pick') skipPick(); else if (tl.phase === 'play' && !wasSeen()) { step('Grįžta į praleistą ėjimą'); skip(function () { turn(true); }); } },
        tlspin: spin,
        tlconf: function () { if (tl.phase === 'play' && tl.pos != null) confirm(); },
        tlgot: got,
        listen: function () { R.stopAuto(); HK.yt.show(tl.card, {go: true, start: tl.start}); } // ta pati daina skamba toliau, kitas ėjimas pats nebeprasideda
      };
      return G;
    }
  };
})(window.HK);
