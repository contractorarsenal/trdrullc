// The hero: the two Trader U 3.0 membership cards on a transparent canvas, so the page background runs
// straight through behind them. There is no floor or wall, so nothing can leave a seam or a ghost copy.
// frame() is a pure function of (intro, time, scroll, pointer), so tests are repeatable.
import {
  ACESFilmicToneMapping, DirectionalLight, Group, PerspectiveCamera, PointLight, Scene, SRGBColorSpace,
  Vector3, WebGLRenderer,
} from 'three';
import { CARD, ORANGE, buildCard, studioEnvironment } from './kit.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const span = (v, a, b) => ease(clamp((v - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;
// room the resting pair needs, in world units, including float and pointer movement
const NEED_W = 5.5, NEED_H = 6.0, SOLO_H = CARD.h * 1.22;

export async function createScene({ canvas, tier = 'high' }) {
  if (document.fonts && document.fonts.load) {
    await Promise.all([document.fonts.load('100px Anton'), document.fonts.load('600 40px "Barlow Condensed"')]).catch(() => {});
  }
  const high = tier === 'high';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(26, 1, 0.1, 90);
  const key = new DirectionalLight(0xfff4ea, 1.35); key.position.set(-3, 4, 6);
  const rim = new DirectionalLight(ORANGE, 1.6); rim.position.set(6, -1, -2);
  const glow = new PointLight(ORANGE, 22, 12, 1.8); glow.position.set(2.6, -2.2, 1.6);
  const sweep = new PointLight(0xffb08a, 0, 9, 1.6);
  scene.add(key, rim, glow, sweep);

  const tex = high ? 1 : 0.66;
  const solo = 'solo' in canvas.dataset; // Full Access alone, centred
  const full = buildCard('full', { tex, payLine: false }), starter = solo ? null : buildCard('calls', { tex });
  const held = solo ? [full] : [full, starter];
  const cards = new Group(); cards.add(...held); scene.add(cards);

  let W = 1, H = 1, dist = 16;
  /* compact: phones, where the pair fills more of its area and fans out to use the width */
  let compact = false;
  function resize(w, h, dpr, phone) {
    compact = !!phone;
    W = Math.max(1, w); H = Math.max(1, h);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const perUnit = Math.min(W / (solo ? 3.6 : compact ? 5.8 : NEED_W), H / (solo ? SOLO_H : compact ? 5.65 : NEED_H));
    dist = H / (2 * Math.tan((camera.fov * Math.PI) / 360) * perUnit);
  }

  function frame({ intro = 10, time = 0, scroll = 0, px = 0, py = 0 } = {}) {
    // 0 to 1.9s: ease back from slightly close, never cropping the cards. 0.9 to 2.1s: the silver card comes out from behind.
    const pull = span(intro, 0.2, 1.9), out = span(intro, 0.9, 2.1);
    renderer.toneMappingExposure = mix(0.45, compact ? 1.22 : 1.1, span(intro, 0, 0.9));

    // the pair is centred as a group: Full Access in front and left, Starter behind and right
    full.position.set(solo ? 0 : mix(0, compact ? -0.66 : -0.55, out), Math.sin(time * 0.9) * 0.06 * pull - 0.08, 0.35);
    full.rotation.set(
      0.04 + Math.sin(time * 0.6) * 0.015 * pull + py * 0.14,
      mix(compact ? -0.55 : -0.8, -0.3, pull) + Math.sin(time * 0.5) * 0.06 * pull + px * 0.3 + scroll * 0.45,
      0.035,
    );
    if (starter) {
    starter.position.set(mix(0, compact ? 1.02 : 0.82, out), mix(-0.08, compact ? 0.2 : 0.28, out) + Math.sin(time * 0.8 + 1.7) * 0.07 * pull, mix(-0.6, -0.95, out));
    starter.rotation.set(
      0.03 + py * 0.09,
      mix(-0.3, -0.36, out) + Math.sin(time * 0.45 + 1) * 0.06 * pull + px * 0.22 + scroll * 0.3,
      mix(0.035, compact ? -0.16 : -0.09, out),
    );
    }

    const along = clamp(intro / 1.8), ang = mix(2.7, 0.2, ease(along));
    sweep.position.set(Math.cos(ang) * 2.6, Math.sin(ang) * 2.6, 1.3);
    sweep.intensity = 40 * Math.sin(along * Math.PI) + 5;
    scene.environmentRotation.set(0, px * 0.35 + scroll * 0.9 + Math.sin(time * 0.25) * 0.12, 0);

    const tx = mix(0.1, 0, pull), ty = 0;
    camera.position.set(tx, ty, mix(dist * (compact ? 1 : 0.97), dist, pull));
    camera.lookAt(tx, ty, 0);
    renderer.render(scene, camera);
  }

  // screen rectangle of the cards inside the canvas, in CSS pixels (used by the layout tests)
  const v = new Vector3();
  function bounds() {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    cards.updateMatrixWorld(true);
    for (const card of held) {
      for (const x of [-CARD.w / 2, CARD.w / 2]) for (const y of [-CARD.h / 2, CARD.h / 2]) {
        v.set(x, y, 0.13).applyMatrix4(card.matrixWorld).project(camera);
        const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); b = Math.max(b, sy);
      }
    }
    return { l, t, r, b, w: W, h: H };
  }

  return { renderer, resize, frame, bounds, dispose() { renderer.dispose(); } };
}
