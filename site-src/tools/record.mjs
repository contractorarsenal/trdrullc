// Records a scripted visit to the local preview: node tools/record.mjs <width> <height> <dpr> <out.mp4> [hero]
// "hero" records only the opening and a sideways drag across the cards.
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chrome, sleep } from './lab.mjs';

const [W, H, DPR] = process.argv.slice(2, 5).map(Number), out = process.argv[5];
const tmp = mkdtempSync(join(tmpdir(), 'u3rec-'));
const c = await chrome(9391);
await c.size(W, H, { dpr: DPR });
const frames = [];
c.on('Page.screencastFrame', (p) => {
  const file = join(tmp, `${String(frames.length).padStart(5, '0')}.jpg`);
  writeFileSync(file, Buffer.from(p.data, 'base64'));
  frames.push({ file, t: p.metadata.timestamp });
  c.send('Page.screencastFrameAck', { sessionId: p.sessionId });
});
await c.go('about:blank', 300);
await c.send('Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: W * DPR, maxHeight: H * DPR });
await c.send('Page.navigate', { url: 'http://127.0.0.1:8790/?nopromo' });
await sleep(4300);
if (process.argv[6] === 'hero') {
  const y = Math.round(await c.ev(`document.getElementById('art').getBoundingClientRect().top+document.getElementById('art').offsetHeight/2`));
  for (const dx of [150, -300, 150]) await c.send('Input.synthesizeScrollGesture', { x: W / 2, y, xDistance: dx, yDistance: 0, gestureSourceType: 'touch', speed: 220 });
  await sleep(1500);
} else await c.ev(`(async()=>{
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  const move=(to,ms)=>new Promise(res=>{const from=scrollY,t0=performance.now();const f=n=>{const t=Math.min(1,(n-t0)/ms);scrollTo({top:from+(to-from)*ease(t),behavior:'instant'});t<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)});
  const hold=ms=>new Promise(r=>setTimeout(r,ms));
  const top=el=>el.getBoundingClientRect().top+scrollY;
  const $=q=>document.querySelector(q);
  const go=async(q,off,ms,h)=>{await move(top($(q))-off,ms);await hold(h)};
  await hold(600);
  await go('#what',0,1200,900);
  for(const t of ['calls','community','workshops']){$('#tab-'+t).click();await hold(850)}
  await go('#pricing',0,1100,1500);
  await go('.calls-plan .plan-cta',innerHeight*.6,1200,1000);
  await go('#trenches',0,1100,3000);
  await go('.how',80,1200,1700);
  await go('.community',90,1200,3200);
  await go('.videos',90,1300,2800);
  if(innerWidth<700){$('.videos').scrollBy({left:320,behavior:'smooth'});await hold(1800)}
  await go('#faq',0,1100,1000);
  await go('#join',innerHeight*.2,1000,900);
  const p=$('#promo'),i=p.querySelector('img');if(!p.hasAttribute('data-off')){i.src=i.dataset.src;p.showModal();await hold(2600)}
})()`);
await c.send('Page.stopScreencast');
const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? f.t + 0.04) - f.t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`;
writeFileSync(join(tmp, 'list.txt'), list);
const vw = DPR > 1 ? W * 2 : W;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'), '-vf', `scale=${vw}:-2,fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', out]);
const secs = frames.at(-1).t - frames[0].t;
console.log(`${out}: ${secs.toFixed(1)}s, ${frames.length} captured frames (${(frames.length / secs).toFixed(0)}/s)`);
c.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
