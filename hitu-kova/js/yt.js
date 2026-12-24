/* Hitų kova – „YouTube“ grotuvas: dainos skamba čia pat žaidime, nereikia eiti į „YouTube“.
 * Veikia savame serveryje. claude.ai puslapis „YouTube“ neįleidžia, todėl ten visos šios funkcijos paslėptos.
 * Visam žaidimui – vienas grotuvas (#ytdock už #view ribų), todėl jo nereikia kurti iš naujo kiekvienai dainai.
 * Vaizdo nerodom: girdisi tik garsas, o ekrane sukasi plokštelė.
 *   clip(daina, {start, dur, onplay, onend, onerr}) – paslėptas klipas spėjimui; onplay – kai daina TIKRAI skamba
 *   show(daina, {start})                            – grotuvas be vaizdo: plokštelė, laiko juosta, pauzė
 *   stop() – sustabdo klipą, close() – sustabdo viską ir paslepia grotuvą, hold(true/false) – pristabdo klipą ir tęsia nuo tos pačios vietos */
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

  /* ---------- Grotuvas be vaizdo ----------
   * Dainos klausomasi su besisukančia plokštele, o tikras „YouTube“ grotuvas stovi už ekrano ribų (ne display:none –
   * tada naršyklės jo neįkelia ir negroja). Jis parodomas tik tada, kai be jo neišeina: naršyklė prašo paspausti ▶
   * (dažniausiai „iPhone“, tik pirmą kartą) arba rodoma reklama, kurią galima praleisti. Mygtukas „Vaizdas“ parodo jį ir ranka. */
  var MSG = {
    tap: 'Daina neprasideda? Paspausk ▶ vaizde. Jei rodoma reklama – palauk arba praleisk.',
    ad: 'Reklama – palauk arba praleisk, daina prasidės po jos.'
  };
  function dock() {
    var d = document.getElementById('ytdock');
    if (d) return d;
    d = document.createElement('div');
    d.id = 'ytdock';
    d.setAttribute('aria-hidden', 'true');
    d.setAttribute('inert', '');
    d.innerHTML = '<div class="yt-now">' + HK.vinyl(false) +
      '<div class="yt-info"><p class="yt-title" id="yt-title"></p><p class="yt-art" id="yt-art"></p>' +
      '<div class="yt-prog" id="yt-prog"><i id="yt-fill"></i></div>' +
      '<div class="yt-row"><span class="yt-time" id="yt-time">0:00</span><div class="eqz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div></div>' +
      '<div class="yt-ctl"><button type="button" class="playbtn pz" id="yt-pp" aria-label="Groti"><span></span></button>' +
      '<button type="button" class="yt-b" id="yt-vid" aria-pressed="false">Vaizdas</button>' +
      '<button type="button" class="yt-b" id="yt-change" title="Groja ne ta daina? Įklijuok kitą „YouTube“ nuorodą">Kitas įrašas</button></div>' +
      '<button type="button" class="yt-b x" id="yt-close" aria-label="Uždaryti grotuvą">×</button></div>' +
      '<div class="yt-bar"><button type="button" class="yt-b" id="yt-unblur">Rodyti vaizdą</button>' +
      '<button type="button" class="yt-b x" id="yt-close2" aria-label="Uždaryti grotuvą">×</button></div>' +
      '<p class="yt-msg" id="yt-msg" hidden></p><div class="yt-box"><div id="ytframe"></div></div>';
    document.body.appendChild(d);
    // aukštis keičiasi nuo pavadinimo, pranešimo, rodomo vaizdo, šrifto dydžio (A+) ir ekrano pasukimo
    if (window.ResizeObserver) new window.ResizeObserver(function () { pad(); }).observe(d);
    window.addEventListener('resize', pad);
    HK.$('#yt-close', d).addEventListener('click', function () { Y.close(); });
    HK.$('#yt-close2', d).addEventListener('click', function () { Y.close(); });
    HK.$('#yt-unblur', d).addEventListener('click', function () { d.classList.remove('blur'); });
    HK.$('#yt-change', d).addEventListener('click', function () { if (d.song) Y.edit(d.song); });
    HK.$('#yt-vid', d).addEventListener('click', function () {
      var on = !d.classList.contains('vid');
      if (on) d.classList.add('vid'); else d.classList.remove('vid');
      this.setAttribute('aria-pressed', on ? 'true' : 'false');
      pad();
    });
    HK.$('#yt-pp', d).addEventListener('click', function () {
      if (!P || !P.getPlayerState) return;
      if (P.getPlayerState() === 1) P.pauseVideo(); else P.playVideo();
    });
    HK.$('#yt-prog', d).addEventListener('click', function (e) { // spustelėjus juostą – peršokam į tą dainos vietą
      var r = this.getBoundingClientRect(), dur = P && P.getDuration ? P.getDuration() || 0 : 0;
      if (!dur || !r.width || !P.seekTo) return;
      P.seekTo(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur, true);
      if (job && job.kind === 'show') job.lastT = -1;
    });
    return d;
  }
  /* Grotuvas uždengia ekrano apačią. Pamatuojam, kiek jis užima, ir tą skaičių atiduodam CSS (--dockh):
     puslapio gale paliekam tiek pat tuščios vietos, o per scroll-padding naršyklei pasakom, kad ta juosta – „ne ekranas“,
     todėl fokusuoti mygtukai (klaviatūra, TV pultas) atsiduria virš grotuvo, o ne po juo. */
  var padH = -1;
  function pad() {
    var d = document.getElementById('ytdock'), root = document.documentElement;
    var on = !!d && / on /.test(' ' + d.className + ' ');
    var h = on ? Math.max(0, Math.ceil(window.innerHeight - d.getBoundingClientRect().top) + 8) : 0;
    if (h === padH) return;
    padH = h;
    if (h) { root.style.setProperty('--dockh', h + 'px'); root.style.scrollPaddingBottom = h + 'px'; }
    else { root.style.removeProperty('--dockh'); root.style.scrollPaddingBottom = ''; }
  }
  /* ką tik paspaustas mygtukas (pvz., „Klausyti dainos“ šalia „Toliau“) neturi likti po atsidariusiu grotuvu */
  function keep(el) {
    var v = HK.view();
    if (!el || !v || !v.contains(el) || padH <= 0) return;
    var over = el.getBoundingClientRect().bottom - (window.innerHeight - padH);
    if (over > 0) window.scrollBy(0, Math.ceil(over) + 8);
  }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  /* plokštelė sukasi ir stulpeliai šokinėja tik tada, kai daina tikrai groja;
     klases keičiam tik pasikeitus būsenai – kad silpna televizoriaus naršyklė be reikalo neperskaičiuotų stilių */
  var uiPlaying = null, uiTime = '';
  function nowUi(playing, t, dur) {
    var d = document.getElementById('ytdock');
    if (!d) return;
    var b = HK.$('#yt-pp', d), f = HK.$('#yt-fill', d), tm = HK.$('#yt-time', d);
    if (playing !== uiPlaying) {
      uiPlaying = playing;
      [HK.$('.vin', d), HK.$('.eqz', d), b].forEach(function (el) { if (el) { if (playing) el.classList.add('on'); else el.classList.remove('on'); } });
      if (b) b.setAttribute('aria-label', playing ? 'Pauzė' : 'Groti');
    }
    if (f) f.style.width = (dur > 0 ? Math.min(100, t / dur * 100) : 0) + '%';
    var txt = fmt(t) + (dur > 0 ? ' / ' + fmt(dur) : '');
    if (tm && txt !== uiTime) { uiTime = txt; tm.textContent = txt; }
  }
  function setDock(mode, song, msg) {
    var d = dock();
    d.className = mode ? 'on ' + mode : '';
    d.song = song || null;
    d.setAttribute('aria-hidden', mode ? 'false' : 'true');
    if (mode) d.removeAttribute('inert'); else d.setAttribute('inert', '');
    var show = /show/.test(mode || '');
    HK.$('#yt-title', d).textContent = song && show ? '„' + song.t + '“' : '';
    HK.$('#yt-art', d).textContent = song && show ? song.a : '';
    HK.$('#yt-vid', d).setAttribute('aria-pressed', 'false');
    var m = HK.$('#yt-msg', d);
    m.textContent = msg || ''; m.hidden = !msg;
    document.body.classList.toggle('yt-open', !!mode);
    pad();
    // jei žmogus spaudė vaizdą, fokusas liko „YouTube“ rėmelyje – grąžinam jį žaidimui, kad veiktų klaviatūra ir pultas
    if (!mode && d.contains(document.activeElement)) {
      try { document.activeElement.blur(); } catch (e) { /* */ }
      HK.focus(HK.view(), {preventScroll: true});
    }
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
  /* Hitas – daina, kurią atpažįsta beveik visi: žiūrėta bent milijoną kartų (pv – tūkstančiais), visiems žinoma (d:1)
     arba gerai žinoma (d:2) ir žiūrėta bent 300 tūkst. kartų (seni hitai „YouTube“ turi mažiau peržiūrų nei nauji). */
  HK.isHit = function (s) { var v = s.pv || 0; return s.d === 1 || v >= 1000 || (s.d === 2 && v >= 300); };
  /* Hitai iš sąrašo; jei jų mažiau nei reikia (pvz. pasirinktos tik kalėdinės), pridedamos daugiausiai žiūrėtos kitos dainos */
  Y.hits = function (list, need) {
    var hits = list.filter(HK.isHit);
    if (hits.length >= need) return hits;
    return hits.concat(list.filter(function (s) { return !HK.isHit(s); })
      .sort(function (a, b) { return (b.pv || 0) - (a.pv || 0); }).slice(0, need - hits.length));
  };
  /* Nuoroda tiesiai į pasirinktą dainos įrašą (žmogaus įklijuotą arba geriausią iš duomenų bazės);
     paieška – tik jei dainai įrašo dar nėra */
  HK.ytWatch = function (s) {
    var o = override(s), v = Y.ids(s)[0];
    if (!v) return HK.ytUrl(s);
    return 'https://www.youtube.com/watch?v=' + v + (o && o.v === v && o.s ? '&t=' + o.s + 's' : '');
  };
  /* Nuo kur groti klipą: žmogaus nurodytas laikas ar dainos „ys“ (tiksliai ten), o kitaip – atsitiktinė vieta tarp 35 ir 75 s
     (ten jau skamba daina, ne įžanga). Vis kita vieta – kad ta pati daina nebūtų atpažįstama iš to paties gabalėlio.
     kind 'hook' („Dainos gabalėlis“) – visada ta pati vieta prie priedainio (yh), nes iš pusės sekundės atpažįstamas tik priedainis. */
  Y.clipStart = function (s, kind) {
    var o = override(s);
    if (HK.settings.fromStart) return o && o.s != null ? o.s : 0; // „Nuo pirmos natos“ (savo įrašo pradžią žaidėjas parinko pats)
    var base = o && o.s != null ? o.s : s.ys;
    if (kind === 'hook') return base != null ? base : s.yh != null ? s.yh : 45;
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
    HK.music.stop(); // daina ir foninė muzika kartu neskamba
    j.ids = Y.ids(j.song); j.idx = 0;
    if (!j.ids.length) { setTimeout(function () { fail(j, 'Šiai dainai nėra vaizdo įrašo.'); }, 0); return; }
    ensurePlayer().then(function () { if (job === j) go(j); }, function () { if (job === j) fail(j, 'Nepavyko įjungti „YouTube“ grotuvo.'); });
    if (!loop) loop = setInterval(tick, 50); // kas 50 ms – kad pusės sekundės klipas nenusitęstų
  }
  function go(j) {
    if (j.held) return; // pauzė – paleis hold(false)
    var v = j.ids[j.idx];
    j.asked = Date.now(); j.phase = 'wait'; j.playEvt = false; j.lastT = -1; j.heard = false; j.moved = 0;
    if (j.kind === 'show' && j.help) setDock('show', j.song, ''); // kitas įrašas – vaizdą vėl slepiam
    j.help = null;
    try {
      if (P.isMuted && P.isMuted()) P.unMute();
      if (j.go && loadedId && j.ids.indexOf(loadedId) >= 0 && P.getPlayerState() > 0) { // ta pati daina dar skamba (ar sustabdyta) – groja toliau nuo tos pačios vietos
        j.idx = j.ids.indexOf(loadedId); j.go = false;
        if (P.getPlayerState() === 2) P.playVideo();
        return;
      }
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
  /* Klausymas: rodom, kiek pagrota, ir stebim, ar daina tikrai skamba. Laikas eina pirmyn – skamba.
     Jei po kelių sekundžių vis dar tylu arba laikas stovi, nors grotuvas sako „groja“ (taip būna per reklamą),
     parodom tikrą grotuvą: ten galima paspausti ▶ arba praleisti reklamą. Kai daina pasigirsta – vėl slepiam. */
  function showTick(j) {
    if (!P || !P.getPlayerState || !j.asked) return;
    var s = P.getPlayerState(), t = P.getCurrentTime ? (P.getCurrentTime() || 0) : 0, n = Date.now();
    var dt = t - j.lastT;
    if (s === 1 && j.lastT >= 0 && dt > 0.02 && dt < 3) { j.moved = n; j.heard = true; } // tikrinama kas 50 ms
    j.lastT = t;
    nowUi(s === 1, t, P.getDuration ? P.getDuration() || 0 : 0);
    if (j.help) {
      if (n - j.moved < 800 && j.moved > j.helpAt) { j.help = null; setDock('show', j.song, ''); }
      return;
    }
    if (!j.heard && n - j.asked > (s === 3 ? 9000 : 4500)) showHelp(j, s === 1 ? 'ad' : 'tap');
    else if (j.heard && s === 1 && n - j.moved > 4000) showHelp(j, 'ad');
  }
  function showHelp(j, kind) {
    j.help = kind; j.helpAt = Date.now();
    setDock('show help', j.song, MSG[kind]);
  }
  function tick() {
    var j = job;
    if (!j) { if (loop) { clearInterval(loop); loop = null; } return; }
    if (j.kind === 'show') { showTick(j); return; }
    if (j.kind !== 'clip' || !P || !P.getPlayerState || j.phase === 'done') return;
    if (j.held) { if (P.getPlayerState() === 1) { try { P.pauseVideo(); } catch (e) { /* */ } } return; } // įrašas, kuris kraunasi per pauzę, irgi laukia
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
    if (j.kind === 'show') { setDock('show fail', j.song, msg + ' Spausk „Kitas įrašas“ ir įklijuok tinkamo įrašo nuorodą.'); nowUi(false, 0, 0); return; }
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
  Y.show = function (s, o) { // o.go – jei ta daina jau skamba, tęsti ją, o ne pradėti iš naujo
    if (!s) return;
    o = o || {};
    var st = o.start != null ? o.start : (override(s) && override(s).s != null ? override(s).s : 0);
    startJob({kind: 'show', song: s, start: st, go: !!o.go});
    setDock('show', s, '');
    nowUi(false, st, 0);
    keep(o.from || document.activeElement); // „iPhone“ Safari paspausto mygtuko nefokusuoja, todėl pirmiausia – o.from
  };
  Y.busy = function () { return !!job && job.kind === 'clip'; };
  Y.on = function () { return !!job && !job.held; }; // daina skamba arba tuoj suskambės
  Y.elapsed = function () { return job && job.kind === 'clip' && job.phase === 'play' ? elapsed(job) : 0; };
  Y.hold = function (on) { // žaidimo pauzė
    var j = job;
    if (!j || j.kind !== 'clip' || !!j.held === !!on) return;
    if (j.run) { j.run = false; j.acc += (Date.now() - j.t0) / 1000; }
    j.held = !!on;
    if (on) { try { if (P && P.pauseVideo) P.pauseVideo(); } catch (e) { /* */ } return; }
    if (!j.asked || !loadedId) { ensurePlayer().then(function () { if (job === j && (!j.asked || !loadedId)) go(j); }, function () { /* klaidą praneš startJob */ }); return; }
    j.asked = Date.now(); j.lastT = -1;
    try { P.playVideo(); } catch (e) { /* */ }
  };
  Y.stop = function () {
    var j = job;
    if (!j || j.kind !== 'clip') return;
    j.phase = 'done'; // jei klipas baigiasi tą pačią akimirką, grotuvo žinia „sustojau“ jo antrą kartą neužbaigs
    try { if (P && P.pauseVideo) P.pauseVideo(); } catch (e) { /* */ }
    end(j, 'stop');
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
    return '<p class="links"><a href="' + HK.ytWatch(s) + '" target="_blank" rel="noopener">Klausyti „YouTube“</a>' +
      '<a href="' + HK.spUrl(s) + '" target="_blank" rel="noopener">„Spotify“</a></p>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-yt]') : null;
    if (!b) return;
    e.preventDefault();
    var s = HK.byId[b.getAttribute('data-yt')];
    if (s) Y.show(s, {from: b});
  });

  /* „YouTube“ žaidimai (patys žaidimai – audio.js ir modes.js, nes jie bendri su „Mano muzika“) */
  HK.YT_MODES = {
    // home: true – rodomas pagrindiniame meniu (vietoj Viktorinos), o ne „Klausyk ir spėk“ sąraše
    'y-short': {name: 'Dainos gabalėlis', short: 'Atpažink iš pusės sekundės',
      team: 'players', opts: ['rounds', 'packs'], rounds: [3, 5, 10], roundsLabel: 'Dainų kiekvienam', def: {rounds: 5, packs: []}, home: true},
    'y-quick': {name: 'Greitas raundas', short: 'Rink iš keturių',
      team: 'players', opts: ['rounds', 'time', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Dainų kiekvienam', times: [10, 15, 20], def: {rounds: 10, time: 15, packs: []}},
    'y-duel': {name: 'Muzikinė dvikova', short: 'Du žaidėjai, viena daina',
      team: 'duel', opts: ['rounds', 'packs'], rounds: [5, 10, 15], roundsLabel: 'Dainų', def: {rounds: 10, packs: []}}
  };
})(window.HK);
