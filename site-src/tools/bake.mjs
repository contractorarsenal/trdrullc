// Renders everything that is baked from the 3D scene: fallback stills and loops, membership passes,
// promotion artwork and the share image.  Run after a scene change: node tools/bake.mjs
import { build } from 'esbuild';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, chrome, ROOT, sleep } from './lab.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'u3bake-'));
const fx = ROOT + 'assets/fx/';
const js = ROOT + 'assets/js/';
await build({ entryPoints: [ROOT + 'site-src/scene/main.js'], bundle: true, format: 'esm', minify: true, outfile: js + 'scene.js' });
await build({ entryPoints: [ROOT + 'site-src/tools/pass.js'], bundle: true, format: 'esm', nodePaths: [ROOT + 'site-src/node_modules'], outfile: tmp + '/pass.js' });
const { readFileSync } = await import('node:fs');
const passCode = readFileSync(tmp + '/pass.js', 'utf8');

const srv = await serve(8803), c = await chrome(9383);
const png = (file, dataUrl) => writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const boot = async (w, h) => {
  await c.size(w, h, { mobile: false });
  await c.go(srv.url + '/lab', 400);
  await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}@font-face{font-family:"Barlow Condensed";src:url(/assets/fonts/barlow-600.woff2);font-weight:600}body{margin:0;background:#000}</style>';
    document.body.innerHTML='<canvas id=c style="width:${w}px;height:${h}px;display:block"></canvas>';
    const m=await import('/assets/js/scene.js');window.s=await m.createScene({canvas:document.getElementById('c'),tier:'high',preserve:true});
    s.resize(${w},${h},1,${h > w} ? {top:70,bottom:${Math.round(h * 0.46)}} : null);await s.loadGallery();})()`);
  await sleep(200);
};
const grab = async (file, state) => png(file, await c.ev(`(s.frame(${JSON.stringify(state)}), document.getElementById('c').toDataURL('image/png'))`));

for (const [o, w, h] of [['d', 1600, 900], ['m', 720, 1280]]) {
  await boot(w, h);
  for (const [name, chapter] of [['hero', 0], ['engrave', 0.95], ['edge', 2], ['three', 3.05], ['inside', 4.42]]) {
    await grab(tmp + '/s.png', { chapter, time: 2, intro: 10 });
    ff('-i', tmp + '/s.png', '-q:v', '5', `${fx}${name}-${o}.jpg`);
  }
  // seamless loop: the coin sways through one full period
  const n = 120;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    await grab(`${tmp}/${o}${String(i).padStart(3, '0')}.png`, { chapter: 0, time: 0, intro: 10, px: Math.sin(a) * 0.7, py: Math.sin(a * 2) * 0.25 });
  }
  ff('-framerate', '24', '-i', `${tmp}/${o}%03d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'slow', '-movflags', '+faststart', '-an', `${fx}loop-${o}.mp4`);
}
// promotion artwork: the coin, portrait
await boot(900, 1100);
await c.ev(`s.resize(900,1100,1,{top:150,bottom:900})`);
await grab(tmp + '/s.png', { chapter: 0, time: 2, intro: 10 });
ff('-i', tmp + '/s.png', '-q:v', '4', fx + 'promo.jpg');

for (const kind of ['full', 'calls']) {
  await c.go(srv.url + '/lab', 400);
  await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}@font-face{font-family:"Barlow Condensed";src:url(/assets/fonts/barlow-600.woff2);font-weight:600}</style>';
    const u=URL.createObjectURL(new Blob([${JSON.stringify(passCode)}],{type:'text/javascript'}));window.m=await import(u);})()`);
  png(`${fx}pass-${kind}.webp`, await c.ev(`m.renderPass(document.createElement('canvas'),'${kind}')`));
}

// share image: the coin with the headline
await c.size(1200, 630, { mobile: false });
await c.go(srv.url + '/lab', 400);
await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#070708 url(/assets/fx/hero-d.jpg) center/cover;color:#F5F3EE;font-family:Anton;text-transform:uppercase}div{position:absolute;left:64px}em{font-style:normal;color:#FF5A36}</style>';
  document.body.innerHTML='<div style="top:0;left:0;width:1200px;height:630px;background:linear-gradient(0deg,rgba(7,7,8,.95),transparent 62%)"></div><div style="top:48px;font-size:42px">Trader U <span style="background:#FF5A36;color:#070708;padding:0 10px">3.0</span></div><div style="bottom:48px;font-size:92px;line-height:1.02;white-space:nowrap">Everyone sees the pump.<br><em>Few understand the coin.</em></div>';
  await document.fonts.load('92px Anton');})()`);
await sleep(700);
await c.shot(ROOT + 'assets/img/og.jpg');
console.log('errors', JSON.stringify(c.errors.filter((e) => !/favicon/.test(e))));
c.close(); srv.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
