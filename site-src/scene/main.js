// The hero: the two Trader U 3.0 membership cards in a dark studio.
// frame() is a pure function of (intro, time, scroll, pointer), so stills and tests are repeatable.
import {
  ACESFilmicToneMapping, AdditiveBlending, BufferGeometry, Color, DirectionalLight,
  Float32BufferAttribute, FogExp2, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, PointLight, Points, PointsMaterial, Scene, Sprite, SpriteMaterial, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { CARD, ORANGE, buildCard, canvasTex, concrete, rng, studioEnvironment } from './kit.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (v, a, b) => ease(clamp((v - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;
const FLOOR = -3.25;

export async function createScene({ canvas, tier = 'high', preserve = false }) {
  if (document.fonts && document.fonts.load) {
    await Promise.all([document.fonts.load('100px Anton'), document.fonts.load('600 40px "Barlow Condensed"')]).catch(() => {});
  }
  const high = tier === 'high';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  scene.background = new Color(0x070708);
  scene.fog = new FogExp2(0x070708, 0.016);
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(26, 1, 0.1, 90);

  const key = new DirectionalLight(0xfff4ea, 1.35); key.position.set(-3, 4, 6);
  const rim = new DirectionalLight(ORANGE, 1.6); rim.position.set(6, -1, -2);
  const glow = new PointLight(ORANGE, 22, 12, 1.8); glow.position.set(2.6, -2.2, 1.6);
  const sweep = new PointLight(0xffb08a, 0, 9, 1.6);
  scene.add(key, rim, glow, sweep);

  // ── Studio: a concrete wall, overhead strips, orange spill and a polished floor ──
  const wallTex = concrete(high ? 1024 : 512, 40); wallTex.repeat.set(1.6, 1);
  const wall = new Mesh(new PlaneGeometry(60, 44), new MeshStandardMaterial({ map: wallTex, roughness: 0.93, envMapIntensity: 0.1 }));
  wall.position.set(0, 4, -9);
  scene.add(wall);
  const soft = (inner, outer) => canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, inner); r.addColorStop(1, outer);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }, { srgb: true });
  const halo = new Sprite(new SpriteMaterial({ map: soft('rgba(255,90,54,1)', 'rgba(255,90,54,0)'), blending: AdditiveBlending, depthWrite: false, opacity: 0.26 }));
  halo.scale.set(13, 9, 1); halo.position.set(0.6, -1, -7);
  scene.add(halo);
  // the floor is slightly see-through so a mirrored copy of the cards reads as a reflection
  const floor = new Mesh(new PlaneGeometry(60, 40), new MeshBasicMaterial({ color: 0x070708, transparent: true, opacity: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 8);
  scene.add(floor);
  const shade = new MeshBasicMaterial({ map: soft('rgba(0,0,0,.9)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false });
  const shadow = new Mesh(new PlaneGeometry(6.4, 2.2), shade);
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0.3, FLOOR + 0.01, 0);
  scene.add(shadow);

  const dustPos = [], r = rng(41);
  for (let i = 0; i < (high ? 450 : 150); i++) dustPos.push((r() - 0.5) * 18, r() * 9 - 3, r() * 16 - 8);
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new Float32BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ size: 0.035, map: soft('rgba(255,225,205,1)', 'rgba(255,225,205,0)'), transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);

  // ── The cards ──
  const tex = high ? 1 : 0.66;
  const full = buildCard('full', { tex }), calls = buildCard('calls', { tex });
  const cards = new Group(); cards.add(full, calls); scene.add(cards);
  let mirror = null, fullM = null, callsM = null;
  if (high) {
    fullM = full.clone(); callsM = calls.clone();
    mirror = new Group(); mirror.add(fullM, callsM);
    mirror.scale.y = -1; mirror.position.y = 2 * FLOOR;
    scene.add(mirror);
  }

  let W = 1, H = 1, dist = 16, cx = 0, cy = 0;
  // box: where on the canvas, in CSS pixels, the pair of cards has to sit
  function resize(w, h, dpr, box) {
    W = w; H = h;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const b = box || { x: w / 2, y: 0, w: w / 2, h };
    const perUnit = Math.min(b.w / 5.5, b.h / (CARD.h + 1.0));
    dist = h / (2 * Math.tan((camera.fov * Math.PI) / 360) * perUnit);
    cx = b.x + b.w / 2; cy = b.y + b.h / 2;
  }

  function frame({ intro = 10, time = 0, scroll = 0, px = 0, py = 0 } = {}) {
    // 0 to 1.9s: start tight on the metal, then pull back. 0.9 to 2.1s: the silver card comes out from behind.
    const pull = span(intro, 0.2, 1.9), out = span(intro, 0.9, 2.1);
    renderer.toneMappingExposure = mix(0.45, 1.1, span(intro, 0, 0.9));
    const idle = pull;

    full.position.set(mix(0, -0.62, out), Math.sin(time * 0.9) * 0.07 * idle, 0.35);
    full.rotation.set(
      0.04 + Math.sin(time * 0.6) * 0.015 * idle + py * 0.16,
      mix(-1.0, -0.34, pull) + Math.sin(time * 0.5) * 0.07 * idle + px * 0.34 + scroll * 0.55,
      0.035,
    );
    calls.position.set(mix(-0.1, 1.45, out) + scroll * 0.7, mix(0, 0.34, out) + Math.sin(time * 0.8 + 1.7) * 0.09 * idle, mix(-0.6, -0.95, out));
    calls.rotation.set(
      0.03 + py * 0.1,
      mix(-0.34, -0.42, out) + Math.sin(time * 0.45 + 1) * 0.07 * idle + px * 0.24 + scroll * 0.35,
      mix(0.035, -0.1, out),
    );
    if (mirror) {
      for (const [m, src] of [[fullM, full], [callsM, calls]]) { m.position.copy(src.position); m.rotation.copy(src.rotation); }
    }

    const along = clamp(intro / 1.8);
    const ang = mix(2.7, 0.2, ease(along));
    sweep.position.set(Math.cos(ang) * 2.6, Math.sin(ang) * 2.6, 1.3);
    sweep.intensity = 40 * Math.sin(along * Math.PI) + 5;
    scene.environmentRotation.set(0, px * 0.35 + scroll * 0.9 + Math.sin(time * 0.25) * 0.12, 0);
    dust.position.y = Math.sin(time * 0.06) * 0.5;

    // the opening looks at the top of the orange U, then settles on the pair
    const tx = mix(0.2, 0, pull), ty = mix(1.0, 0, pull);
    camera.position.set(tx, ty, mix(dist * 0.46, dist, pull) * (1 + scroll * 0.14));
    camera.lookAt(tx, ty, 0);
    const sx = mix(mix(W * 0.5, cx, 0.8), cx, pull), sy = cy;
    camera.setViewOffset(W, H, W / 2 - sx, H / 2 - sy, W, H);
    renderer.render(scene, camera);
  }

  return { renderer, resize, frame, dispose() { renderer.dispose(); } };
}
