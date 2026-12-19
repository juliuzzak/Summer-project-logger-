/* Hitų kova – „YouTube“ grotuvas: dainos skamba čia pat žaidime, nereikia eiti į „YouTube“.
 * Veikia savame serveryje. claude.ai puslapis „YouTube“ neįleidžia, todėl ten visos šios funkcijos paslėptos.
 * Visam žaidimui – vienas grotuvas (#ytdock už #view ribų), todėl jo nereikia kurti iš naujo kiekvienai dainai.
 *   clip(daina, {start, dur, onplay, onend, onerr}) – paslėptas klipas spėjimui; onplay – kai daina TIKRAI skamba
 *   show(daina, {start})                            – matomas mini grotuvas dainai pažiūrėti ir pasiklausyti
 *   stop() – sustabdo klipą, close() – sustabdo viską ir paslepia grotuvą */
window.HK = window.HK || {};
(function (HK) {
  'use strict';
  var esc = HK.esc;
  var Y = HK.yt = {state: 'off'}; // off – dar nebandyta, loading – kraunama, ready – veikia, blocked – nepasiekiama
  var P = null, pReady = null, job = null, loop = null, loadedId = null;
  var apiWait = [], listeners = [];
  var bad = HK.store.get('ytbad', {}) || {}; // įrašai, kurių savininkas neleidžia įterpti

  Y.possible = function () { return Y.state === 'loading' || Y.state === 'ready'; };
  Y.onChange = function (fn) { listeners.push(fn); };
  function changed() { listeners.forEach(function (fn) { try { fn(Y.state); } catch (e) { /* */ } }); }

  /* ---------- API įkėlimas ---------- */
  Y.init = function () {
    if (Y.state !== 'off') return;
    // claude.ai rėmelis ir failas iš disko „YouTube“ neįleidžia; ?yt=0 išjungia ranka
    if (window.claude || location.protocol === 'file:' || /[?&]yt=0/.test(location.search)) { Y.state = 'blocked'; return; }
    Y.state = 'loading';
    var settled = false, timer = null;
    function done(ok) {
      if (settled) return;
      settled = true; clearTimeout(timer);
      Y.state = ok && window.YT && window.YT.Player ? 'ready' : 'blocked';
      apiWait.splice(0).forEach(function (w) { if (Y.state === 'ready') w[0](); else w[1](new Error('YouTube nepasiekiamas')); });
      changed();
    }
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prev === 'function') { try { prev(); } catch (e) { /* */ } }
      done(true);
    };
    timer = setTimeout(function () { done(false); }, 15000);
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  };
  function whenApi() {
    return new Promise(function (res, rej) {
      if (Y.state === 'ready') res();
      else if (Y.state === 'loading') apiWait.push([res, rej]);
      else rej(new Error('YouTube nepasiekiamas'));
    });
  }

  /* ---------- Grotuvo langelis ---------- */
  var MSG = {
    tap: 'Daina dar neprasidėjo. Jei vaizde matai ▶ – paspausk jį (kai kurios naršyklės, ypač „iPhone“, pirmą kartą to prašo). Jei rodoma reklama – palauk arba praleisk ją.',
    ad: '„YouTube“ rodo reklamą – palauk arba praleisk ją, daina prasidės po jos.'
  };
  function dock() {
    var d = document.getElementById('ytdock');
    if (d) return d;
    d = document.createElement('div');
    d.id = 'ytdock';
    d.setAttribute('aria-hidden', 'true');
    d.setAttribute('inert', '');
    d.innerHTML = '<div class="yt-bar"><span class="yt-title" id="yt-title"></span>' +
      '<button type="button" class="yt-b" id="yt-pp">Pauzė</button>' +
      '<button type="button" class="yt-b" id="yt-change">Kitas įrašas</button>' +
      '<button type="button" class="yt-b" id="yt-unblur">Rodyti vaizdą</button>' +
      '<button type="button" class="yt-b x" id="yt-close" aria-label="Uždaryti grotuvą">×</button></div>' +
      '<div class="yt-box"><div id="ytframe"></div></div><p class="yt-msg" id="yt-msg" hidden></p>';
    document.body.appendChild(d);
    HK.$('#yt-close', d).addEventListener('click', function () { Y.close(); });
    HK.$('#yt-unblur', d).addEventListener('click', function () { d.classList.remove('blur'); });
    HK.$('#yt-change', d).addEventListener('click', function () { if (d.song) Y.edit(d.song); });
    HK.$('#yt-pp', d).addEventListener('click', function () {
      if (!P || !P.getPlayerState) return;
      if (P.getPlayerState() === 1) P.pauseVideo(); else P.playVideo();
    });
    return d;
  }
  function setDock(mode, song, msg) {
    var d = dock();
    d.className = mode ? 'on ' + mode : '';
    d.song = song || null;
    d.setAttribute('aria-hidden', mode ? 'false' : 'true');
    if (mode) d.removeAttribute('inert'); else d.setAttribute('inert', '');
    HK.$('#yt-title', d).textContent = song && /show/.test(mode) ? '„' + song.t + '“ – ' + song.a : '';
    var m = HK.$('#yt-msg', d);
    m.textContent = msg || ''; m.hidden = !msg;
    document.body.classList.toggle('yt-open', !!mode);
    // jei žmogus spaudė vaizdą, fokusas liko „YouTube“ rėmelyje – grąžinam jį žaidimui, kad veiktų klaviatūra ir pultas
    if (!mode && d.contains(document.activeElement)) {
      try { document.activeElement.blur(); } catch (e) { /* */ }
      HK.focus(HK.view(), {preventScroll: true});
    }
  }
  function ppLabel() {
    var b = document.getElementById('yt-pp');
    if (b && P && P.getPlayerState) b.textContent = P.getPlayerState() === 1 ? 'Pauzė' : 'Groti';
  }

  function ensurePlayer() {
    if (pReady) return pReady;
    pReady = whenApi().then(function () {
      dock();
      return new Promise(function (res, rej) {
        var t = setTimeout(function () { rej(new Error('Grotuvas neatsako')); }, 15000);
        P = new window.YT.Player('ytframe', {
          width: '100%', height: '100%',
          playerVars: {playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, disablekb: 1, origin: location.origin},
          events: {
            onReady: function () { clearTimeout(t); res(P); },
            onStateChange: function (e) {
              if (job && job.phase === 'wait' && e && e.data === 1) job.playEvt = true;
              if (job) tick();
              ppLabel();
            },
            onError: function (e) { onErr(e ? e.data : 0); }
          }
        });
      });
    });
    pReady.catch(function () { pReady = null; P = null; });
    return pReady;
  }
  Y.warm = function () { if (Y.possible()) ensurePlayer().catch(function () { /* parodysim, kai prireiks */ }); };

  /* ---------- Įrašai ---------- */
  function override(s) { var o = HK.store.get('yt.' + s.id, null); return o && o.v ? o : null; }
  Y.ids = function (s) {
    var out = [], o = override(s);
    if (o) out.push(o.v);
    (s.yt || []).forEach(function (v) { if (out.indexOf(v) < 0 && !bad[v]) out.push(v); });
    return out;
  };
  Y.songs = function (packs) { return HK.pool(packs).filter(function (s) { return Y.ids(s).length > 0; }); };
  /* Nuo kur groti klipą: žmogaus nurodytas laikas ar dainos „ys“ (tiksliai ten), o kitaip – atsitiktinė vieta tarp 35 ir 75 s
     (ten jau skamba daina, ne įžanga). Vis kita vieta – kad ta pati daina nebūtų atpažįstama iš to paties gabalėlio. */
  Y.clipStart = function (s, kind) {
    var o = override(s), base = o && o.s != null ? o.s : s.ys;
    if (base != null) return kind === 'quick' ? base + Math.floor(Math.random() * 10) : base;
    return 35 + Math.floor(Math.random() * 40);
  };
  Y.parse = function (txt) {
    txt = String(txt || '').trim();
    var id = null, m;
    if (/^[A-Za-z0-9_-]{11}$/.test(txt)) id = txt;
    else if ((m = txt.match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/))) id = m[1];
    if (!id) return null;
    var t = txt.match(/[?&#](?:t|start)=(\d+(?:\.\d+)?s?|(?:\d+h)?(?:\d+m)?(?:\d+s)?)(?:&|$|#)/), sec = null;
    if (t && t[1]) {
      if (/^\d+(\.\d+)?s?$/.test(t[1])) sec = Math.floor(parseFloat(t[1]));
      else {
        var h = /(\d+)h/.exec(t[1]), mi = /(\d+)m/.exec(t[1]), se = /(\d+)s/.exec(t[1]);
        sec = (h ? +h[1] * 3600 : 0) + (mi ? +mi[1] * 60 : 0) + (se ? +se[1] : 0);
      }
    }
    return {v: id, s: sec};
  };

  /* ---------- Darbai: klipas arba klausymas ---------- */
  function startJob(j) {
    var old = job;
    if (old) { job = null; if (old.onend) old.onend('stop'); }
    job = j;
    j.ids = Y.ids(j.song); j.idx = 0;
    if (!j.ids.length) { setTimeout(function () { fail(j, 'Šiai dainai nėra vaizdo įrašo.'); }, 0); return; }
    ensurePlayer().then(function () { if (job === j) go(j); }, function () { if (job === j) fail(j, 'Nepavyko įjungti „YouTube“ grotuvo.'); });
    if (!loop) loop = setInterval(tick, 100);
  }
  function go(j) {
    var v = j.ids[j.idx];
    j.asked = Date.now(); j.phase = 'wait'; j.playEvt = false; j.help = null; j.lastT = -1;
    try {
      if (P.isMuted && P.isMuted()) P.unMute();
      if (loadedId === v) {
        if (P.getPlayerState() === 1) P.pauseVideo();
        P.seekTo(j.start || 0, true); P.playVideo();
      } else {
        loadedId = v;
        P.loadVideoById({videoId: v, startSeconds: j.start || 0});
      }
    } catch (e) { fail(j, 'Grotuvas neatsako.'); }
  }
  function elapsed(j) { return j.acc + (j.run ? (Date.now() - j.t0) / 1000 : 0); }
  function tick() {
    var j = job;
    if (!j) { if (loop) { clearInterval(loop); loop = null; } return; }
    if (j.kind !== 'clip' || !P || !P.getPlayerState || j.phase === 'done') return;
    var s = P.getPlayerState(), t = P.getCurrentTime ? (P.getCurrentTime() || 0) : 0, n = Date.now();
    if (j.phase === 'wait') {
      // daina skamba, kai grotuvas sako „groja“ ir laikas jau ties mūsų pradžia (o ne reklama nuo nulio)
      var near = t >= (j.start || 0) - 1.5;
      var moving = j.lastT >= 0 && t !== j.lastT;
      j.lastT = t;
      if (s === 1 && near && (j.playEvt || (moving && n - j.asked > 700))) {
        j.phase = 'play'; j.run = true; j.t0 = n; j.acc = 0;
        if (j.help) { j.help = null; setDock(''); }
        if (j.onplay) j.onplay();
        return;
      }
      var waited = n - j.asked;
      if (s === 0 && !j.restarted && waited > 300) { // įrašas trumpesnis nei klipo pradžia – grojam nuo pradžios
        j.restarted = true; j.start = 0; j.asked = n; j.playEvt = false;
        try { P.seekTo(0, true); P.playVideo(); } catch (e) { /* */ }
        return;
      }
      if (s === 1 && !near && waited > 1500) help(j, 'ad');
      else if (waited > 4500 && !j.help) help(j, 'tap');
      return;
    }
    if (s === 1 && !j.run) { j.run = true; j.t0 = n; } // po buferizavimo – skaičiuojam toliau
    else if (s !== 1 && j.run) { j.run = false; j.acc += (n - j.t0) / 1000; }
    if (s === 0 || elapsed(j) >= j.dur) {
      j.phase = 'done';
      try { P.pauseVideo(); } catch (e) { /* */ }
      end(j, 'end');
    }
  }
  function help(j, kind) {
    if (j.help === kind) return;
    j.help = kind;
    setDock('help' + (kind === 'tap' ? ' blur' : ''), null, MSG[kind]);
  }
  function end(j, why) {
    if (job !== j) return;
    job = null;
    if (j.kind === 'clip' && j.help) setDock('');
    if (j.onend) j.onend(why);
  }
  function fail(j, msg) {
    if (job !== j) return;
    job = null; loadedId = null;
    if (j.kind === 'show') { setDock('show fail', j.song, msg + ' Spausk „Kitas įrašas“ ir įklijuok tinkamo įrašo nuorodą.'); return; }
    if (j.help) setDock('');
    if (j.onerr) j.onerr(msg); else if (j.onend) j.onend('error');
  }
  function onErr(code) {
    var j = job;
    loadedId = null;
    if (!j) return;
    var v = j.ids[j.idx];
    if (code === 153) { fail(j, 'Svetainė nesiunčia „Referer“ antraštės, todėl „YouTube“ negroja (žr. diegimo instrukciją: Referrer-Policy).'); return; }
    if (code === 100 || code === 101 || code === 150) { bad[v] = 1; HK.store.set('ytbad', bad); }
    j.idx++;
    if (j.idx < j.ids.length) go(j);
    else fail(j, code === 101 || code === 150 ? 'Šio įrašo savininkas neleidžia jo groti kitose svetainėse.' : 'Šio vaizdo įrašo paleisti nepavyko.');
  }

  Y.clip = function (s, o) {
    o = o || {};
    var d = document.getElementById('ytdock');
    if (d && /show/.test(d.className)) setDock(''); // klausymo langelis užsidaro, kai prasideda spėjimas
    startJob({kind: 'clip', song: s, start: o.start || 0, dur: o.dur || 5, acc: 0, run: false,
      onplay: o.onplay, onend: o.onend, onerr: o.onerr});
  };
  Y.show = function (s, o) {
    if (!s) return;
    o = o || {};
    var st = o.start != null ? o.start : (override(s) && override(s).s != null ? override(s).s : 0);
    startJob({kind: 'show', song: s, start: st});
    setDock('show', s, '');
  };
  Y.busy = function () { return !!job && job.kind === 'clip'; };
  Y.elapsed = function () { return job && job.kind === 'clip' && job.phase === 'play' ? elapsed(job) : 0; };
  Y.stop = function () {
    if (!job || job.kind !== 'clip') return;
    try { if (P && P.pauseVideo) P.pauseVideo(); } catch (e) { /* */ }
    end(job, 'stop');
  };
  Y.close = function () {
    if (job) end(job, 'stop');
    try { if (P && P.pauseVideo && loadedId) P.pauseVideo(); } catch (e) { /* */ }
    if (document.getElementById('ytdock')) setDock('');
  };

  /* ---------- Įrašo keitimas (jei daina negroja arba groja ne ta) ---------- */
  Y.edit = function (s) {
    var o = override(s);
    var cur = o ? 'https://youtu.be/' + o.v + (o.s ? '?t=' + o.s : '') : '';
    HK.modal('<h3>„' + esc(s.t) + '“ – vaizdo įrašas</h3>' +
      '<p class="f-note">Jei daina negroja arba groja ne ta, susirask tinkamą įrašą „YouTube“ ir įklijuok jo nuorodą. ' +
      'Jei nuorodoje yra laikas (pvz., <b>?t=45</b>), spėjimo klipai prasidės nuo ten.</p>' +
      '<label class="f-lab" for="yt-in">Nuoroda arba vaizdo įrašo ID</label>' +
      '<input id="yt-in" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://youtu.be/…" value="' + esc(cur) + '">' +
      '<p class="f-note"><a href="' + HK.ytUrl(s) + '" target="_blank" rel="noopener">Ieškoti „YouTube“ (atsidarys naujame lange)</a></p>' +
      '<div class="row"><button class="btn" data-close>Atšaukti</button>' + (o ? '<button class="btn ghost" id="yt-reset">Atkurti numatytą</button>' : '') +
      '<button class="btn pri" id="yt-ok">Išsaugoti</button></div>');
    HK.$('#yt-ok').addEventListener('click', function () {
      var r = Y.parse(HK.$('#yt-in').value);
      if (!r) { HK.toast('Neatpažinau nuorodos – įklijuok „YouTube“ adresą'); return; }
      delete bad[r.v]; HK.store.set('ytbad', bad);
      HK.store.set('yt.' + s.id, r);
      if (HK.modalClose) HK.modalClose();
      HK.toast('Išsaugota');
      Y.show(s);
    });
    var rs = HK.$('#yt-reset');
    if (rs) rs.addEventListener('click', function () {
      HK.store.set('yt.' + s.id, null);
      (s.yt || []).forEach(function (v) { delete bad[v]; });
      HK.store.set('ytbad', bad);
      if (HK.modalClose) HK.modalClose();
      HK.toast('Grąžintas numatytas įrašas');
      Y.show(s);
    });
  };

  /* „Klausyti“ mygtukas po dainos; be „YouTube“ – kaip anksčiau, nuorodos */
  HK.listenHtml = function (s) {
    if (Y.possible() && Y.ids(s).length) return '<p class="links"><button type="button" class="btn" data-yt="' + esc(s.id) + '">▶ Klausyti dainos</button></p>';
    return '<p class="links"><a href="' + HK.ytUrl(s) + '" target="_blank" rel="noopener">Klausyti „YouTube“</a>' +
      '<a href="' + HK.spUrl(s) + '" target="_blank" rel="noopener">„Spotify“</a></p>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-yt]') : null;
    if (!b) return;
    e.preventDefault();
    var s = HK.byId[b.getAttribute('data-yt')];
    if (s) Y.show(s);
  });

  /* „YouTube“ žaidimai (patys žaidimai – audio.js ir modes.js, nes jie bendri su „Mano muzika“) */
  HK.YT_MODES = {
    'y-short': {name: 'Trumpiausias klipas', short: 'Skamba tikra daina: 1 → 2 → 4 → 7 → 11 → 16 s. Kuo trumpesnio klipo prireikė, tuo daugiau taškų.',
      team: 'players', opts: ['rounds', 'packs'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5, packs: []}},
    'y-quick': {name: 'Greitas raundas', short: 'Skamba daina – rink vieną iš 4 variantų. Kuo greičiau atsakai, tuo daugiau taškų.',
      team: 'players', opts: ['rounds', 'time', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Dainų kiekvienam', times: [10, 15, 20], def: {rounds: 10, time: 15, packs: []}},
    'y-duel': {name: 'Muzikinė dvikova', short: 'Du žaidėjai prie vieno ekrano. Skamba daina – kas pirmas paspaus teisingą pavadinimą.',
      team: 'duel', opts: ['rounds', 'time', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Dainų', times: [10, 15, 20], def: {rounds: 10, time: 15, packs: []}}
  };
})(window.HK);
