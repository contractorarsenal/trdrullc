// The original Trader U 3.0 coin (recovered from b8a9f5e), rendered to a sprite sheet by tools/bake.mjs so the
// page can spin it without a second WebGL context.
import {
  ACESFilmicToneMapping, BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group,
  LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight, RingGeometry, Scene,
  SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer,
} from 'three';
import { ORANGE, brushed, canvasTex, extrudeGlyph, studioEnvironment } from '../scene/kit.js';

// A turned profile with crisp machining edges: one lathe per segment so normals are never averaged across corners.
function turned(points, mat, segments) {
  const g = new Group();
  for (let i = 0; i < points.length - 1; i++) {
    const geo = new LatheGeometry([new Vector2(...points[i]), new Vector2(...points[i + 1])], segments);
    geo.rotateX(Math.PI / 2);
    g.add(new Mesh(geo, mat));
  }
  return g;
}

// Reeded (ridged) edge band between z0 and z1.
function reeding(teeth, z0, z1, ro, ri, inner) {
  const p = [];
  const quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step, b = a + step * 0.58, c = a + step * 0.7, d = a + step * 0.9, e = a + step;
    const line = [[a, ro], [b, ro], [c, ri], [d, ri], [e, ro]];
    for (let j = 0; j < line.length - 1; j++) {
      const [a0, r0] = line[j], [a1, r1] = line[j + 1];
      quad(at(a0, r0, z0), at(a1, r1, z0), at(a1, r1, z1), at(a0, r0, z1));
      quad(at(a0, inner, z1), at(a0, r0, z1), at(a1, r1, z1), at(a1, inner, z1));
      quad(at(a0, inner, z0), at(a1, inner, z0), at(a1, r1, z0), at(a0, r0, z0));
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(p, 3));
  geo.computeVertexNormals();
  return geo;
}

