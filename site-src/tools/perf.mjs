// Frame rate, offscreen pausing and transfer size, with a CPU throttle to stand in for a mid-range phone.
import { chrome, sleep } from './lab.mjs';
const c = await chrome(9389);
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__draws=0;for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=WebGL2RenderingContext.prototype[n];WebGL2RenderingContext.prototype[n]=function(...a){window.__draws++;return f.apply(this,a)}}` });
const sample = (scroll) => c.ev(`(async()=>{const d=[];let last=performance.now();const end=last+4000;const max=document.getElementById('journey').offsetHeight-innerHeight;const t0=last;
  await new Promise(res=>{const f=n=>{d.push(n-last);last=n;if(${scroll})scrollTo({top:Math.min(1,(n-t0)/4000)*max,behavior:'instant'});n<end?requestAnimationFrame(f):res()};requestAnimationFrame(f)});
  d.sort((a,b)=>a-b);return {fps:Math.round(1000*d.length/d.reduce((s,x)=>s+x,0)),p95ms:+d[Math.floor(d.length*0.95)].toFixed(1),render:document.documentElement.dataset.render}})()`);
for (const [name, w, h, dpr, throttle] of [['desktop 1440x900 @2x', 1440, 900, 2, 1], ['phone 390x844 @3x, CPU x4 slower', 390, 844, 3, 4]]) {
  await c.size(w, h, { dpr });
  await c.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await c.go('http://127.0.0.1:8790/?nopromo', 5000);
  const idle = await sample(false), moving = await sample(true);
  await c.ev(`document.getElementById('pricing').scrollIntoView({behavior:'instant'})`); await sleep(1500);
  const a = await c.ev('window.__draws'); await sleep(1500); const b = await c.ev('window.__draws');
  const bytes = await c.ev(`JSON.stringify({scene:performance.getEntriesByType('resource').filter(r=>r.name.includes('scene.js')).map(r=>r.encodedBodySize)[0],requests:performance.getEntriesByType('resource').length})`);
  console.log(name, '\n  idle', JSON.stringify(idle), '\n  scrolling the journey', JSON.stringify(moving), '\n  draw calls while offscreen:', b - a, ' ', bytes);
}
console.log('errors', JSON.stringify(c.errors.filter((e) => !/favicon/.test(e))));
c.close(); process.exit(0);
