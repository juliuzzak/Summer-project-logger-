/* Hitų kova – žaidėjų veikėjai: Lietuvos miško gyvūnai.
 * Piešiniai – img/gyvunai/*.webp („Microsoft Fluent Emoji“ 3D, MIT licencija – žr. img/gyvunai/LICENSE.txt).
 * Paveikslėliai, o ne emodži simboliai: visur atrodo vienodai, ir televizoriuje, kuris naujų emodži neturi.
 * Žaidėjas gauna gyvūną pagal vardą ir šiame įrenginyje jį išlaiko (HK.animalsOf); kovoje telefonais gyvūną skiria didysis ekranas.
 * Naujas gyvūnas: įdėk img/gyvunai/<k>.webp (kvadratinis, permatomu fonu) ir pridėk eilutę čia.
 */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  HK.ANIMALS = [
    {k: 'lape', n: 'Lapė'}, {k: 'vilkas', n: 'Vilkas'}, {k: 'lokys', n: 'Lokys'}, {k: 'kiskis', n: 'Kiškis'}, {k: 'briedis', n: 'Briedis'},
    {k: 'peleda', n: 'Pelėda'}, {k: 'sernas', n: 'Šernas'}, {k: 'ezys', n: 'Ežys'}, {k: 'vovere', n: 'Voverė'}, {k: 'bebras', n: 'Bebras'}
  ];
  HK.animal = function (k) {
    for (var i = 0; i < HK.ANIMALS.length; i++) if (HK.ANIMALS[i].k === k) return HK.ANIMALS[i];
    return null;
  };
  HK.animalImg = function (k) {
    var a = HK.animal(k);
    return a ? '<img src="img/gyvunai/' + a.k + '.webp" width="256" height="256" alt="" decoding="sync" draggable="false">' : '';
  };
  // iš anksto (visi – apie 50 KB), kad „Eilė: Ona“ ekrane gyvūnas būtų iš karto
  window.addEventListener('load', function () { HK.ANIMALS.forEach(function (a) { new Image().src = 'img/gyvunai/' + a.k + '.webp'; }); });
  /* gyvūno ženkliukas su žaidėjo spalvos apvadu; p – {animal, color} */
  HK.av = function (p, cls) {
    var a = p && HK.animal(p.animal);
    return a ? '<span class="av' + (cls ? ' ' + cls : '') + '" style="--pc:' + HK.esc(p.color || '') + '" title="' + a.n + '">' + HK.animalImg(a.k) + '</span>' : '';
  };

  /* Vietiniams žaidėjams gyvūnas priklauso nuo vardo ir įsimenamas šiame įrenginyje: Ona – visada lapė.
     Tame pačiame žaidime gyvūnai nesikartoja. */
  var KEY = 'gyvunai';
  function map() { var m = HK.store.get(KEY, {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; }
  function save(m) { // kad sąrašas neaugtų be galo – laikom paskutinius 40 vardų
    var ks = Object.keys(m);
    ks.slice(0, Math.max(0, ks.length - 40)).forEach(function (k) { delete m[k]; });
    HK.store.set(KEY, m);
  }
  HK.animalsOf = function (names) {
    var m = map(), used = {}, out = [], dirty = false;
    names.forEach(function (n, i) { var k = m[HK.norm(n)]; if (HK.animal(k) && !used[k]) { used[k] = 1; out[i] = k; } });
    names.forEach(function (n, i) {
      if (out[i]) return;
      var free = HK.shuffle(HK.ANIMALS.filter(function (a) { return !used[a.k]; }))[0] || HK.ANIMALS[i % HK.ANIMALS.length];
      out[i] = free.k; used[free.k] = 1;
      if (HK.norm(n) && !HK.animal(m[HK.norm(n)])) { m[HK.norm(n)] = free.k; dirty = true; }
    });
    if (dirty) save(m);
    return out;
  };
  HK.setAnimal = function (name, k) { var m = map(), n = HK.norm(name); if (!n || !HK.animal(k)) return; delete m[n]; m[n] = k; save(m); };
})(window.HK);
