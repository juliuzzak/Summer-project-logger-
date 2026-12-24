/* Hitų kova – foninė muzika laukiamajame ir Viktorinoje. Kambaryje ją valdo party.js (tune), viename ekrane – modes.js,
 * o kai suskamba daina, ją visada nutildo yt.js (startJob).
 * Jokių įrašų: natas čia pat sugroja naršyklė (WebAudio). Kūrinėlis – tai keturi akordai, bosas, melodija ir būgneliai, surašyti
 * šešioliktinėmis natomis (16 žingsnių takte). Garsas tylus, kad netrukdytų kalbėtis; išjungiama nustatymuose arba kartu su garsu.
 *   HK.music.play('lobby' | 'quiz' | '') – groti ('' – tyla), stop() – nutildyti, sync() – pasikeitė nustatymai */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  if (HK.settings.music === undefined) HK.settings.music = true;

  /* Natos – MIDI numeriais (60 – vidurinė do, +12 – oktava aukščiau). ch – akordai: [bosas, trys natos];
     mel – melodija: žingsnis → nata (4 taktai po 16 žingsnių); arp – kuri akordo nata skamba kiekviename žingsnyje (−1 – tyla) */
  var TUNES = {
    lobby: {bpm: 100, swing: 0.14, vol: 0.22, ch: [[48, 64, 67, 71], [45, 60, 64, 67], [50, 60, 65, 69], [43, 59, 65, 67]],
      bass: {0: 0, 6: 7, 10: 12, 14: 7}, stab: [4, 12], kick: [0, 8], hat: [2, 6, 10, 14], clap: [12],
      mel: {0: 76, 3: 79, 6: 81, 10: 79, 16: 76, 20: 74, 22: 72, 27: 74, 32: 69, 35: 72, 38: 74, 42: 77, 48: 76, 52: 74, 55: 71, 60: 67}},
    quiz: {bpm: 122, swing: 0, vol: 0.21, ch: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]],
      bass: {0: 0, 3: 0, 6: 0, 8: 0, 11: 0, 14: 12}, arp: [0, -1, 1, 2, -1, 1, 0, -1, 2, -1, 1, 2, -1, 1, 2, -1], kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], clap: [4, 12],
      mel: {64: 76, 70: 74, 76: 72, 80: 72, 86: 69, 96: 67, 102: 72, 108: 76, 112: 74, 118: 71, 124: 74}} // melodija – tik kas antrą ratą
  };
  var out = null, tune = null, want = '', timer = null, at = 0, step = 0, hiss = null;

  function freq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function note(c, to, m, t, len, type, vol) { // trumpa nata, kuri iškart ima tilti
    var o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq(m), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(to);
    o.start(t); o.stop(t + len + 0.03);
  }
  function kick(c, to, t) { // būgnas – greitai žemėjantis tonas
    var o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(to);
    o.start(t); o.stop(t + 0.22);
  }
  function noise(c, to, t, len, vol, from) { // lėkštelė, plojimas – trumpas šnypštimas
    if (!hiss || hiss.sampleRate !== c.sampleRate) {
      hiss = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate);
      for (var i = 0, d = hiss.getChannelData(0); i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = hiss; f.type = 'highpass'; f.frequency.value = from;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(to);
    s.start(t); s.stop(t + len + 0.02);
  }
  function has(list, k) { return !!list && list.indexOf(k) >= 0; }
  /* visos natos, kurios prasideda n-ajame žingsnyje */
  function playStep(c, to, T, n, t) {
    var k = n % 16, ch = T.ch[Math.floor(n / 16) % 4], root = ch[0], m = T.mel[n % 64], long = 60 / T.bpm;
    if (n % 128 >= 64 && T.mel[n % 128] != null) m = T.mel[n % 128];
    if (T.bass[k] != null) note(c, to, root + T.bass[k], t, long * 0.7, 'triangle', 0.5);
    if (has(T.stab, k)) ch.slice(1).forEach(function (x) { note(c, to, x, t, long * 0.55, 'triangle', 0.13); });
    if (T.arp && T.arp[k] >= 0) note(c, to, ch[1 + T.arp[k]] + 12, t, long * 0.4, 'triangle', 0.17);
    if (m != null) note(c, to, m, t, long * 0.9, 'sine', 0.24);
    if (has(T.kick, k)) kick(c, to, t);
    if (has(T.hat, k)) noise(c, to, t, 0.05, 0.12, 7000);
    if (has(T.clap, k)) noise(c, to, t, 0.13, 0.16, 1800);
  }
  /* Natos užrašomos truputį į priekį (0,5 s): laikmatis gali vėluoti, o grojimas – ne */
  function ahead() {
    var c = HK.audioCtx();
    if (!c || c.state !== 'running') return; // naršyklė garsą įjungia tik žmogui ką nors paspaudus
    if (at < c.currentTime) at = c.currentTime + 0.08;
    while (at < c.currentTime + (document.hidden ? 1.6 : 0.5)) {
      playStep(c, out, tune, step, at + (step % 2 ? tune.swing * 15 / tune.bpm : 0));
      at += 15 / tune.bpm; step++;
    }
  }
  function quiet() {
    clearInterval(timer); timer = null; tune = null;
    if (!out) return;
    var g = out, c = g.context;
    out = null;
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setValueAtTime(g.gain.value, c.currentTime);
    g.gain.linearRampToValueAtTime(0, c.currentTime + 0.35);
    setTimeout(function () { g.disconnect(); }, 2200);
  }
  function sync() {
    var T = HK.settings.sfx && HK.settings.music ? TUNES[want] : null, c;
    if (T === tune || (!T && !tune)) return;
    quiet();
    if (!T || !(c = HK.audioCtx())) return;
    tune = T; at = 0; step = 0;
    out = c.createGain();
    out.gain.setValueAtTime(0, c.currentTime);
    out.gain.linearRampToValueAtTime(T.vol, c.currentTime + 1);
    out.connect(c.destination);
    ahead();
    timer = setInterval(ahead, 120);
  }
  HK.music = {
    play: function (k) { want = k; sync(); },
    stop: function () { want = ''; sync(); },
    sync: sync,
    on: function () { return tune ? want : ''; },
    render: function (c, k, secs) { // į kitą garso kontekstą (patikrai)
      var T = TUNES[k], g = c.createGain();
      g.gain.value = T.vol; g.connect(c.destination);
      for (var n = 0; n * 15 / T.bpm < secs; n++) playStep(c, g, T, n, 0.01 + n * 15 / T.bpm + (n % 2 ? T.swing * 15 / T.bpm : 0));
    }
  };
})(window.HK);
