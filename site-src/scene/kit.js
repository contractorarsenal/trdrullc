// Shared building blocks for the Trader U 3.0 scene: textures, glyph shapes, coin and studio reflections.
import {
  CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, Shape, ShapePath, SRGBColorSpace,
} from 'three';
import GLYPHS from './glyphs.json';

export const ORANGE = 0xff5a36;

// Deterministic noise so every visit and every baked still looks the same.
export function rng(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function canvasTex(w, h, draw, { srgb = false, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Roughness map for machined titanium: turned brush marks, a few scratches, soft handling smudges.
export function brushed(size, { circular = true, base = 0.36 } = {}) {
  return canvasTex(size, size, (g) => {
    const r = rng(7), v = Math.round(base * 255);
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 1.6; i++) {
      const s = v + (r() - 0.5) * 90;
      g.strokeStyle = `rgba(${s},${s},${s},.55)`; g.lineWidth = r() * 1.4 + 0.3;
      g.beginPath();
      if (circular) { const a = r() * 6.283; g.arc(size / 2, size / 2, r() * size * 0.72, a, a + r() * 1.6 + 0.2); }
      else { const x = r() * size, y = r() * size; g.moveTo(x, y); g.lineTo(x + r() * size * 0.5, y + (r() - 0.5) * 2); }
      g.stroke();
    }
    for (let i = 0; i < 34; i++) {
      const x = r() * size, y = r() * size, a = r() * 6.283, l = r() * size * 0.09 + 6;
      g.strokeStyle = `rgba(225,225,225,${0.25 + r() * 0.4})`; g.lineWidth = r() * 1.1 + 0.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 22; i++) {
      const x = r() * size, y = r() * size, rad = r() * size * 0.12 + 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(190,190,190,${r() * 0.14})`); gr.addColorStop(1, 'rgba(190,190,190,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, { repeat: true });
}

export function concrete(size, tone = 58, seed = 3) {
  return canvasTex(size, size, (g) => {
    const r = rng(seed);
    g.fillStyle = `rgb(${tone},${tone},${tone + 2})`; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = r() * size, y = r() * size, rad = r() * size * 0.11 + 8, l = r() > 0.5 ? 255 : 0;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${l},${l},${l},${r() * 0.07})`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < size * 14; i++) {
      const l = r() > 0.5 ? 210 : 0;
      g.fillStyle = `rgba(${l},${l},${l},${r() * 0.2})`; g.fillRect(r() * size, r() * size, r() * 2 + 0.5, r() * 2 + 0.5);
    }
    // cast-panel seams and form-tie holes
    g.fillStyle = 'rgba(0,0,0,.5)';
    for (let i = 1; i < 3; i++) { g.fillRect((size / 3) * i, 0, 2, size); }
    g.fillRect(0, size * 0.52, size, 2);
    for (let x = 0; x < 3; x++) for (const fy of [0.12, 0.4, 0.66, 0.92]) for (const fx of [0.18, 0.82]) {
      g.beginPath(); g.arc((x + fx) * (size / 3), fy * size, size * 0.007, 0, 6.283); g.fill();
    }
  }, { srgb: true, repeat: true });
}

// Brand glyphs (Anton outlines, generated at build time) as three.js shapes, baseline at y = 0, cap height = 1.
export function glyphShapes(ch) {
  const gl = GLYPHS.glyphs[ch], k = 1 / GLYPHS.cap, sp = new ShapePath();
  for (const c of gl.c) {
    if (c[0] === 'M') sp.moveTo(c[1] * k, c[2] * k);
    else if (c[0] === 'L') sp.lineTo(c[1] * k, c[2] * k);
    else if (c[0] === 'Q') sp.quadraticCurveTo(c[1] * k, c[2] * k, c[3] * k, c[4] * k);
    else if (c[0] === 'C') sp.bezierCurveTo(c[1] * k, c[2] * k, c[3] * k, c[4] * k, c[5] * k, c[6] * k);
  }
  return { shapes: sp.toShapes(false), advance: gl.a * k };
}

export function extrudeGlyph(ch, height, depth, bevel, curve = 8) {
  const { shapes, advance } = glyphShapes(ch);
  const geo = new ExtrudeGeometry(shapes, {
    depth: depth / height, bevelEnabled: true, bevelThickness: bevel / height, bevelSize: bevel / height,
    bevelSegments: 2, curveSegments: curve,
  });
  geo.scale(height, height, height);
  return { geo, advance: advance * height };
}

// The membership card, used live in the hero and baked for pricing and the popup.
export const CARD = { w: 3.3, h: 4.8 };
export function buildCard(kind, { tex = 1 } = {}) {
  const full = kind === 'full', { w, h } = CARD, r = 0.16, s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - 0.5, -h / 2); s.lineTo(w / 2, -h / 2 + 0.5); s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const bodyGeo = new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.045, bevelSegments: 3 });
  bodyGeo.translate(0, 0, -0.08);
  const rough = brushed(tex > 0.8 ? 1024 : 512, { circular: false, base: full ? 0.36 : 0.42 });
  rough.repeat.set(0.3, 0.22);
  const metal = new MeshStandardMaterial({ color: full ? 0x2c2c31 : 0x8b8d93, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: rough, bumpScale: 0.5 });
  const side = new MeshStandardMaterial({ color: full ? 0x6a3a2c : 0xb9bbc0, metalness: 1, roughness: 0.28 });
  const card = new Group();
  card.add(new Mesh(bodyGeo, [metal, side]));

  const art = canvasTex(Math.round(990 * tex), Math.round(1440 * tex), (g) => {
    g.scale(tex, tex);
    const cw = 990, ch = 1440;
    const ink = full ? '#F5F3EE' : '#0B0B0D', hot = full ? '#FF5A36' : '#FFFFFF';
    g.fillStyle = hot; g.fillRect(70, 70, 180, 18);
    if (!full) { g.fillStyle = '#FFFFFF'; g.fillRect(70, 70, 850, 6); }
    g.fillStyle = ink; g.textBaseline = 'alphabetic';
    g.font = '92px Anton'; g.fillText('TRADER U', 70, 200);
    g.textAlign = 'right'; g.fillStyle = full ? '#FF5A36' : ink; g.fillText('3.0', cw - 70, 200); g.textAlign = 'left';
    g.fillStyle = ink; g.font = '150px Anton';
    g.fillText(full ? 'FULL' : 'CALLS', 70, ch - 330); g.fillStyle = full ? '#FF5A36' : '#FFFFFF'; g.fillText(full ? 'ACCESS' : 'ONLY', 70, ch - 170);
    g.fillStyle = ink; g.font = '600 46px "Barlow Condensed"';
    g.letterSpacing = '12px';
    g.fillText(full ? 'ONE-TIME PAYMENT' : 'BILLED EVERY 14 DAYS', 70, ch - 76);
  }, { srgb: true });
  art.anisotropy = 8;
  const face = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: art, transparent: true, metalness: 0.35, roughness: 0.36, emissive: new Color(0xffffff), emissiveMap: art, emissiveIntensity: full ? 0.22 : 0.08 }));
  face.position.z = 0.128;
  card.add(face);

  const u = extrudeGlyph('U', 1.55, 0.1, 0.03, 16);
  u.geo.computeBoundingBox();
  const b = u.geo.boundingBox;
  u.geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, 0);
  const emblem = new Mesh(u.geo, full
    ? new MeshStandardMaterial({ color: 0xff6b3d, metalness: 0.45, roughness: 0.4, emissive: new Color(0xff4a1c), emissiveIntensity: 0.42 })
    : new MeshStandardMaterial({ color: 0xf4f4f6, metalness: 0.9, roughness: 0.3 }));
  emblem.position.set(0, 0.42, 0.13);
  card.add(emblem);
  if (full) {
    const strip = new Mesh(new PlaneGeometry(0.05, h - 2.1), new MeshStandardMaterial({ color: 0x220a05, emissive: new Color(ORANGE), emissiveIntensity: 2 }));
    strip.position.set(w / 2 - 0.2, -0.3, 0.129);
    card.add(strip);
  }
  return card;
}

// Reflections come from a small studio of light panels, pre-filtered once.
export function studioEnvironment(renderer) {
  const s = new Scene();
  s.background = new Color(0x09090b);
  const panel = (w, h, color, k, x, y, z) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(9, 2.2, 0xffffff, 3.4, 0, 6.5, 3);
  panel(1.1, 8, 0xffffff, 2.2, -6.5, 1, 3);
  panel(0.5, 7, ORANGE, 6, 6, 0, 2);
  panel(3, 3, 0xffffff, 0.5, 3.5, 3, 7);
  panel(7, 0.4, 0xffffff, 3, 0, 2.5, -7);
  panel(0.35, 5, 0xffffff, 1.6, 5, 1, -4);
  panel(12, 12, 0x3a2a24, 0.6, 0, -8, 0);
  for (let i = 0; i < 5; i++) panel(0.5, 0.5, 0xffffff, 4, -5 + i * 2.5, 5, -5);
  const pm = new PMREMGenerator(renderer);
  const map = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return map;
}
