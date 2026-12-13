// Renders single states of the scene to JPEGs for art direction: node tools/harness.mjs <outdir>
import { build } from 'esbuild';
import { serve, chrome, ROOT, sleep } from './lab.mjs';

const out = process.argv[2];
await build({ entryPoints: [ROOT + 'site-src/scene/main.js'], bundle: true, format: 'esm', outfile: ROOT + 'assets/js/scene.js', minify: true });
const srv = await serve(8802), c = await chrome(9381);
const boot = (w, h) => `(async()=>{document.open();document.write('<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}body{margin:0;background:#000}</style><canvas id=c style="width:${w}px;height:${h}px;display:block"></canvas>');document.close();
 const m=await import('/assets/js/scene.js');window.s=await m.createScene({canvas:document.getElementById('c'),tier:'high',preserve:true});s.resize(${w},${h},1);await s.loadGallery();return 1})()`;
for (const [name, w, h, states] of [
  ['d', 1440, 900, [['intro', 0, 0.55], ['hero', 0, 10], ['engrave', 0.95, 10], ['edge', 2, 10], ['back', 2.6, 10], ['three', 3.05, 10], ['near', 3.72, 10], ['through', 3.98, 10], ['inside', 4.42, 10]]],
  ['m', 390, 844, [['intro', 0, 0.55], ['hero', 0, 10], ['engrave', 0.95, 10], ['edge', 2, 10], ['three', 3.05, 10], ['near', 3.72, 10], ['inside', 4.42, 10]]],
]) {
  await c.size(w, h, { mobile: false });
  await c.go(srv.url + '/lab', 500);
  await c.ev(boot(w, h));
  await sleep(300);
  for (const [n, chapter, intro] of states) {
    await c.ev(`s.frame({chapter:${chapter},time:2,intro:${intro}})`);
    await c.shot(`${out}/${name}_${n}.jpg`);
  }
}
console.log('errors', JSON.stringify(c.errors));
c.close(); srv.close(); process.exit(0);
