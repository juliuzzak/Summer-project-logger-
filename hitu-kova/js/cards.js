/* Hitų kova – kortelės, laiptai ir žetonai: kaip jie atrodo ir juda (kodėl taip – DESIGN.md).
 * Bendra visiems žaidimams: vienam ekranui (modes.js, audio.js), didžiajam ekranui (party-*.js) ir telefonams (phone.js).
 * Judesys – tik puošmena: žaidimo būsena pasikeičia iš karto ir jo nelaukia, o kur animacijos išjungtos, jų tiesiog nėra.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;

  /* ---------- Dainos kortelė ----------
   * Daina visuose žaidimuose ta pati: popierinė kortelė, jos žalioje juostelėje – metai. Kol daina nežinoma – ta pati kortelė užversta. */
  HK.NOTE = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.5V6l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>';
  HK.yearTag = function (s) { return HK.yearLabel(s).replace(/ m\.$/, ''); }; // „1998“, „apie 2019“, „2000-ieji“; '' – metai nežinomi
  function band(y) { return y === '' ? HK.NOTE : esc(y).replace(/^apie /, '<small>apie</small> '); }
  function longest(s) { return s.split(/[\s-]+/).reduce(function (m, w) { return Math.max(m, w.length + (w.match(/[mw]/gi) || []).length / 2); }, 1); } // m ir w – pusantros raidės pločio
  HK.tlCard = function (y, t, a, cls) { // kortelė juostoje; --w ir --v – ilgiausias pavadinimo ir atlikėjo žodis: siauroje kortelėje raidės mažėja tiek, kad jis nelūžtų
    return '<div class="tl-card' + (cls ? ' ' + cls : '') + '" style="--w:' + longest(t) + ';--v:' + longest(a) + '"><b class="yr">' + band(y) + '</b><h4>' + esc(t) + '</h4><p>' + esc(a) + '</p></div>';
  };
  HK.tlBack = function (on, act) { return '<div class="tm-back">' + HK.spinBtn(on, act) + '</div>'; }; // didžioji užversta: vinilas – grojimo mygtukas
  HK.tlFace = function (y, t, a, tag) { // didžioji atversta; y – null, kol metus dar reikia spėti (be muzikos matomas tik pavadinimas)
    return '<div class="tm-open">' + (tag ? '<small class="tm-tag">' + tag + '</small>' : '') + '<b class="yr' + (y == null ? ' nz">?' : '">' + band(y)) + '</b>' +
      '<h3' + (t.length > 20 || /[^\s-]{12}/.test(t) ? ' class="lg"' : '') + '>' + esc(t) + '</h3><p>' + esc(a) + '</p></div>'; // ilgas pavadinimas ar žodis – mažesnėmis raidėmis
  };
  HK.songFace = function (s) { return '<div class="tl-myst open">' + HK.tlFace(HK.yearTag(s), s.t, s.a) + '</div>'; }; // atsakymas: kortelė apsiverčia
  HK.yearBand = function (s) { return '<b class="yr">' + band(HK.yearTag(s)) + '</b>'; };
  HK.songStrip = function (s, more) { // ta pati kortelė viena eilute; more – mygtukas dešinėje
    return '<div class="qz-song">' + HK.yearBand(s) + '<div class="qs-t"><h3>„' + esc(s.t) + '“</h3><p>' + esc(s.a) + '</p></div>' + (more || '') + '</div>';
  };
  /* Atsakymo variantas „Daina – Atlikėjas“ rašomas dviem eilutėm, kaip kortelėje: kabutės ir brūkšnys lieka tekste, tik nematomi.
     song – variantai be kabučių (Greitas raundas, Dainos gabalėlis); kitur skaidoma tik „…“ – … */
  function parts(o, song) {
    var q = /^„(.*)“ – (.*)$/.exec(o), k = q || !song ? -1 : o.lastIndexOf(' – ');
    return q ? [q[1], q[2], 1] : k > 0 ? [o.slice(0, k), o.slice(k + 3)] : [o];
  }
  HK.optText = function (o, song) {
    var p = parts(o, song), hid = function (x) { return '<i class="o-d">' + x + '</i>'; };
    return p.length < 2 ? esc(o) : '<b>' + (p[2] ? hid('„') + esc(p[0]) + hid('“') : esc(p[0])) + '</b>' + hid(' – ') + '<small>' + esc(p[1]) + '</small>';
  };
  HK.optLong = function (o, song) { return parts(o, song)[0].length > 28; }; // tokiam – mažesnės raidės
  /* „Praleisti“ – visur tas pats mygtukas; small – kas bus paspaudus */
  HK.SKIP = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M4.5 5.3v13.4c0 .9 1 1.4 1.7.9l9-6.7c.6-.4.6-1.4 0-1.8l-9-6.7c-.7-.5-1.7 0-1.7.9z"/><rect x="17" y="4" width="3.2" height="16" rx="1.4"/></svg>';
  HK.skipText = function (small) { return HK.SKIP + '<span>Praleisti<small>' + small + '</small></span>'; };
  /* Laiptai („Dainos gabalėlis“): kuo trumpesnis gabalėlis, tuo aukštesnis laiptelis ir tuo daugiau taškų.
     labs – kiek trunka, cls(i) – was | now | hit …, on(i) – kas stovi ant laiptelio */
  HK.stairs = function (labs, cls, on) {
    return '<ol class="sn-st" id="sn-st" aria-label="Gabalėliai ir taškai">' + labs.map(function (lab, i) {
      var n = labs.length - i;
      return '<li class="' + cls(i) + '" style="--h:' + n + ';--i:' + i + '">' + (on ? on(i) : '') + '<span class="sn-bar"><b>+' + n + '</b></span><small>' + lab + '</small></li>';
    }).join('') + '</ol>';
  };
  /* Atvertus: kur buvo iššūkis (by – kieno). Jei pataikė ir jis, šalia vardo guli jo žetonas – iš čia jis grįžta (HK.coinBack) */
  HK.tlChMark = function (c, by, name) {
    return '<div class="slot-mark ch ' + (c.fit ? 'ok' : 'bad') + (c.back ? ' back' : '') + '" data-by="' + esc(by) + '">' + (c.back ? '<span class="tok bet"><i class="hole"></i>' + coin() + '</span>' : '') +
      '<span>' + (c.fit ? '✓ ' : '✗ ') + esc(name) + ' (iššūkis)</span></div>';
  };
  /* Tie patys metai tinka iš abiejų pusių. Kad būtų aišku, kodėl įskaityta, tarp naujos (at) ir jos kaimynės atsiranda „=“, o jų metai krusteli.
     k – kortelės vieta, year(j) – kokie metai vietoje j. Grąžina '=' – ženklas prieš šią kortelę, 'y' – tik jos metai tie patys, '' – ne. */
  HK.tlSame = function (at, k, year) {
    var near = function (j) { return j >= 0 && Math.abs(j - k) === 1 && (j === at || k === at) && year(j) === year(k); };
    return near(k - 1) ? '=' : near(k + 1) ? 'y' : '';
  };
  HK.tlEq = function (fresh) { return '<i class="tl-eq' + (fresh ? ' in' : '') + '" aria-hidden="true"><b>=</b></i>'; };
  HK.tlBackHtml = function (who) { return '<span class="tl-back">' + HK.tokensHtml(1, 'cost') + ' Žetonas grįžta: ' + who + '</span>'; };
  /* Praleista kortelė: atsiverčia, pabūna, kad spėtum perskaityti, ir nuskrenda – tada dalijama nauja. at – kada pradėta rodyti:
     perpiešus ekraną, judesys tęsiasi nuo tos pačios vietos. */
  HK.PEEK = 2900;
  HK.tlPeek = function (y, t, a, at) {
    var gone = Date.now() - at;
    return '<div class="tl-myst open peek" style="animation-delay:' + -gone + 'ms,' + (HK.PEEK - 450 - gone) + 'ms">' + HK.tlFace(y, t, a, 'Praleista') + '</div>';
  };

  /* ---------- Judesys ---------- */
  function drop(id) { var d = document.getElementById(id); if (d && d.parentNode) d.parentNode.removeChild(d); }
  function layer(id, ms) { // laikinas sluoksnis virš viso ekrano – perpiešiant žaidimą jis lieka
    var d = document.createElement('div');
    drop(id);
    d.id = id; d.setAttribute('aria-hidden', 'true');
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms);
    return d;
  }
  HK.tlStill = function () { drop('tlfx'); clearTimeout(backT); drop('coinback'); }; // ekranas perpiešiamas – skrendanti kortelė ar moneta nebereikalinga
  HK.fxStop = function () { drop('coinfx'); HK.tlStill(); }; // „Atgal“ ir kitas ekranas: kas dar juda, dingsta
  HK.tlDeal = function (root, line) { // nauja kortelė iš kaladės; line – ir kito žaidėjo juosta: kortelės išdėliojamos viena po kitos
    var m = HK.$('.tl-myst, .pj-mus', root);
    if (m) m.classList.add('deal');
    if (!line) return;
    HK.tlSeen(HK.$$('.tl > *', root)).forEach(function (x, i) { x.style.animationDelay = Math.min(i, 16) * 30 + 'ms'; x.classList.add('deal'); });
  };
  HK.tlSeen = function (l) { return l.length > 1 && l[0].offsetTop > l[l.length - 1].offsetTop ? l.reverse() : l; }; // juostos dalys tokia tvarka, kaip matomos: stačia juosta prasideda nuo naujausių
  HK.tlFly = function (el, from) { // padėta kortelė atskrenda: el jau stovi savo vietoje, from – kur ji (ar žaidėjo ženkliukas) buvo prieš perpiešiant
    var to = el && from && !HK.calm() && el.getBoundingClientRect(), k;
    if (!to || !to.width || !from.width) return;
    k = Math.max(0.3, Math.min(2.4, from.width / to.width));
    el.classList.add('fly');
    el.style.transition = 'none';
    el.style.transform = 'translate(' + Math.round(from.left + from.width / 2 - to.left - to.width / 2) + 'px,' + Math.round(from.top + from.height / 2 - to.top - to.height / 2) + 'px) scale(' + k.toFixed(2) + ') rotate(-6deg)';
    el.getBoundingClientRect(); // naršyklė įsimena pradžią
    el.style.transition = 'transform .5s cubic-bezier(.2, .85, .3, 1.12)';
    el.style.transform = 'none';
    setTimeout(function () { el.classList.remove('fly'); el.style.transition = el.style.transform = ''; }, 520);
  };
  /* Ne ta vieta: kortelė atsiverčia ten, kur padėta, papurto galvą ir nuskrenda, kur jai priklausė (arba pas pataikiusį iššūkį).
     root – jau nupieštas rezultatas, c – [metai, daina, atlikėjas]. Siaurame ekrane juosta stati ir ilga – ten užtenka žymų. Grąžina, ar kortelė juda. */
  HK.tlMiss = function (root, c) {
    var tl = HK.$('.tl', root), a = HK.$('.tl .slot-mark.bad:not(.ch)', root), b = HK.$('.tl .slot-mark.ch.ok:not(.back)', root) || HK.$('.tl .slot-mark.right', root), d, r, q;
    if (!a || !b || HK.calm() || window.innerWidth < 900) return false;
    r = a.getBoundingClientRect(); q = b.getBoundingClientRect();
    d = layer('tlfx', 2300);
    d.className = 'tl fit';
    d.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;--n:' + getComputedStyle(tl).getPropertyValue('--n') +
      ';--dx:' + Math.round(q.left + q.width / 2 - r.left - r.width / 2) + 'px;--dy:' + Math.round(q.top + q.height / 2 - r.top - r.height / 2) + 'px';
    d.innerHTML = HK.tlCard(c[0], c[1], c[2], 'flip');
    tl.classList.add('miss'); // žymos pasirodo, kai kortelė pajuda
    return true;
  };

  /* ---------- Kortelės tempimas (Laiko juosta) ----------
   * Bendras vienam ekranui (modes.js) ir telefonui kambaryje (phone.js). Tempiama tai, kas pažymėta „grab“: užversta kortelė viršuje arba
   * jau padėta „?“. Pele – iš karto. Pirštu padėtą kortelę reikia palaikyti (HOLD): tuo pačiu pirštu slenkama ir juosta, todėl brūkštelėjus
   * slenka puslapis, o palaikius – pakyla kortelė. Viršutinė kortelė ir rankenėlė (.grip) tempiamos iš karto.
   * Tempiant ekranas neperpiešiamas: po pirštu keliauja kortelės kopija, o jos vieta juostoje lieka tuščia (klasė „lift“) – padėti galima ir atgal.
   * o: text() – kas parašyta kortelėje ('' – ji užversta), drop(k, kur) – paleista ant vietos k; kur – iš čia ji atskrenda į savo vietą */
  var HOLD = 160; // ms
  HK.tlGrip = '<i class="grip" aria-hidden="true">' + HK.GRIP + '</i>'; // ženklas, kad padėtą kortelę galima tempti
  HK.tlEdges = function (root) { // matoma juostos dalis: viršuje prilipę antraštė ir užversta kortelė, apačioje – mygtukai
    var top = 0, bot = window.innerHeight, b = HK.$('.tl-bar, .p-bar', root), r;
    HK.$$('.top, .tl-top').forEach(function (el) { // prilipęs, kai stovi ties savo „sticky“ viršumi
      r = el.getBoundingClientRect();
      if (r.top <= (parseFloat(getComputedStyle(el).top) || 0) + 1 && r.bottom > top) top = r.bottom;
    });
    if (b) { r = b.getBoundingClientRect(); if (r.bottom >= bot - 4 && r.top < bot) bot = r.top; }
    return {top: top, bot: bot};
  };
  HK.tlDrag = function (o) {
    var root = null, d = null, end = 0; // d – kas tempiama: el, k – jos vieta juostoje (null – viršutinė kortelė), x, y, y0 – kur pirštas, up – jau pakelta, g – kopija, mid – pirštas jau buvo juostos viduryje
    function down(e) {
      var el = e.target.closest ? e.target.closest('.grab') : null, k;
      if (d && e.isPrimary) stop();
      if (!el || d || (e.pointerType === 'mouse' && e.button !== 0)) return;
      k = el.getAttribute('data-k');
      d = {el: el, k: k == null ? null : +k, id: e.pointerId, x: e.clientX, y: e.clientY, y0: e.clientY, touch: e.pointerType !== 'mouse'};
      if (d.touch && k != null && !e.target.closest('.grip')) d.hold = setTimeout(lift, HOLD);
    }
    function move(e) {
      if (!d || e.pointerId !== d.id) return;
      if (!d.up) {
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 8) return;
        if (d.hold) { stop(); return; } // brūkštelėta, o ne palaikyta
        lift();
      }
      e.preventDefault();
      d.x = e.clientX; d.y = e.clientY;
      follow();
    }
    function lift() {
      var t = o.text(), g = document.createElement('div');
      clearTimeout(d.hold); d.hold = 0; d.up = true; d.g = g;
      g.className = 'tl-drag' + (t ? ' open' : ''); g.innerHTML = t ? '<h4>' + esc(t) + '</h4>' : '<b class="tm-q">?</b>';
      document.body.appendChild(g);
      document.body.classList.add('tl-dragging');
      if (d.k != null) d.el.classList.add('lift');
      if (d.touch) HK.net.buzz(15);
      d.tick = setInterval(slide, 30);
      follow();
    }
    function follow() { // kopija – po pirštu (truputį aukščiau, kad jis jos neuždengtų), o vieta, kur ji nukris, – geltona
      var s = spot(), g = d.g;
      g.style.transform = 'translate(' + Math.round(d.x - g.offsetWidth / 2) + 'px,' + Math.round(d.y - g.offsetHeight * (d.touch ? 0.8 : 0.5)) + 'px) rotate(-4deg)';
      HK.$$('.near', root).forEach(function (x) { if (x !== s) x.classList.remove('near'); });
      if (s) s.classList.add('near');
    }
    function spot() { // artimiausia matoma vieta. Matuojama iki jos krašto: telefone „Čia“ – per visą plotį, tad vidurys gali būti toli
      var m = HK.$('#myst', root), r = m && m.getBoundingClientRect(), e = HK.tlEdges(root), best = null, bd = 130;
      if (r && d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom) return null; // ant viršutinės kortelės – tempimas atšaukiamas
      HK.$$('.slot, .tl-ghost.lift', root).forEach(function (el) {
        var q = el.getBoundingClientRect(), cy = (q.top + q.bottom) / 2, dx = Math.max(q.left - d.x, 0, d.x - q.right), dy = Math.max(q.top - d.y, 0, d.y - q.bottom), w = Math.sqrt(dx * dx + dy * dy);
        if (cy >= e.top && cy <= e.bot && w < bd) { bd = w; best = el; } // paslėptos po prilipusia dalimi nesiūlom
      });
      return best;
    }
    function slide() { // arti matomos juostos krašto puslapis slenka pats: kuo arčiau, tuo greičiau
      var e = HK.tlEdges(root), z = Math.max(50, Math.min(90, (e.bot - e.top) * 0.2)), y = d.y, v = 0;
      function may(way) { return d.mid || (d.k != null && (y - d.y0) * way > 16); } // bet ne iškart pakėlus: pirštas turi būti pabuvęs viduryje arba judėti link to krašto
      if (y > e.top + z && y < e.bot - z) d.mid = true;
      if (y < e.top + z) { if (may(-1)) v = -(4 + 18 * Math.min(1, (e.top + z - y) / z)); }
      else if (y > e.bot - z && may(1)) v = 4 + 18 * Math.min(1, (y - (e.bot - z)) / z);
      if (v) { window.scrollBy(0, Math.round(v)); follow(); }
    }
    function drop(e) {
      if (!d || e.pointerId !== d.id) return;
      var c = d, s = c.up && e.type === 'pointerup' ? spot() : null, at = c.g && c.g.getBoundingClientRect();
      stop();
      if (!c.up) return;
      end = Date.now();
      if (s && s.hasAttribute('data-i')) o.drop(+s.getAttribute('data-i'), at);
      else if (c.k != null) HK.tlFly(c.el, at); // grįžta, kur buvo
    }
    function stop() {
      if (!d) return;
      clearTimeout(d.hold); clearInterval(d.tick);
      if (d.g) document.body.removeChild(d.g);
      document.body.classList.remove('tl-dragging');
      HK.$$('.near, .lift', root).forEach(function (x) { x.classList.remove('near'); x.classList.remove('lift'); });
      d = null;
    }
    function still(e) { if (d && d.up && e.cancelable) e.preventDefault(); } // kortelė pakelta – puslapis po pirštu nebeslenka
    function menu(e) { if (e.target.closest && e.target.closest('.grab')) e.preventDefault(); } // ilgai palaikius neiššoka naršyklės meniu
    function each(how) {
      var w = window, l = [[root, 'pointerdown', down], [root, 'contextmenu', menu], [w, 'pointermove', move], [w, 'pointerup', drop], [w, 'pointercancel', drop]];
      if (root && w.PointerEvent) l.forEach(function (x) { x[0][how](x[1], x[2], {passive: false}); });
    }
    return {
      on: function (r) { root = r; each('addEventListener'); },
      off: function () { stop(); each('removeEventListener'); },
      busy: function () { return !!d && !!d.up; },
      ended: function () { return Date.now() - end < 400; }, // ką tik tempta – tai ne paspaudimas
      redrawn: function () { // ekranas perpieštas: kortelė tebėra – tempiam toliau, nebėra – paleidžiam
        var el = d && HK.$(d.k == null ? '#myst.grab' : '.tl-ghost.grab[data-k="' + d.k + '"]', root);
        HK.$$('.tl-ghost.grab', root).forEach(function (x) { x.addEventListener('touchmove', still, {passive: false}); }); // tik kortelėje: kitur puslapis slenka mūsų nelaukdamas
        if (d && !el) stop();
        else if (el) { d.el = el; if (d.up && d.k != null) el.classList.add('lift'); }
      }
    };
  };

  /* ---------- Žetonai ---------- */
  /* Auksinė moneta su nata (piešinys, ne simbolis – visur atrodo vienodai) */
  var COIN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="11" fill="#F0A800" stroke="#7A4F00" stroke-width="2"/>' +
    '<circle cx="12" cy="12" r="8.2" fill="#FFD95E" stroke="#C98A00" stroke-width="1.2"/><path d="M10.4 15.4V7.6l5-1.4v7.6" fill="none" stroke="#5B3A00" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<circle cx="8.8" cy="15.6" r="2.1" fill="#5B3A00"/><circle cx="13.8" cy="14" r="2.1" fill="#5B3A00"/></svg>';
  var STACK = 3; // tiek monetų suskaičiuoji vienu žvilgsniu; daugiau – viena moneta ir skaičius
  function coin(cls) { return '<i class="coin' + (cls ? ' ' + cls : '') + '">' + COIN + '</i>'; }
  function coins(n, cls) { var h = ''; while (n-- > 0) h += coin(cls); return h; }
  HK.tokensHtml = function (n, cls) { // kaina ar uždarbis mygtuke
    return '<span class="tok' + (cls ? ' ' + cls : '') + '" title="Žetonai" aria-label="Žetonų: ' + n + '">' + (n ? coins(n) : '<em>0</em>') + '</span>';
  };
  /* Turimi žetonai – monetų krūvelė (kiek surinksi, tiek ir turi), o kai jų nėra – tuščias brūkšniuotas ratukas: 0 aiškiai skiriasi.
     fx.gain – tiek naujų monetų įkrenta, fx.back – tiek grįžta (žr. HK.coinBack), fx.lost – tiek išleistų ar atimtų iškrenta. */
  HK.tokenSlots = function (n, cls, fx) {
    var gain = Math.min(n, (fx && fx.gain) || 0), back = Math.min(n - gain, (fx && fx.back) || 0), lost = (fx && fx.lost) || 0, h;
    if (n > STACK) h = coin(gain ? 'fall' : '') + '<em' + (back ? ' class="back" data-n="' + n + '"' : gain || lost ? ' class="bump"' : '') + '>×' + n + '</em>';
    else h = coins(n - gain - back) + coins(gain, 'fall') + coins(back, 'back') + coins(Math.min(lost, STACK - n), 'spent') + (n ? '' : '<i class="hole"></i>');
    return '<span class="tok slots' + (cls ? ' ' + cls : '') + '" title="Žetonai" aria-label="Žetonų: ' + n + '">' + h + '</span>';
  };
  /* Žetonas gautas (n > 0): per visą ekraną nukrenta kelios monetos, viduryje – didelė su „+1“ (matyti ir nuslinkus žemyn).
     Žetonas atimtas (n < 0): ta pati didelė moneta su „−1“ nukrenta žemyn. */
  HK.coinFx = function (n) {
    var h = '', i, minus = n < 0, d = layer('coinfx', 1900);
    if (minus) d.className = 'minus';
    else for (i = 0; i < 8; i++) h += '<i style="left:' + (6 + i * 11.5 + Math.random() * 5).toFixed(1) + '%;animation-delay:' + (Math.random() * 0.4).toFixed(2) + 's">' + COIN + '</i>';
    d.innerHTML = h + '<b>' + COIN + '<span>' + (minus ? '−1' : '+1') + '</span></b>';
    HK.sfx(minus ? 'back' : 'coin');
  };
  /* Iššūkis irgi pataikė, tik kortelė atiteko kitam: jo moneta pakyla nuo žymos juostoje ir parskrenda pas žaidėją.
     list – [[kieno (žymos data-by), jo ženkliukas]…]; ko tuo metu ekrane nematyti, tą atstoja moneta prie užrašo „Žetonas grįžta“.
     late – pirma baigiasi kiti judesiai (ne ten padėtos kortelės skrydis, „+1“ už dainą). */
  var backT = null, FLY = 1100;
  function coinSpot(root, sels) { // kur guli (ar atsiras) moneta: pirmoje iš šių krūvelių, kurią dabar matyti
    for (var i = 0; i < sels.length; i++) {
      var el = HK.$(sels[i] + ' .tok', root), r = el && el.getBoundingClientRect(), d = el && el.firstChild.offsetWidth;
      var x = r && (HK.$('em', el) ? r.left + d / 2 : r.right - d / 2), y = r && r.top + r.height / 2, hit = d && document.elementFromPoint(x, y);
      if (hit && el.contains(hit)) return {x: x, y: y, d: d};
    }
    return null;
  }
  HK.coinBack = function (root, list, late) {
    var t = late ? 2400 : 1200;
    if (!list.length || HK.calm()) return;
    HK.$$('.bet', root).forEach(function (x) { x.classList.add('on'); }); // iki skrydžio moneta guli prie iššūkio, o žaidėjo krūvelėje atsiranda tik parskridusi
    HK.$$('.tok i.back', root).forEach(function (x) { x.style.animationDelay = t + FLY + 'ms'; });
    HK.$$('.tok em.back', root).forEach(function (x) { x.innerHTML = '×' + (x.getAttribute('data-n') - 1); });
    clearTimeout(backT);
    var land = function () { HK.$$('.tok em.back', root).forEach(function (x) { x.innerHTML = '×' + x.getAttribute('data-n'); }); };
    backT = setTimeout(function () {
      var fly = list.map(function (l) { return [coinSpot(root, ['.slot-mark[data-by="' + l[0] + '"]', '.tl-back']), coinSpot(root, [l[1], '.tl-back'])]; })
        .filter(function (f) { return f[0] && f[1] && (f[0].x !== f[1].x || f[0].y !== f[1].y); });
      if (!fly.length) { HK.$$('.bet', root).forEach(function (x) { x.classList.remove('on'); }); land(); return; } // nei žymos, nei žaidėjo nematyti (mažas ekranas) arba ekranas jau kitas
      var box = layer('coinback', FLY + 40);
      box.innerHTML = fly.map(function (f) { return '<i style="left:' + f[0].x + 'px;top:' + f[0].y + 'px;--dx:' + (f[1].x - f[0].x) + 'px;--dy:' + (f[1].y - f[0].y) + 'px">' + COIN + '</i>'; }).join('');
      fly.forEach(function (f, i) { var el = box.children[i], w = el.offsetWidth; el.style.setProperty('--a', f[0].d / w); el.style.setProperty('--b', f[1].d / w); }); // pakyla ir nusileidžia tokio dydžio, kokios ten monetos
      HK.$$('.bet', root).forEach(function (x) { x.classList.remove('on'); });
      backT = setTimeout(function () {
        HK.sfx('coin'); land();
        list.forEach(function (l) { var x = HK.$(l[1], root); if (x) x.classList.add('got'); });
      }, FLY);
    }, t);
  };
  /* Po atvertimo: ar daina atspėta (g – kas buvo įrašyta, gali būti null) ir mygtukas, kuris visada pasako, kas įvyks jį paspaudus –
     žetonas bus gautas arba atimtas. Taip iškart aišku, kaip atšaukti, jei paspausta netyčia. */
  HK.tlSaid = function (got, g) {
    if (!got && !g) return '';
    return '<span class="said ' + (got ? 'ok' : 'bad') + '">' + (got ? '✓ ' : '✗ ') + (g ? HK.saidHtml(g) : 'Daina atspėta') + (got ? ' <span class="earn">+1' + HK.tokensHtml(1, 'cost') + '</span>' : '') + '</span>';
  };
  HK.tlCoinBtn = function (got, act, text, cls) {
    return '<button type="button" class="btn gbtn' + (got ? ' take' : '') + (cls ? ' ' + cls : '') + '" data-act="' + act + '">' + (got ? 'Atimti žetoną' : text) +
      ' <span class="earn">' + (got ? '−1' : '+1') + HK.tokensHtml(1, 'cost') + '</span></button>';
  };
})(window.HK);
