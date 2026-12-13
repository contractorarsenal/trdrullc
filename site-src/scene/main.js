// The Trader U 3.0 journey scene. Everything on screen is a pure function of (chapter, time, pointer),
// which is what lets the same code render live, render the fallback video, and render the stills.
//
// chapter: 0 hero · 1 engraving · 2 edge/turn · 3 the 3.0 · 3.9 through the zero · 4.4+ inside the community
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferGeometry, Color, DirectionalLight, DoubleSide,
  Float32BufferAttribute, FogExp2, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, PointLight, Points, PointsMaterial, Scene, Sprite, SpriteMaterial, SRGBColorSpace,
  TextureLoader, WebGLRenderer,
} from 'three';
import { ORANGE, buildCoin, canvasTex, concrete, extrudeGlyph, glyphShapes, rng, studioEnvironment } from './kit.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (v, a, b) => ease(clamp((v - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;

const CARDS = ['scam', 'cate', 'jimothy', 'bop', 'sharkdog', 'burnie', 'musk'];

export async function createScene({ canvas, tier = 'high', preserve = false }) {
  if (document.fonts && document.fonts.load) await document.fonts.load('100px Anton').catch(() => {});
  const high = tier === 'high';
  const renderer = new WebGLRenderer({
    canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve,
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  scene.background = new Color(0x070708);
  scene.fog = new FogExp2(0x070708, 0.022);
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(34, 1, 0.05, 90);

  const key = new DirectionalLight(0xfff4ea, 1.3); key.position.set(-4, 5, 6);
  const rim = new DirectionalLight(ORANGE, 1.4); rim.position.set(6, -1, -2);
  const sweep = new PointLight(0xff7a4a, 0, 9, 1.6);
  const bleed = new PointLight(ORANGE, 30, 14, 1.8); bleed.position.set(2.5, -1.6, -5.2);
  const overhead = new PointLight(0xdfe4ee, 46, 18, 1.8); overhead.position.set(-1.5, 4.4, -5);
  scene.add(key, rim, sweep, bleed, overhead);

  // ── Room: cast concrete, massive branding, overhead strips ──
  const room = new Group(); scene.add(room);
  const fading = [];
  const fade = (m, o = 1) => { m.transparent = true; m.opacity = o; fading.push([m, o]); return m; };
  const wallTex = concrete(high ? 1024 : 512, 44); wallTex.repeat.set(1.6, 1);
  const wall = new Mesh(new PlaneGeometry(52, 44), fade(new MeshStandardMaterial({ map: wallTex, roughness: 0.93, metalness: 0, envMapIntensity: 0.12 })));
  wall.position.set(0, 2, -9);
  const floorTex = concrete(high ? 1024 : 512, 30, 11); floorTex.repeat.set(3, 3);
  const floor = new Mesh(new PlaneGeometry(52, 66), fade(new MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0.1, envMapIntensity: 0.25 })));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -3.1, 24);
  room.add(wall, floor);

  const brand = canvasTex(high ? 2048 : 1024, high ? 1024 : 512, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `${h * 0.54}px Anton, "Arial Narrow", sans-serif`;
    g.fillStyle = '#fff'; g.fillText('TRADER U', w / 2, h * 0.6, w * 0.98);
    g.globalCompositeOperation = 'destination-out';
    const r = rng(29);
    for (let i = 0; i < 2600; i++) { g.globalAlpha = r() * 0.8; g.fillRect(r() * w, r() * h, r() * 26, r() * 3 + 1); }
  }, { srgb: true });
  const sign = new Mesh(new PlaneGeometry(26, 13), fade(new MeshBasicMaterial({ map: brand, depthWrite: false }), 0.052));
  sign.position.set(0, 2.2, -8.95);
  room.add(sign);

  const emblem = extrudeGlyph('U', 9.5, 0.18, 0.06);
  emblem.geo.computeBoundingBox();
  const eb = emblem.geo.boundingBox;
  emblem.geo.translate(-(eb.min.x + eb.max.x) / 2, -(eb.min.y + eb.max.y) / 2, 0);
  const wallU = new Mesh(emblem.geo, fade(new MeshStandardMaterial({ color: 0x1c1c1f, roughness: 0.55, metalness: 0.5, envMapIntensity: 0.3 })));
  wallU.position.set(2.6, 0.9, -8.9);
  room.add(wallU);

  const lamp = new MeshBasicMaterial({ color: new Color(0xfff6ee).multiplyScalar(1.6), fog: false });
  const shaft = canvasTex(64, 256, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,240,228,.9)'); v.addColorStop(1, 'rgba(255,240,228,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const x = g.createLinearGradient(0, 0, w, 0); x.addColorStop(0, 'rgba(0,0,0,0)'); x.addColorStop(0.5, '#000'); x.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = x; g.fillRect(0, 0, w, h);
  });
  for (const x of [-5.2, 0.4, 6]) {
    const tube = new Mesh(new BoxGeometry(2.8, 0.07, 0.22), fade(lamp.clone()));
    tube.position.set(x, 5.1, -7.2);
    const beam = new Mesh(new PlaneGeometry(3.8, 7.6), fade(new MeshBasicMaterial({ map: shaft, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), 0.075));
    beam.position.set(x, 1.3, -7.15);
    room.add(tube, beam);
  }

  const soft = (inner, outer) => canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, inner); r.addColorStop(1, outer);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }, { srgb: true });
  const halo = new Sprite(new SpriteMaterial({ map: soft('rgba(255,90,54,1)', 'rgba(255,90,54,0)'), blending: AdditiveBlending, depthWrite: false, opacity: 0.24 }));
  halo.scale.set(13, 9, 1); halo.position.set(1.5, -1.2, -7.6);
  scene.add(halo);
  // contact shadow baked into a texture instead of real-time shadow maps
  const contact = new Mesh(new PlaneGeometry(6.5, 2.6), new MeshBasicMaterial({ map: soft('rgba(0,0,0,.92)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = -3.07;
  scene.add(contact);

  // ── Dust ──
  const dustCount = high ? 700 : 240;
  const dustPos = []; const r = rng(41);
  for (let i = 0; i < dustCount; i++) dustPos.push((r() - 0.5) * 18, r() * 9 - 3, r() * 30 - 22);
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new Float32BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ size: 0.045, map: soft('rgba(255,225,205,1)', 'rgba(255,225,205,0)'), transparent: true, opacity: 0.5, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);

  // ── The coin ──
  const coin = buildCoin(high ? { tex: 1024, teeth: 190, segments: 200 } : { tex: 512, teeth: 130, segments: 120 });
  const coinRig = new Group(); coinRig.add(coin); scene.add(coinRig);

  // ── 3.0, placed so the camera can travel straight through the counter of the zero ──
  const three0 = new Group(); scene.add(three0);
  const capMat = new MeshStandardMaterial({ color: 0x8d8a8c, metalness: 1, roughness: 0.4, envMapIntensity: 1.1 });
  const wallMat = new MeshStandardMaterial({ color: 0x3a1208, metalness: 0.6, roughness: 0.45, emissive: new Color(ORANGE), emissiveIntensity: 0.34 });
  const H = 5;
  let pen = 0; const parts = [];
  for (const ch of ['3', '.', '0']) {
    const g = extrudeGlyph(ch, H, 1.5, 0.05, high ? 14 : 8);
    const m = new Mesh(g.geo, [capMat, wallMat]); m.position.x = pen;
    parts.push({ ch, m, x: pen }); three0.add(m);
    pen += g.advance + 0.12;
  }
  const zero = glyphShapes('0');
  const hole = zero.shapes[0].holes[0].getPoints(24);
  const hx = hole.map((p) => p.x), hy = hole.map((p) => p.y);
  const cx = parts[2].x + ((Math.min(...hx) + Math.max(...hx)) / 2) * H, cy = ((Math.min(...hy) + Math.max(...hy)) / 2) * H;
  for (const p of parts) { p.m.position.x -= cx; p.m.position.y = -cy; p.m.position.z = -0.75; }
  const lockWidth = pen, lockMid = pen / 2 - cx;

  // ── Inside: real call cards, member videos and photos hanging in the dark ──
  const gallery = new Group(); scene.add(gallery);
  const loader = new TextureLoader();
  const pending = [];
  let requested = false;
  const slots = [
    ...CARDS.map((k) => ({ src: `/assets/img/call-${k}.jpg`, w: 3.5, h: 1.97 })),
    { src: '/assets/img/founder.jpg', w: 2.3, h: 3.06 },
    { src: '/assets/img/member-1.jpg', w: 1.75, h: 3.1 },
    { src: '/assets/img/member-2.jpg', w: 1.75, h: 3.1 },
    { src: '/assets/fx/garage.jpg', w: 4.2, h: 2.36 },
    { src: '/assets/fx/wheel.jpg', w: 4.2, h: 2.36 },
  ];
  const order = [0, 8, 1, 10, 7, 2, 5, 9, 3, 11, 4, 6];
  const layout = [[-2.5, 0.7, -3.6], [2.4, -0.5, -4.8], [1.9, 1.7, -7.2], [-2.7, -1.2, -8], [2.9, 0.2, -10.4], [-2.2, 1.5, -11.6],
    [1.7, -1.7, -13], [-3, 0, -14.6], [2.6, 1.2, -16.4], [-1.9, -1.4, -17.8], [1.4, 0.3, -20.5], [-2.6, 1.4, -21]];
  const frameMat = new MeshStandardMaterial({ color: 0x2a2a2e, metalness: 1, roughness: 0.4 });
  const panes = order.map((si, i) => {
    const s = slots[si], g = new Group();
    const face = new Mesh(new PlaneGeometry(s.w, s.h), new MeshBasicMaterial({ color: 0x141416, toneMapped: false }));
    const back = new Mesh(new BoxGeometry(s.w + 0.08, s.h + 0.08, 0.1), frameMat); back.position.z = -0.06;
    g.add(back, face); g.userData = { face, src: s.src, home: layout[i] };
    gallery.add(g); return g;
  });
  function loadGallery() {
    if (requested) return Promise.all(pending);
    requested = true;
    for (const p of panes) pending.push(loader.loadAsync(p.userData.src).then((t) => {
      t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
      p.userData.face.material.map = t; p.userData.face.material.color.set(0xcfcfcf); p.userData.face.material.needsUpdate = true;
    }).catch(() => {}));
    return Promise.all(pending);
  }

  // ── Composition ──
  let W = 1, Hh = 1, portrait = false, fit = 10, fit3 = 18, heroZ = 10, heroSy = 0.4;
  // box (portrait only): the clear strip of screen, in CSS pixels, that the hero coin should sit in.
  function resize(w, h, dpr, box) {
    W = w; Hh = h; portrait = w / h < 0.9;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = portrait ? 40 : 34; camera.updateProjectionMatrix();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    // distance at which the coin (diameter 4.06) fills the intended share of the screen
    fit = portrait ? Math.max(4.06 / (0.76 * 2 * t * camera.aspect), 4.06 / (0.43 * 2 * t)) : Math.max(4.06 / (0.74 * 2 * t), 4.06 / (0.5 * 2 * t * camera.aspect));
    fit3 = Math.max(lockWidth / ((portrait ? 0.9 : 0.62) * 2 * t * camera.aspect), 9);
    heroZ = fit; heroSy = 0.41;
    if (portrait) {
      const top = box ? box.top : 70, bottom = box ? box.bottom : h * 0.46;
      const diameter = Math.max(90, Math.min(w * 0.8, (bottom - top) * 0.9));
      heroZ = (4.06 * h) / (diameter * 2 * t); heroSy = (top + bottom) / 2 / h;
    }
  }

  // Camera keys. z: camera distance, tx/ty: what it looks at, sx/sy: where that lands on screen,
  // ry/rx: coin attitude, lift: coin leaving the shot, glow: orange light strength.
  function keys() {
    const P = portrait;
    const K = (c, o) => ({ c, tx: 0, ty: 0, sx: 0.5, sy: 0.5, rx: 0, lift: 0, glow: 1, ...o });
    return [
      K(0, { z: heroZ, sx: P ? 0.5 : 0.71, sy: heroSy, ry: -0.42, rx: 0.06 }),
      K(0.92, { z: fit * (P ? 0.5 : 0.46), tx: P ? 0.3 : 0.55, ty: 1.05, sx: P ? 0.5 : 0.66, sy: P ? 0.34 : 0.5, ry: -0.3, rx: -0.12, glow: 0.8 }),
      K(1.22, { z: fit * (P ? 0.54 : 0.5), tx: P ? -0.2 : 0, ty: 1.1, sx: P ? 0.5 : 0.66, sy: P ? 0.34 : 0.5, ry: 0.12, rx: -0.12, glow: 0.8 }),
      K(2, { z: fit * (P ? 0.92 : 0.8), sx: P ? 0.5 : 0.3, sy: P ? 0.33 : 0.5, ry: 1.3, rx: 0.14, glow: 2.1 }),
      K(2.6, { z: fit * 1.18, sx: 0.5, sy: P ? 0.38 : 0.5, ry: Math.PI * 2 - 0.5, glow: 1.3 }),
      K(3.02, { z: fit3, ty: -0.1, tx: lockMid, sx: 0.5, sy: P ? 0.4 : 0.47, ry: Math.PI * 2 + 0.3, lift: 1, glow: 1.2 }),
      K(3.34, { z: fit3 * 0.82, tx: lockMid * 0.7, sx: 0.5, sy: P ? 0.42 : 0.5, ry: Math.PI * 2 + 0.5, lift: 1, glow: 1.3 }),
      K(3.72, { z: 4.2, sx: 0.5, sy: 0.5, ry: Math.PI * 2 + 0.6, lift: 1, glow: 1.5 }),
      K(3.98, { z: 0.2, ry: Math.PI * 2, lift: 1, glow: 1.4 }),
      K(4.42, { z: P ? -5.4 : -6.2, ry: Math.PI * 2, lift: 1 }),
      K(5.2, { z: -15, ry: Math.PI * 2, lift: 1 }),
    ];
  }
  function sample(c) {
    const k = keys();
    let i = 0;
    while (i < k.length - 2 && c > k[i + 1].c) i++;
    const a = k[i], b = k[i + 1], t = clamp((c - a.c) / (b.c - a.c)), e = ease(t), o = {};
    for (const n in a) o[n] = mix(a[n], b[n], n === 'z' && a.c >= 3.34 ? t : e);
    return o;
  }

  function frame({ chapter = 0, time = 10, intro = 10, px = 0, py = 0 } = {}) {
    const s = sample(chapter);
    // Opening reveal: tight on the lit edge, then pull back into the hero composition.
    const hold = 1 - span(chapter, 0, 0.25);
    const e = mix(1, span(intro, 0.55, 2.5), hold);
    s.z = mix(fit * 0.4, s.z, e); s.tx = mix(-1.25, s.tx, e); s.ty = mix(1.15, s.ty, e);
    s.sx = mix(0.5, s.sx, e); s.sy = mix(portrait ? 0.34 : 0.48, s.sy, e); s.ry = mix(-1.22, s.ry, e); s.rx = mix(0.16, s.rx, e);

    const reveal = mix(1, span(intro, 0, 1.4), hold);
    renderer.toneMappingExposure = 0.28 + 0.82 * reveal;
    const along = clamp(intro / 1.7);
    const sweepOn = Math.sin(along * Math.PI) * hold;
    const ang = mix(2.9, 0.15, ease(along));
    const idle = (1 - span(chapter, 0.2, 0.8)) * e;

    coin.rotation.set(s.rx + Math.sin(time * 0.37) * 0.025 + py * 0.09, s.ry + (Math.sin(time * 0.5) * 0.09 * idle) + px * 0.17, -0.05 * (1 - span(chapter, 0, 1)));
    coinRig.position.set(0, s.lift * 9 + Math.sin(time * 0.8) * 0.045 * idle, -s.lift * 3);
    coinRig.visible = s.lift < 0.995;
    sweep.position.set(coinRig.position.x + Math.cos(ang) * 2.5, Math.sin(ang) * 2.5, 1.1);
    sweep.intensity = 46 * sweepOn;

    rim.intensity = 1.4 * s.glow;
    bleed.intensity = 30 * s.glow;
    key.position.set(-4 + Math.sin(chapter * 1.3) * 3, 5, 6);
    scene.environmentRotation.set(0, chapter * 0.75 + px * 0.25, 0);
    halo.material.opacity = 0.24 * s.glow * reveal;
    contact.material.opacity = (1 - s.lift) * 0.9;

    const roomOn = 1 - span(chapter, 3.45, 3.85);
    for (const [m, o] of fading) m.opacity = o * roomOn;
    room.visible = roomOn > 0.01;
    halo.visible = contact.visible = room.visible;

    three0.visible = chapter > 2.55 && chapter < 4.2;
    const rise = span(chapter, 2.6, 3.05);
    three0.position.set(0, mix(-12, 0, rise), mix(-6, 0, rise));

    // the counter of the zero opens up as the camera arrives, so the flight through it reads clearly
    const open = span(chapter, 3.3, 3.92);
    three0.scale.set(1 + open * 2.1, 1 + open * 0.35, 1);

    gallery.visible = chapter > 2.9;
    if (chapter > 2) loadGallery();
    for (let i = 0; i < panes.length; i++) {
      const p = panes[i], [x, y, z] = p.userData.home;
      const k = portrait ? 0.5 : 1;
      p.position.set(x * k + Math.sin(time * 0.3 + i) * 0.05 + px * 0.1 * (i % 3), y * (portrait ? 1.35 : 1) + Math.cos(time * 0.27 + i) * 0.06, z);
      p.rotation.set(0, -x * 0.09, 0);
      p.scale.setScalar(portrait ? 0.66 : 1);
    }

    dust.position.y = Math.sin(time * 0.06) * 0.5;
    dust.rotation.y = Math.sin(time * 0.03) * 0.05;

    camera.position.set(s.tx, s.ty, s.z);
    camera.lookAt(s.tx, s.ty, s.z - 10);
    camera.setViewOffset(W, Hh, (0.5 - s.sx) * W, (0.5 - s.sy) * Hh, W, Hh);
    renderer.render(scene, camera);
  }

  return {
    renderer, resize, frame, loadGallery,
    setRatio(dpr) { renderer.setPixelRatio(dpr); renderer.setSize(W, Hh, false); },
    dispose() { renderer.dispose(); },
  };
}