// Lettering ring: silver-filled engraving cut into the titanium.
function ringMaterial(size, rough) {
  const paint = (g, bg, fg) => {
    g.fillStyle = bg; g.fillRect(0, 0, size, size);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${size * 0.079}px Anton, "Arial Narrow", sans-serif`;
    const radius = size * 0.448;
    const run = (text, centre) => {
      const widths = [...text].map((c) => g.measureText(c).width + size * 0.012);
      let a = centre - widths.reduce((s, w) => s + w, 0) / radius / 2;
      [...text].forEach((c, i) => {
        a += widths[i] / radius / 2;
        g.save(); g.translate(size / 2 + Math.sin(a) * radius, size / 2 - Math.cos(a) * radius); g.rotate(a);
        g.fillText(c, 0, 0); g.restore();
        a += widths[i] / radius / 2;
      });
    };
    run('TRADER  U  3.0', 0);
    run('TRADER  U  3.0', Math.PI);
    for (const a of [Math.PI / 2, -Math.PI / 2]) for (let i = -2; i <= 2; i++) {
      const t = a + i * 0.07;
      g.beginPath(); g.arc(size / 2 + Math.sin(t) * radius, size / 2 - Math.cos(t) * radius, size * 0.006, 0, 6.283); g.fill();
    }
  };
  return new MeshStandardMaterial({
    map: canvasTex(size, size, (g) => paint(g, '#38383d', '#f1eee7'), { srgb: true }),
    bumpMap: canvasTex(size, size, (g) => paint(g, '#ffffff', '#000000')), bumpScale: 5,
    metalness: 0.95, roughness: 1, roughnessMap: rough,
  });
}

export function buildCoin({ tex = 1024, teeth = 180, segments = 180 } = {}) {
  const rough = brushed(tex);
  const titanium = new MeshStandardMaterial({ color: 0x45454b, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: rough, bumpScale: 0.35 });
  const polished = new MeshStandardMaterial({ color: 0x9a989a, metalness: 1, roughness: 0.55, roughnessMap: rough });
  const edge = new MeshStandardMaterial({ color: 0x6a696e, metalness: 1, roughness: 0.34, side: DoubleSide, flatShading: true });
  const glow = new MeshStandardMaterial({ color: 0x2a0d06, emissive: new Color(ORANGE), emissiveIntensity: 1.5, roughness: 0.5 });
  const anodised = new MeshStandardMaterial({ color: 0xff6b3d, metalness: 0.45, roughness: 0.85, roughnessMap: rough, emissive: new Color(0xff4a1c), emissiveIntensity: 0.34 });
  const ring = ringMaterial(tex, rough);

  const coin = new Group();
  const face = [[1.975, 0.205], [1.92, 0.3], [1.8, 0.3], [1.755, 0.235], [1.73, 0.2], [1.67, 0.2], [1.65, 0.248], [1.3, 0.248], [1.265, 0.295], [1.2, 0.295], [1.165, 0.17], [0.001, 0.17]];
  const front = turned(face, titanium, segments);
  const back = front.clone(); back.rotation.y = Math.PI;
  coin.add(front, back);
  coin.add(new Mesh(reeding(teeth, 0.035, 0.205, 2.03, 1.978, 1.9), edge));
  coin.add(new Mesh(reeding(teeth, -0.205, -0.035, 2.03, 1.978, 1.9), edge));
  const channel = turned([[1.955, -0.04], [1.955, 0.04]], glow, segments);
  coin.add(channel);

  const u = extrudeGlyph('U', 1.42, 0.13, 0.032, 14);
  u.geo.computeBoundingBox();
  const bb = u.geo.boundingBox;
  u.geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0);
  const ringGeo = new RingGeometry(1.31, 1.645, segments, 1);
  // planar UVs across the outer diameter, so the canvas lettering sits on the ring
  const pos = ringGeo.attributes.position, uv = ringGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3.29 + 0.5, pos.getY(i) / 3.29 + 0.5);

  for (const dir of [1, -1]) {
    const side = new Group();
    const letters = new Mesh(ringGeo, ring); letters.position.z = 0.2505;
    const emblem = new Mesh(u.geo, anodised); emblem.position.z = 0.19;
    const groove = new Mesh(new TorusGeometry(1.7, 0.016, 6, segments), glow); groove.position.z = 0.208;
    side.add(letters, emblem, groove);
    for (const [radius, z] of [[1.04, 0.172], [0.97, 0.172]]) {
      const t = new Mesh(new TorusGeometry(radius, 0.009, 5, segments), polished); t.position.z = z; side.add(t);
    }
    if (dir < 0) side.rotation.y = Math.PI;
    coin.add(side);
  }
  return coin;
}

// The coin looks the same every 180 degrees, so the frames only need to cover half a turn.
export async function renderCoinSheet({ size = 260, cols = 8, rows = 6 } = {}) {
  await document.fonts.load('100px Anton');
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2); renderer.setSize(size, size, false);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMappingExposure = 1.1;
  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(24, 1, 0.1, 60);
  camera.position.set(0, 0, 10.4);
  const key = new DirectionalLight(0xfff4ea, 1.3); key.position.set(-4, 5, 6);
  const rim = new DirectionalLight(ORANGE, 2.4); rim.position.set(6, -1, -1);
  const glow = new PointLight(ORANGE, 24, 12, 1.8); glow.position.set(2.8, -2.4, 2);
  scene.add(key, rim, glow);
  const coin = buildCoin({ tex: 1024, teeth: 170, segments: 180 });
  scene.add(coin);
  const sheet = document.createElement('canvas');
  sheet.width = size * cols; sheet.height = size * rows;
  const g = sheet.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const n = cols * rows;
  let still = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    coin.rotation.set(0.1, a - 0.45, -0.04);
    renderer.render(scene, camera);
    g.drawImage(canvas, (i % cols) * size, Math.floor(i / cols) * size, size, size);
    if (i === 0) still = canvas.toDataURL('image/webp', 0.9);
  }
  return { sheet: sheet.toDataURL('image/webp', 0.78), still };
}
