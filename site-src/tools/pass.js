// The two membership passes, modelled in 3D and baked to transparent images by tools/bake.mjs.
import {
  ACESFilmicToneMapping, DirectionalLight, PerspectiveCamera, PointLight, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { ORANGE, buildCard, studioEnvironment } from '../scene/kit.js';

export async function renderPass(canvas, kind) {
  await document.fonts.load('100px Anton');
  await document.fonts.load('600 40px "Barlow Condensed"');
  const full = kind !== 'calls'; /* 'hero' is the Full Access card without its payment line */
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(720, 960, false);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new PerspectiveCamera(26, 720 / 960, 0.1, 60);
  camera.position.set(0, 0, 13.4);

  const card = buildCard(full ? 'full' : 'calls', { payLine: kind !== 'hero' });
  card.rotation.set(0.05, -0.36, full ? 0.035 : -0.035);
  scene.add(card);
  const key = new DirectionalLight(0xffffff, full ? 1.4 : 1.1); key.position.set(-3, 4, 6);
  const glow = new PointLight(full ? ORANGE : 0xffffff, full ? 22 : 10, 12, 1.8); glow.position.set(2.6, -2.2, 1.6);
  scene.add(key, glow);
  renderer.render(scene, camera);
  return canvas.toDataURL('image/webp', 0.88);
}
