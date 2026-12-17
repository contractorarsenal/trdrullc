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
for (const kind of ['full', 'calls', 'hero']) {
  await c.go(srv.url + '/lab', 400);
  await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}@font-face{font-family:"Barlow Condensed";src:url(/assets/fonts/barlow-600.woff2);font-weight:600}</style>';
    const u=URL.createObjectURL(new Blob([${JSON.stringify(passCode)}],{type:'text/javascript'}));window.m=await import(u);})()`);
  png(`${fx}pass-${kind}.webp`, await c.ev(`m.renderPass(document.createElement('canvas'),'${kind}')`));
}

// the coin: sprite sheet plus a still for reduced motion and data saver
await build({ entryPoints: [ROOT + 'site-src/tools/coin.js'], bundle: true, format: 'esm', nodePaths: [ROOT + 'site-src/node_modules'], outfile: tmp + '/coin.js' });
await c.go(srv.url + '/lab', 400);
const coin = await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}</style>';
  const u=URL.createObjectURL(new Blob([${JSON.stringify(readFileSync(tmp + '/coin.js', 'utf8'))}],{type:'text/javascript'}));return (await import(u)).renderCoinSheet();})()`);
png(fx + 'coin-sheet.webp', coin.sheet); png(fx + 'coin.webp', coin.still);

// share image: the two cards with the headline
await c.size(1200, 630, { mobile: false });
await c.go(srv.url + '/lab', 400);
await c.ev(`(async()=>{document.head.innerHTML='<style>@font-face{font-family:Anton;src:url(/assets/fonts/anton-400.woff2)}body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(55% 70% at 76% 45%,#2a1510,#070708 70%);color:#F5F3EE;font-family:Anton;text-transform:uppercase}div{position:absolute;left:64px}img{position:absolute;filter:drop-shadow(0 30px 34px #000)}em{font-style:normal;color:#FF5A36}</style>';
  document.body.innerHTML='<img src="/assets/fx/pass-calls.webp" style="height:470px;left:830px;top:60px;transform:rotate(6deg)"><img src="/assets/fx/pass-full.webp" style="height:560px;left:640px;top:40px"><div style="top:56px;font-size:40px">Trader U <span style="background:#FF5A36;color:#070708;padding:0 10px">3.0</span></div><div style="bottom:52px;font-size:74px;line-height:1.06;white-space:nowrap">Know what<br>you’re buying.<br><em>Know when<br>to get out.</em></div>';
  await document.fonts.load('92px Anton');await Promise.all([...document.images].map(i=>i.decode()));})()`);
await sleep(500);
await c.shot(ROOT + 'assets/img/og.jpg');
console.log('errors', JSON.stringify(c.errors.filter((e) => !/favicon/.test(e))));
c.close(); srv.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
