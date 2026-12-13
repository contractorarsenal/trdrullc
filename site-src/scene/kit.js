// Shared building blocks for the Trader U 3.0 scene: textures, glyph shapes, coin and studio reflections.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator,
  RepeatWrapping, RingGeometry, Scene, ShapePath, SRGBColorSpace, TorusGeometry, Vector2, DirectionalLight,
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

export { BoxGeometry, DirectionalLight };
