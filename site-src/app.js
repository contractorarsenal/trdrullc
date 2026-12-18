(function () {
  var doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var store = {
    get: function (s, k) { try { return window[s].getItem(k); } catch (e) { return null; } },
    set: function (s, k, v) { try { window[s].setItem(k, v); } catch (e) {} }
  };

  /* ── Conversion events: one push per action to dataLayer (GTM / GA4) and Cloudflare Zaraz when present ── */
  window.dataLayer = window.dataLayer || [];
  function track(name, props) {
    var data = props || {};
    window.dataLayer.push(Object.assign({ event: name }, data));
    if (window.zaraz && window.zaraz.track) window.zaraz.track(name, data);
  }
  var lastCheckout = {};
  document.addEventListener('click', function (e) {
    var cta = e.target.closest('[data-cta]');
    if (cta) {
      var now = Date.now(), plan = cta.dataset.plan || 'full';
      if (now - (lastCheckout[plan] || 0) > 1500) track('checkout_initiated', { cta_location: cta.dataset.cta, language: document.documentElement.lang || 'en', plan: plan, value: Number(cta.dataset.value || 299.99), currency: 'USD' });
      lastCheckout[plan] = now;
      store.set('sessionStorage', 'u3-checkout', '1');
      return;
    }
    var other = e.target.closest('[data-track]');
    if (other) track(other.dataset.track);
  });
  var help = $('#live-help-btn');
  help.addEventListener('click', function () { track('support_open'); });
  $$('.faq-item').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open && !d.dataset.seen) { d.dataset.seen = '1'; track('faq_open', { question: $('summary', d).textContent }); }
    });
  });
  /* video events count only once the visitor has turned the sound on */
  function watch(v, id) {
    var seen = {};
    function once(key, name, extra) { if (!v.muted && !seen[key]) { seen[key] = 1; track(name, Object.assign({ video: id }, extra)); } }
    ['play', 'volumechange'].forEach(function (e) { v.addEventListener(e, function () { if (!v.paused) once('play', 'video_play'); }); });
    v.addEventListener('timeupdate', function () {
      if (!v.duration) return;
      var p = v.currentTime / v.duration;
      [25, 50, 75].forEach(function (m) { if (p * 100 >= m) once(m, 'video_progress', { percent: m }); });
    });
    v.addEventListener('ended', function () { once('end', 'video_complete'); });
  }

  /* ── Video players: muted preview on screen, sound on request, one voice at a time ── */
  var saver = !!(navigator.connection && navigator.connection.saveData);
  var players = $$('[data-player]').map(function (el) {
    var v = $('video', el), sound = $('[data-sound]', el), toggle = $('[data-toggle]', el), seek = $('[data-seek]', el), cue = $('.cue', el);
    var p = { el: el, video: v, inView: false, stopped: saver || reduce };
    function load() { if (!v.getAttribute('src')) { v.poster = v.dataset.poster; v.src = v.dataset.src; captions(); } }
    function play() { load(); var r = v.play(); if (r && r.catch) r.catch(function () {}); }
    function captions() {
      var t = v.textTracks && v.textTracks[0];
      if (!t) return;
      t.mode = 'hidden';
      t.oncuechange = function () {
        var c = t.activeCues && t.activeCues[0];
        cue.textContent = '';
        if (c) { var s = document.createElement('span'); s.textContent = c.text.replace(/\n/g, ' '); cue.appendChild(s); }
      };
    }
    function state() {
      el.classList.toggle('paused', v.paused);
      toggle.setAttribute('aria-label', v.paused ? 'Play' : 'Pause');
      sound.textContent = v.muted ? 'Tap for sound' : 'Mute';
      sound.setAttribute('aria-pressed', String(!v.muted));
    }
    p.load = load; p.play = play;
    p.mute = function () { v.muted = true; v.loop = true; state(); };
    function unmute() {
      players.forEach(function (o) { if (o !== p) o.mute(); });
      var first = !el.dataset.heard;
      el.dataset.heard = '1';
      load();
      v.muted = false; v.loop = false;
      if (first || v.ended) v.currentTime = 0; /* start from the first word */
      p.stopped = false; play(); state();
    }
    sound.addEventListener('click', function () { if (v.muted) unmute(); else p.mute(); });
    v.addEventListener('click', function () { if (v.muted) unmute(); else if (v.paused) play(); else v.pause(); });
    toggle.addEventListener('click', function () { if (v.paused) { p.stopped = false; play(); } else { p.stopped = true; v.pause(); } });
    ['play', 'pause', 'volumechange'].forEach(function (e) { v.addEventListener(e, state); });
    v.addEventListener('timeupdate', function () { if (v.duration) seek.value = Math.round(v.currentTime / v.duration * 1000); });
    seek.addEventListener('input', function () { load(); if (v.duration) v.currentTime = seek.value / 1000 * v.duration; });
    $('[data-fs]', el).addEventListener('click', function () {
      load(); if (v.muted) unmute();
      var native = function () { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }; /* iPhone */
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) { var f = el.requestFullscreen(); if (f && f.catch) f.catch(native); }
      else native();
    });
    /* iPhone full screen shows the video element alone, so hand captions to the system player */
    v.addEventListener('webkitbeginfullscreen', function () { if (v.textTracks[0]) v.textTracks[0].mode = 'showing'; });
    v.addEventListener('webkitendfullscreen', function () { captions(); });
    watch(v, v.dataset.video);
    state();
    return p;
  });
  if ('IntersectionObserver' in window) {
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { var v = $('video', en.target); v.poster = v.dataset.poster; near.unobserve(en.target); } });
    }, { rootMargin: '500px' });
    var seenIO = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var p = players.filter(function (o) { return o.el === en.target; })[0];
        if (document.fullscreenElement) return;
        p.inView = en.intersectionRatio >= 0.5;
        if (p.inView) { if (!p.stopped) p.play(); }
        else if (en.intersectionRatio < 0.25) p.video.pause();
      });
    }, { threshold: [0, 0.25, 0.5] });
    players.forEach(function (p) { near.observe(p.el); seenIO.observe(p.el); });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) players.forEach(function (p) { p.video.pause(); }); });

  /* ── Hero: the two cards ── */
  var hero = $('#hero'), canvas = $('#gl'), art = $('#art');
  var scene = null, px = 0, py = 0, tx = 0, ty = 0, scroll = 0, visible = true, raf = 0, odd = false;
  var live = 'high', introStart = 0, ratio = 1, frames = 0, slow = 0, last = 0, size = '';
  function useStills(why) {
    hero.classList.remove('live');
    doc.classList.add('flat');
    if (why !== 'reduced') doc.classList.add('drift');
    doc.dataset.render = why === 'reduced' ? 'poster' : 'still';
    if (scene) { try { scene.dispose(); } catch (e) {} scene = null; }
  }
  function pickTier() {
    var q = /[?&]render=(high|standard|low|none)/.exec(location.search);
    if (q) return q[1];
    if (saver || /2g/.test((navigator.connection || {}).effectiveType || '') || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) return 'low';
    var test = document.createElement('canvas'), gl = null;
    try { gl = test.getContext('webgl2', { failIfMajorPerformanceCaveat: true }); } catch (e) {}
    if (!gl) return 'none';
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return !fine || window.innerWidth < 900 ? 'standard' : 'high';
  }
  var settled = false;
  function sizeScene() {
    if (!scene) return;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var compact = window.innerWidth < 600, key = [w, h, ratio, compact].join();
    if (!w || !h || key === size) return;
    size = key;
    scene.resize(w, h, ratio, compact);
    draw(performance.now()); /* redraw at once: resizing clears the canvas */
    mark();
  }
  /* where the cards landed inside the canvas, read by the layout tests */
  function mark() { canvas.dataset.bounds = JSON.stringify(scene.bounds()); }
  function draw(now) {
    var intro = introStart < 0 ? 10 : (now - introStart) / 1000;
    scene.frame({ intro: intro, time: now / 1000, scroll: scroll, px: px, py: py });
    if (intro > 2.2 && !settled) { settled = true; mark(); }
    return intro;
  }
  function loop(now) {
    raf = 0;
    if (!scene || !visible || document.hidden) return;
    /* phones drop to 30 frames a second after the opening, to save heat and battery */
    if (live === 'standard' && now - introStart > 2400 && Date.now() - scrolledAt > 300 && (odd = !odd)) { raf = requestAnimationFrame(loop); return; }
    var dt = last ? Math.min(now - last, 100) : 16; last = now;
    var k = 1 - Math.pow(0.0016, dt / 1000);
    px += (tx - px) * k; py += (ty - py) * k;
    var intro = draw(now);
    /* adaptive quality: lower the resolution first, then fall back to stills */
    if (intro > 2.4 && live === 'high') {
      frames++; slow += dt;
      if (frames === 45) {
        var avg = slow / frames; frames = 0; slow = 0;
        if (avg > 24 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); size = ''; sizeScene(); }
        else if (avg > 55 && !/render=/.test(location.search)) { useStills('slow'); return; }
      }
    }
    raf = requestAnimationFrame(loop);
  }
  /* follows every change of the card area, including a browser window being dragged */
  if ('ResizeObserver' in window) new ResizeObserver(function () { sizeScene(); }).observe(art);
  function wake() { if (scene && visible && !raf && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  function boot() {
    if (reduce) { useStills('reduced'); return; }
    var tier = pickTier();
    if (tier === 'none' || tier === 'low') { useStills(tier); return; }
    var started = performance.now();
    /* let the headline paint before the 3D code starts working */
    new Promise(function (go) { requestAnimationFrame(function () { setTimeout(go, 0); }); }).then(function () {
      return import('/assets/js/scene.js');
    }).then(function (m) {
      return m.createScene({ canvas: canvas, tier: tier });
    }).then(function (s) {
      live = tier; scene = s; doc.dataset.render = tier;
      ratio = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : 1.5);
      sizeScene();
      /* play the opening only if the scene arrived quickly and the visitor is still at the top */
      introStart = performance.now() - started < 1500 && window.scrollY < 80 ? performance.now() : -1;
      draw(performance.now());
      hero.classList.add('live');
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); useStills('lost'); });
      wake();
    }).catch(function () { useStills('error'); });
  }
  /* touch: a sideways drag turns the cards; up and down still scrolls the page (touch-action: pan-y) */
  (function () {
    var x = null;
    art.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') x = e.clientX; });
    art.addEventListener('pointermove', function (e) { if (x !== null) tx = clamp((e.clientX - x) / art.clientWidth, -0.6, 0.6); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { art.addEventListener(n, function () { if (x !== null) { x = null; tx = 0; } }); });
  })();
  if (fine) window.addEventListener('pointermove', function (e) {
    tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; wake();
  }).observe(hero);
  document.addEventListener('visibilitychange', wake);

  /* ── Reveals ── */
  clearTimeout(window.__safe);
  var reveals = $$('.giant, .pass');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  /* ── The coin ── */
  $$('[data-coin]').forEach(function (box) {
    var c = $('canvas', box), g = c.getContext('2d'), sheet = null, on = false, raf = 0, last = 0;
    var turn = 0, speed = 0, idle = reduce ? 0 : 0.11, dragging = false, lx = 0; /* half turns per second */
    var N = 48, COLS = 8, S = 260;
    function paint() {
      var f = ((turn % 1) + 1) % 1 * N, i = Math.floor(f), mixNext = f - i;
      g.clearRect(0, 0, S, S);
      [[i % N, 1], [(i + 1) % N, mixNext]].forEach(function (p) {
        g.globalAlpha = p[1];
        g.drawImage(sheet, (p[0] % COLS) * S, Math.floor(p[0] / COLS) * S, S, S, 0, 0, S, S);
      });
      g.globalAlpha = 1;
    }
    function step(now) {
      raf = 0;
      if (!on) return;
      var dt = last ? Math.min(now - last, 80) / 1000 : 0; last = now;
      if (!dragging) { speed += (idle - speed) * Math.min(1, dt * 1.6); turn += speed * dt; }
      paint();
      if (dragging || Math.abs(speed) > 0.001 || idle) raf = requestAnimationFrame(step);
    }
    function wakeCoin() { if (sheet && on && !raf) { last = 0; raf = requestAnimationFrame(step); } }
    function load() {
      if (sheet || saver) return;
      var img = new Image();
      img.onload = function () { sheet = img; paint(); box.classList.add('spin'); wakeCoin(); };
      img.src = c.dataset.sheet;
    }
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '400px' }).observe(box);
    new IntersectionObserver(function (es) { on = es[0].isIntersecting; wakeCoin(); }).observe(box);
    c.addEventListener('pointerdown', function (e) { dragging = true; lx = e.clientX; speed = 0; c.setPointerCapture(e.pointerId); wakeCoin(); });
    c.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var d = (e.clientX - lx) / c.clientWidth; lx = e.clientX;
      turn += d * 0.9; speed = clamp(d * 30, -2.5, 2.5);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { c.addEventListener(ev, function () { dragging = false; wakeCoin(); }); });
  });

  /* ── What you get: tabs ── */
  var tabs = $$('[role=tab]');
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).classList.toggle('on', on);
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var d = /Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? -1 : 0;
      if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  /* ── Call cards: a slow loop that gets out of the way the moment someone reaches for it ── */
  var rail = $('#rail'), pauseBtn = $('#rail-pause'), cards = $$('.card', rail);
  var paused = reduce, hover = false, held = 0, railOn = false, pos = 0, railLast = 0, railRaf = 0, gliding = 0;
  function span() { return cards[cards.length / 2].offsetLeft - cards[0].offsetLeft; }
  function showPause() { pauseBtn.textContent = paused ? 'Play' : 'Pause'; pauseBtn.setAttribute('aria-pressed', String(paused)); }
  function wrap() {
    var w = span();
    if (w && rail.scrollLeft >= w) rail.scrollLeft -= w;
    else if (w && rail.scrollLeft <= 0 && held > Date.now()) rail.scrollLeft += w;
  }
  function drift(now) {
    railRaf = 0;
    if (!railOn) return;
    var dt = railLast ? Math.min(now - railLast, 60) : 16; railLast = now;
    var busyNow = paused || hover || held > Date.now() || gliding > Date.now() || rail.contains(document.activeElement) || $('dialog[open]') || document.hidden;
    if (busyNow) pos = rail.scrollLeft;
    else {
      pos += dt * 0.032; /* about 32 pixels a second */
      var w = span();
      if (w && pos >= w) pos -= w;
      rail.scrollLeft = pos;
    }
    railRaf = requestAnimationFrame(drift);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    railOn = es[0].isIntersecting;
    if (railOn && !railRaf) { railLast = 0; pos = rail.scrollLeft; railRaf = requestAnimationFrame(drift); }
  }).observe(rail);
  function hold() { held = Date.now() + 4000; }
  rail.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
  rail.addEventListener('pointerleave', function () { hover = false; });
  ['pointerdown', 'touchstart', 'touchmove', 'wheel'].forEach(function (e) { rail.addEventListener(e, hold, { passive: true }); });
  rail.addEventListener('scroll', function () { if (held > Date.now()) wrap(); }, { passive: true });
  pauseBtn.addEventListener('click', function () { paused = !paused; held = 0; showPause(); });
  showPause();
  $$('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = Number(b.dataset.step), step = cards[1].offsetLeft - cards[0].offsetLeft;
      if (d < 0 && rail.scrollLeft < step) rail.scrollLeft += span();
      gliding = Date.now() + 2500;
      rail.scrollBy({ left: d * step, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
  if (fine) (function () {
    var x = 0, start = 0, down = false, moved = false;
    rail.addEventListener('pointerdown', function (e) { if (e.button) return; down = true; moved = false; x = e.clientX; start = rail.scrollLeft; });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (Math.abs(e.clientX - x) > 6) { moved = true; rail.classList.add('drag'); }
      if (moved) { hold(); rail.scrollLeft = start - (e.clientX - x); }
    });
    window.addEventListener('pointerup', function () { down = false; rail.classList.remove('drag'); });
    rail.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  })();

  /* ── Scroll state ── */
  var nav = $('#nav'), sticky = $('#sticky'), heroCta = $('.hero .btn-go');
  /* places that already show a buy button, or where a bar would be in the way */
  var hideSticky = [$('#pricing'), $('#join'), $('footer')];
  /* never over a dialog, a full screen video or someone typing */
  function inTheWay() {
    var a = document.activeElement, vv = window.visualViewport;
    return !!($('dialog[open]') || $('#help-modal.open') || document.fullscreenElement || document.webkitFullscreenElement ||
      (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'range') || (vv && vv.scale < 1.05 && vv.height < window.innerHeight * 0.75));
  }
  var scrolledAt = 0;
  function update() {
    var vh = window.innerHeight;
    scroll = clamp(window.scrollY / hero.offsetHeight, 0, 1);
    nav.classList.toggle('solid', window.scrollY > 24);
    var past = heroCta.getBoundingClientRect().bottom < nav.offsetHeight;
    var covered = hideSticky.some(function (el) { var r = el.getBoundingClientRect(); return r.top < vh * 0.9 && r.bottom > vh * 0.15; });
    var show = past && !covered && window.innerWidth < 820 && !inTheWay();
    sticky.classList.toggle('show', show);
    doc.classList.toggle('at-hero', !past && window.innerWidth < 900);
    doc.style.setProperty('--sticky-h', show ? (sticky.offsetHeight - 6) + 'px' : '0px');
  }
  var queued = false;
  window.addEventListener('scroll', function () {
    scrolledAt = Date.now();
    if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
  }, { passive: true });
  var later = function () { setTimeout(update, 60); };
  ['focusin', 'focusout', 'fullscreenchange', 'webkitfullscreenchange', 'click'].forEach(function (e) { document.addEventListener(e, later); });
  $$('dialog').forEach(function (d) { d.addEventListener('close', later); });
  players.forEach(function (p) {
    p.video.addEventListener('webkitbeginfullscreen', function () { sticky.classList.remove('show'); });
    p.video.addEventListener('webkitendfullscreen', later);
  });
  /* keep sheets above the on-screen keyboard (iPhone does not resize the page for it) */
  var vv = window.visualViewport;
  if (vv) {
    var fit = function () {
      doc.style.setProperty('--vvh', Math.round(vv.height) + 'px');
      doc.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
      var a = document.activeElement;
      if (a && a.closest && a.closest('#help-modal') && /^(INPUT|TEXTAREA)$/.test(a.tagName)) a.scrollIntoView({ block: 'center' });
      update();
    };
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
  }
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { sizeScene(); update(); }, 120);
  });

  /* ── Dialogs ── */
  function open(d) {
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    doc.style.overflow = 'hidden';
    later();
  }
  $$('dialog').forEach(function (d) {
    d.addEventListener('close', function () { doc.style.overflow = ''; });
    d.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || (e.target === d && d.id !== 'menu')) d.close();
    });
  });
  var viewer = $('#viewer'), body = $('.viewer-body', viewer), cap = $('.viewer-cap', viewer);
  $$('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = document.createElement('img');
      el.src = b.dataset.view; el.alt = b.dataset.cap;
      track('proof_expand', { card: b.dataset.view.split('/').pop().replace('.jpg', '') });
      body.textContent = ''; body.appendChild(el);
      cap.textContent = b.dataset.cap;
      players.forEach(function (p) { p.video.pause(); });
      open(viewer);
    });
  });
  viewer.addEventListener('close', function () { body.textContent = ''; });
  var menu = $('#menu'), burger = $('#burger');
  burger.addEventListener('click', function () { open(menu); burger.setAttribute('aria-expanded', 'true'); });
  menu.addEventListener('close', function () { burger.setAttribute('aria-expanded', 'false'); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { menu.close(); }); });
  /* ── Pointer details on desktop ── */
  if (fine && !reduce) {
    $$('[data-magnet]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1) + 'px');
        b.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    });
    $$('[data-tilt]').forEach(function (p) {
      var img = $('img', p);
      p.addEventListener('pointermove', function (e) {
        var r = p.getBoundingClientRect();
        img.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 22).toFixed(1) + 'deg');
        img.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 14).toFixed(1) + 'deg');
      });
      p.addEventListener('pointerleave', function () { img.style.removeProperty('--ry'); img.style.removeProperty('--rx'); });
    });
  }

  /* ── Starter Access dialog ──
     Only after real engagement (most of the page read, or 45 seconds with some reading), or when a desktop
     visitor heads for the tab bar. Never over sound, another dialog, pricing or after a checkout click.
     Dismissal lasts 7 days. */
  var promo = $('#promo'), born = Date.now(), promoShown = false, deepest = 0;
  function dismissed() { return Number(store.get('localStorage', 'u3-promo-until') || 0) > Date.now(); }
  function onScreen(el) { var r = el.getBoundingClientRect(); return r.top < window.innerHeight * 0.8 && r.bottom > window.innerHeight * 0.2; }
  function busy() {
    if (document.hidden || document.fullscreenElement || $('dialog[open]') || $('#help-modal.open')) return true;
    if (store.get('sessionStorage', 'u3-checkout')) return true;
    if (players.some(function (p) { return !p.video.paused && (!p.video.muted || p.inView); })) return true;
    if (onScreen($('#pricing'))) return true;
    var a = document.activeElement;
    return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
  }
  function showPromo(how) {
    if (promoShown || dismissed() || busy()) return;
    promoShown = true;
    var img = $('img', promo); if (!img.getAttribute('src')) img.src = img.dataset.src;
    open(promo);
    track('popup_view', { trigger: how });
  }
  function maybePromo() {
    deepest = Math.max(deepest, window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight));
    var age = Date.now() - born;
    if (Date.now() - scrolledAt < 1500) return;
    if ((age > 15000 && deepest > 0.6) || (age > 45000 && deepest > 0.25)) showPromo('engaged');
  }
  /* phones: pull the sheet down to dismiss it */
  if (promo) (function () {
    var y = null, moved = 0;
    promo.addEventListener('touchstart', function (e) { y = promo.scrollTop <= 0 && window.innerWidth < 700 ? e.touches[0].clientY : null; moved = 0; }, { passive: true });
    promo.addEventListener('touchmove', function (e) {
      if (y === null) return;
      moved = Math.max(0, e.touches[0].clientY - y);
      promo.style.transform = 'translateY(' + moved + 'px)';
    }, { passive: true });
    function end() { promo.style.transform = ''; if (moved > 90) promo.close(); y = null; moved = 0; }
    promo.addEventListener('touchend', end);
    promo.addEventListener('touchcancel', end);
  })();
  if (promo) promo.addEventListener('close', function () {
    store.set('localStorage', 'u3-promo-until', String(Date.now() + 7 * 864e5));
    track('popup_dismiss');
  });
  /* data-off: the offer is not on sale yet, so it is never put in front of anyone */
  if (promo && !promo.hasAttribute('data-off') && !/[?&]nopromo/.test(location.search)) {
    setInterval(maybePromo, 1000);
    if (fine) document.addEventListener('mouseout', function (e) {
      if (!e.relatedTarget && e.clientY <= 0 && Date.now() - born > 8000) showPromo('exit');
    });
  }

  update();
  boot();
  window.addEventListener('load', function () { sizeScene(); update(); });
})();
