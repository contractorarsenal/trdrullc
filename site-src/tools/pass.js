// The two membership passes, modelled in 3D and baked to transparent images by tools/bake.mjs.
import {
  ACESFilmicToneMapping, Color, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, PointLight, Scene, Shape, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { ORANGE, brushed, canvasTex, extrudeGlyph, studioEnvironment } from '../scene/kit.js';

export async function renderPass(canvas, kind) {
  await document.fonts.load('100px Anton');
  await document.fonts.load('600 40px "Barlow Condensed"');
  const full = kind === 'full';
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(720, 960, false);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(26, 720 / 960, 0.1, 60);
  camera.position.set(0, 0, 13.4);

  const w = 3.3, h = 4.8, r = 0.16, s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - 0.5, -h / 2); s.lineTo(w / 2, -h / 2 + 0.5); s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const bodyGeo = new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.045, bevelSegments: 3 });
  bodyGeo.translate(0, 0, -0.08);
  const rough = brushed(1024, { circular: false, base: full ? 0.36 : 0.42 });
  rough.repeat.set(0.3, 0.22);
  const metal = new MeshStandardMaterial({ color: full ? 0x2c2c31 : 0x8b8d93, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: rough, bumpScale: 0.5 });
  const side = new MeshStandardMaterial({ color: full ? 0x3c3030 : 0xb9bbc0, metalness: 1, roughness: 0.3 });
  const card = new Group();
  card.add(new Mesh(bodyGeo, [metal, side]));

  const art = canvasTex(990, 1440, (g, cw, ch) => {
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
    const strip = new Mesh(new PlaneGeometry(0.07, h - 1.1), new MeshStandardMaterial({ color: 0x220a05, emissive: new Color(ORANGE), emissiveIntensity: 2 }));
    strip.position.set(w / 2 - 0.2, 0.1, 0.132);
    card.add(strip);
  }
  card.rotation.set(0.05, -0.36, full ? 0.035 : -0.035);
  scene.add(card);
  const key = new DirectionalLight(0xffffff, full ? 1.4 : 1.1); key.position.set(-3, 4, 6);
  const glow = new PointLight(full ? ORANGE : 0xffffff, full ? 22 : 10, 12, 1.8); glow.position.set(2.6, -2.2, 1.6);
  scene.add(key, glow);
  renderer.render(scene, camera);
  return canvas.toDataURL('image/webp', 0.88);
}
