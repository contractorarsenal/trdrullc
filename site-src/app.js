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
      if (now - (lastCheckout[plan] || 0) > 1500) track('checkout_initiated', { cta_location: cta.dataset.cta, plan: plan, value: Number(cta.dataset.value || 299), currency: 'USD' });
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
  function watch(v, id) {
    var seen = {};
    function once(key, name, extra) { if (!seen[key]) { seen[key] = 1; track(name, Object.assign({ video: id }, extra)); } }
    v.addEventListener('play', function () { once('play', 'video_play'); });
    v.addEventListener('timeupdate', function () {
      if (!v.duration) return;
      var p = v.currentTime / v.duration;
      [25, 50, 75].forEach(function (m) { if (p * 100 >= m) once(m, 'video_progress', { percent: m }); });
    });
    v.addEventListener('ended', function () { once('end', 'video_complete'); });
  }
  /* posters load as their video nears the screen */
  var posterIO = 'IntersectionObserver' in window && new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (en.isIntersecting) { en.target.poster = en.target.dataset.poster; posterIO.unobserve(en.target); } });
  }, { rootMargin: '600px' });
  $$('video[data-poster]').forEach(function (v) { if (posterIO) posterIO.observe(v); else v.poster = v.dataset.poster; });
  $$('video[data-video]').forEach(function (v) { watch(v, v.dataset.video); });

  /* ── 3D journey ── */
  var journey = $('#journey'), canvas = $('#gl'), backdrop = $('#backdrop'), beats = $$('[data-beat]');
  var portraitQ = window.matchMedia('(max-aspect-ratio: 9/10)');
  var scene = null, mode = 'poster', chapter = 0, target = 0, px = 0, py = 0, tx = 0, ty = 0;
  var visible = true, raf = 0, odd = false, live = 'high', introStart = 0, ratio = 1, frames = 0, slow = 0, last = 0, size = '';
  var tops = [];
  function measure() {
    tops = beats.map(function (b) { return b.offsetTop; });
    tops.push(tops[tops.length - 1] + beats[beats.length - 1].offsetHeight);
  }
  function chapterAt() {
    var y = window.scrollY - journey.offsetTop, i = 0;
    while (i < beats.length - 1 && y >= tops[i + 1]) i++;
    return i + clamp((y - tops[i]) / (tops[i + 1] - tops[i]), 0, 1);
  }
  function orientation() { return portraitQ.matches ? 'm' : 'd'; }
  function still(name) { return 'url(/assets/fx/' + name + '-' + orientation() + '.jpg)'; }
  var stillShown = '';
  /* Low-power and unsupported devices get stills and a short loop rendered from the same scene. */
  function fallbackChapter(c) {
    var name = c < 0.55 ? 'hero' : c < 1.55 ? 'engrave' : c < 2.55 ? 'edge' : c < 3.75 ? 'three' : 'inside';
    var key = name + orientation();
    if (key === stillShown) return;
    stillShown = key;
    backdrop.style.backgroundImage = still(name);
    var v = $('video', backdrop);
    if (v) v.style.display = name === 'hero' ? '' : 'none';
  }
  function useFallback(why) {
    mode = why === 'reduced' ? 'poster' : 'video';
    doc.dataset.render = mode;
    journey.classList.remove('live');
    if (scene) { try { scene.dispose(); } catch (e) {} scene = null; }
    stillShown = '';
    fallbackChapter(chapterAt());
    if (mode === 'video' && !$('video', backdrop)) {
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      v.src = '/assets/fx/loop-' + orientation() + '.mp4';
      backdrop.appendChild(v);
      var p = v.play(); if (p && p.catch) p.catch(function () { v.remove(); });
    }
  }
  function pickTier() {
    var q = /[?&]render=(high|standard|low|none)/.exec(location.search);
    if (q) return q[1];
    var saver = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
    if (saver || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) return 'low';
    var test = document.createElement('canvas'), gl = null;
    try { gl = test.getContext('webgl2', { failIfMajorPerformanceCaveat: true }); } catch (e) {}
    if (!gl) return 'none';
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return !fine || window.innerWidth < 900 ? 'standard' : 'high';
  }
  function sizeScene(tier) {
    if (!scene) return;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    /* portrait: the coin sits in the open field between the navigation and the headline block */
    var box = null;
    if (portraitQ.matches) {
      var lockup = $('.lockup').getBoundingClientRect().top + window.scrollY - journey.offsetTop;
      box = { top: $('#nav').offsetHeight + 4, bottom: Math.max(lockup - 6, 170) };
    }
    var key = [w, h, ratio, box && box.bottom].join();
    if (key === size) return;
    size = key;
    scene.resize(w, h, ratio, box);
  }
  function loop(now) {
    raf = 0;
    if (!scene || !visible || document.hidden) return;
    /* phones drop to 30 frames a second once the camera has settled, to save heat and battery */
    var settled = live === 'standard' && Math.abs(target - chapter) < 0.002 && now - introStart > 3000;
    if (settled && (odd = !odd)) { raf = requestAnimationFrame(loop); return; }
    var dt = last ? Math.min(now - last, 100) : 16; last = now;
    var k = 1 - Math.pow(0.0016, dt / 1000);
    chapter += (target - chapter) * k; px += (tx - px) * k; py += (ty - py) * k;
    var intro = introStart < 0 ? 10 : (now - introStart) / 1000;
    scene.frame({ chapter: chapter, time: now / 1000, intro: intro, px: px, py: py });
    /* adaptive quality: lower the resolution first, give up on real time only if that is not enough */
    if (intro > 1.2 && !settled) {
      frames++; slow += dt;
      if (frames === 45) {
        var avg = slow / frames; frames = 0; slow = 0;
        if (avg > 24 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); size = ''; sizeScene(); }
        else if (avg > 55 && !/render=/.test(location.search)) { useFallback('slow'); return; }
      }
    }
    raf = requestAnimationFrame(loop);
  }
  function wake() { if (scene && visible && !raf && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }

  function boot() {
    measure();
    target = chapter = chapterAt();
    if (reduce) { useFallback('reduced'); return; }
    var tier = pickTier();
    if (tier === 'none' || tier === 'low') { useFallback(tier); return; }
    var started = performance.now();
    var late = setTimeout(function () { if (!scene) fallbackChapter(chapterAt()); }, 1800);
    /* let the headline paint before the 3D code starts working */
    new Promise(function (go) { requestAnimationFrame(function () { setTimeout(go, 0); }); }).then(function () {
      return import('/assets/js/scene.js');
    }).then(function (m) {
      return m.createScene({ canvas: canvas, tier: tier });
    }).then(function (s) {
      clearTimeout(late);
      live = tier; scene = s; mode = 'live'; doc.dataset.render = tier;
      ratio = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : 1.5);
      sizeScene();
      /* play the reveal only if the scene arrived quickly and the visitor is still at the top */
      introStart = performance.now() - started < 2200 && window.scrollY < 80 ? performance.now() : -1;
      scene.frame({ chapter: chapter, time: performance.now() / 1000, intro: introStart < 0 ? 10 : 0 });
      journey.classList.add('live');
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); useFallback('lost'); });
      wake();
    }).catch(function () { clearTimeout(late); useFallback('error'); });
  }

  if (fine) window.addEventListener('pointermove', function (e) {
    tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; wake();
  }).observe(journey);
  document.addEventListener('visibilitychange', wake);

  /* ── Reveals ── */
  clearTimeout(window.__safe);
  var reveals = $$('[data-r], .giant, .mega, .title, [data-zoom], .pass');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  /* ── Call study: the frame follows the step being read ── */
  var steps = $$('.steps li'), panes = $$('.pane'), ticks = $$('.meter i'), count = $('#count'), bar = $('#bar');
  var current = -1, counting = 0;
  function runCount() {
    cancelAnimationFrame(counting);
    if (reduce) { count.textContent = '383X'; bar.style.transform = 'none'; return; }
    var from = performance.now();
    (function tickUp(now) {
      var t = clamp(((now || from) - from) / 1400, 0, 1), e = 1 - Math.pow(1 - t, 3), v = Math.round(1 + 382 * e);
      count.textContent = v + 'X'; bar.style.transform = 'scaleX(' + Math.max(1 / 383, v / 383) + ')';
      if (t < 1) counting = requestAnimationFrame(tickUp);
    })(from);
  }
  function setStep(n) {
    if (n === current) return;
    current = n;
    steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    panes.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    ticks.forEach(function (s, i) { s.classList.toggle('on', i <= n); });
    if (n === 3) runCount();
    if (n === steps.length - 1 && !doc.dataset.studyDone) { doc.dataset.studyDone = '1'; track('walkthrough_complete'); }
  }

  /* ── Scroll state ── */
  var nav = $('#nav'), sticky = $('#sticky'), heroBtns = $('.hero-btns'), scope = $('.scope');
  var hideSticky = [$('#pricing'), $('#join'), $('footer')];
  var scrolledAt = 0;
  function update() {
    var vh = window.innerHeight;
    target = chapterAt();
    var jr = journey.getBoundingClientRect();
    doc.classList.toggle('in-journey', jr.bottom > vh * 0.5 && window.innerWidth < 760);
    doc.classList.toggle('through', target > 3.96);
    if (mode !== 'live') fallbackChapter(target); else wake();
    nav.classList.toggle('solid', window.scrollY > journey.offsetTop + journey.offsetHeight - 260);
    var sb = scope.getBoundingClientRect(), line = window.innerWidth >= 980 ? vh * 0.55 : Math.min(sb.bottom + 80, vh * 0.82), n = 0;
    steps.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) n = i; });
    setStep(n);
    var past = heroBtns.getBoundingClientRect().bottom < 0;
    var covered = hideSticky.some(function (el) { var r = el.getBoundingClientRect(); return r.top < vh * 0.75 && r.bottom > 0; });
    var show = past && !covered && window.innerWidth < 820;
    sticky.classList.toggle('show', show);
    doc.classList.toggle('at-hero', !past && window.innerWidth < 760);
    doc.style.setProperty('--sticky-h', show ? (sticky.offsetHeight - 6) + 'px' : '0px');
  }
  var queued = false;
  window.addEventListener('scroll', function () {
    scrolledAt = Date.now();
    if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
  }, { passive: true });
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { measure(); sizeScene(); if (mode !== 'live') { stillShown = ''; } update(); }, 120);
  });

  /* ── Galleries: native swipe everywhere, drag and arrows with a mouse ── */
  $$('[data-scroll]').forEach(function (b) {
    b.addEventListener('click', function () {
      var rail = $('#' + b.dataset.scroll);
      rail.scrollBy({ left: Number(b.dataset.dir) * Math.min(rail.clientWidth * 0.7, 780), behavior: reduce ? 'auto' : 'smooth' });
    });
  });
  if (fine) $$('.rail').forEach(function (rail) {
    var x = 0, start = 0, down = false, moved = false;
    rail.addEventListener('pointerdown', function (e) { if (e.button) return; down = true; moved = false; x = e.clientX; start = rail.scrollLeft; });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (Math.abs(e.clientX - x) > 6) { moved = true; rail.classList.add('drag'); }
      if (moved) rail.scrollLeft = start - (e.clientX - x);
    });
    window.addEventListener('pointerup', function () { down = false; rail.classList.remove('drag'); });
    rail.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });
  /* hover previews on desktop only */
  if (fine && !reduce) $$('[data-preview]').forEach(function (v) {
    var b = v.closest('button');
    b.addEventListener('pointerenter', function () { if (!v.src) v.src = v.dataset.preview; var p = v.play(); if (p && p.catch) p.catch(function () {}); });
    b.addEventListener('pointerleave', function () { v.pause(); });
  });

  /* ── Dialogs ── */
  function open(d) {
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    doc.style.overflow = 'hidden';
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
      var src = b.dataset.view, el;
      $$('video').forEach(function (v) { if (!v.closest('.backdrop')) v.pause(); });
      if (/\.mp4$/.test(src)) {
        el = document.createElement('video');
        el.controls = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.src = src;
        el.dataset.shape = /member/.test(src) ? 'tall' : 'wide';
        var t = document.createElement('track');
        t.kind = 'captions'; t.srclang = 'en'; t.label = 'English'; t.default = true; t.src = b.dataset.captions;
        el.appendChild(t);
        watch(el, b.dataset.id);
      } else {
        el = document.createElement('img');
        el.src = src; el.alt = b.dataset.cap;
        track('proof_expand', { card: src.split('/').pop().replace('.jpg', '') });
      }
      body.textContent = ''; body.appendChild(el);
      cap.textContent = b.dataset.cap;
      open(viewer);
      if (el.play) { var p = el.play(); if (p && p.catch) p.catch(function () {}); }
    });
  });
  viewer.addEventListener('close', function () { body.textContent = ''; });
  var menu = $('#menu'), burger = $('#burger');
  burger.addEventListener('click', function () { open(menu); burger.setAttribute('aria-expanded', 'true'); });
  menu.addEventListener('close', function () { burger.setAttribute('aria-expanded', 'false'); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { menu.close(); }); });
  $$('video[data-video]').forEach(function (v) {
    v.addEventListener('play', function () { $$('video[data-video]').forEach(function (o) { if (o !== v) o.pause(); }); });
  });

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

  /* ── Calls offer dialog ──
     After 15 seconds or once the visitor is well into the page. Never over a video, another dialog,
     the signature transition, the pricing section or after a checkout click. Dismissal lasts 7 days. */
  var promo = $('#promo'), born = Date.now(), engaged = false, promoShown = false;
  function dismissed() { return Number(store.get('localStorage', 'u3-promo-until') || 0) > Date.now(); }
  function busy() {
    if (document.hidden || $('dialog[open]') || $('#help-modal.open')) return true;
    if (store.get('sessionStorage', 'u3-checkout')) return true;
    if ($$('video').some(function (v) { return !v.paused && !v.muted; })) return true;
    var y = window.scrollY, end = journey.offsetTop + journey.offsetHeight - window.innerHeight;
    if (y > 80 && y < end) return true;
    var r = $('#pricing').getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return true;
    var a = document.activeElement;
    return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
  }
  function maybePromo() {
    if (promoShown || dismissed()) return;
    var age = Date.now() - born;
    if (window.scrollY > (document.body.scrollHeight - window.innerHeight) * 0.45) engaged = true;
    if (age < 4000 || (age < 15000 && !engaged) || Date.now() - scrolledAt < 1200 || busy()) return;
    promoShown = true;
    var img = $('img', promo); if (!img.src) img.src = img.dataset.src;
    open(promo);
    track('popup_view');
  }
  promo.addEventListener('close', function () {
    store.set('localStorage', 'u3-promo-until', String(Date.now() + 7 * 864e5));
    track('popup_dismiss');
  });
  if (!/[?&]nopromo/.test(location.search)) setInterval(maybePromo, 1000);

  update();
  boot();
  window.addEventListener('load', function () { measure(); sizeScene(); update(); });
})();
