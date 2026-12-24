/* Hitų kova – Laiko juostos kortelės ir žetonai: kaip jie atrodo ir juda.
 * Bendra vienam ekranui (modes.js), didžiajam ekranui (party-tl.js) ir telefonams (phone.js). Taisyklės – HK.TL faile modes.js.
 * Judesys – tik puošmena: žaidimo būsena pasikeičia iš karto ir jo nelaukia, o kur animacijos išjungtos, jų tiesiog nėra.
 * Rašoma be ?. ir ?? – kad veiktų ir senesnėse televizorių naršyklėse. */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;

  /* ---------- Kortelės ---------- */
  /* Metų juostelės spalva – pagal dešimtmetį: nuo šiltų (seniausios) iki vėsių (naujausios), todėl ir iš tolo matyti, kur kas juostoje */
  function era(y) { return ' e' + Math.max(6, Math.min(12, Math.floor(y / 10) - 190)); } // e6 – iki 1969 m., e7 – 1970–1979 … e12 – nuo 2020
  function longest(s) { return s.split(/[\s-]+/).reduce(function (m, w) { return Math.max(m, w.length + (w.match(/[mw]/gi) || []).length / 2); }, 1); } // m ir w – pusantros raidės pločio
  HK.tlCard = function (y, t, a, cls) { // kortelė juostoje; --w ir --v – ilgiausias pavadinimo ir atlikėjo žodis: siauroje kortelėje raidės mažėja tiek, kad jis nelūžtų
    return '<div class="tl-card' + era(y) + (cls ? ' ' + cls : '') + '" style="--w:' + longest(t) + ';--v:' + longest(a) + '"><b class="yr">' + y + '</b><h4>' + esc(t) + '</h4><p>' + esc(a) + '</p></div>';
  };
  HK.tlBack = function (on, act) { return '<div class="tm-back">' + HK.spinBtn(on, act) + '</div>'; }; // didžioji užversta: vinilas – grojimo mygtukas
  HK.tlFace = function (y, t, a, tag) { // didžioji atversta; y – null, kol metus dar reikia spėti (be muzikos matomas tik pavadinimas)
    return '<div class="tm-open' + (y ? era(y) : '') + '">' + (tag ? '<small class="tm-tag">' + tag + '</small>' : '') + '<b class="yr' + (y ? '">' + y : ' q">?') + '</b>' +
      '<h3' + (t.length > 20 || /[^\s-]{12}/.test(t) ? ' class="lg"' : '') + '>' + esc(t) + '</h3><p>' + esc(a) + '</p></div>'; // ilgas pavadinimas ar žodis – mažesnėmis raidėmis
  };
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
  HK.tlStill = function () { drop('tlfx'); }; // ekranas perpiešiamas – skrendanti kortelė nebereikalinga
  HK.fxStop = function () { drop('coinfx'); drop('tlfx'); }; // „Atgal“ ir kitas ekranas: kas dar juda, dingsta
  HK.tlDeal = function (root, line) { // nauja kortelė iš kaladės; line – ir kito žaidėjo juosta: kortelės išdėliojamos viena po kitos
    var m = HK.$('.tl-myst, .pj-mus', root);
    if (m) m.classList.add('deal');
    if (line) HK.$$('.tl > *', root).forEach(function (x, i) { x.style.animationDelay = Math.min(i, 16) * 30 + 'ms'; x.classList.add('deal'); });
  };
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
     root – jau nupieštas rezultatas, c – [metai, daina, atlikėjas]. Siaurame ekrane juosta stati ir ilga – ten užtenka žymų. */
  HK.tlMiss = function (root, c) {
    var tl = HK.$('.tl', root), a = HK.$('.tl .slot-mark.bad:not(.ch)', root), b = HK.$('.tl .slot-mark.ch.ok', root) || HK.$('.tl .slot-mark.right', root), d, r, q;
    if (!a || !b || HK.calm() || window.innerWidth < 900) return;
    r = a.getBoundingClientRect(); q = b.getBoundingClientRect();
    d = layer('tlfx', 2300);
    d.className = 'tl fit';
    d.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;--n:' + getComputedStyle(tl).getPropertyValue('--n') +
      ';--dx:' + Math.round(q.left + q.width / 2 - r.left - r.width / 2) + 'px;--dy:' + Math.round(q.top + q.height / 2 - r.top - r.height / 2) + 'px';
    d.innerHTML = HK.tlCard(c[0], c[1], c[2], 'flip');
    tl.classList.add('miss'); // žymos pasirodo, kai kortelė pajuda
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
     fx.gain – tiek naujų monetų įkrenta, fx.lost – tiek išleistų ar atimtų iškrenta. */
  HK.tokenSlots = function (n, cls, fx) {
    var gain = Math.min(n, (fx && fx.gain) || 0), lost = (fx && fx.lost) || 0, h;
    if (n > STACK) h = coin(gain ? 'fall' : '') + '<em' + (gain || lost ? ' class="bump"' : '') + '>×' + n + '</em>';
    else h = coins(n - gain) + coins(gain, 'fall') + coins(Math.min(lost, STACK - n), 'spent') + (n ? '' : '<i class="hole"></i>');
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
