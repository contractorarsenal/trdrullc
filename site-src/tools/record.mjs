// Records a scripted visit to the local preview: node tools/record.mjs <width> <height> <dpr> <out.mp4>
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
await c.ev(`(async()=>{
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  const move=(to,ms)=>new Promise(res=>{const from=scrollY,t0=performance.now();const f=n=>{const t=Math.min(1,(n-t0)/ms);scrollTo({top:from+(to-from)*ease(t),behavior:'instant'});t<1?requestAnimationFrame(f):res()};requestAnimationFrame(f)});
  const hold=ms=>new Promise(r=>setTimeout(r,ms));
  const j=document.getElementById('journey').offsetTop, b=[...document.querySelectorAll('[data-beat]')];
  const top=el=>el.getBoundingClientRect().top+scrollY;
  for(const [i,f,ms,h] of [[1,0,2600,900],[2,0,2600,800],[3,0,2600,700],[3,.72,2000,0],[4,.05,1500,0],[4,.38,2000,900]]){const t=b.map(x=>x.offsetTop);await move(j+t[i]+b[i].offsetHeight*f,ms);await hold(h)}
  await move(top(document.getElementById('era')),1700);await hold(1300);
  await move(top(document.getElementById('ch-calls')),2600);await hold(700);
  document.getElementById('rail').scrollBy({left:innerWidth*.8,behavior:'smooth'});await hold(1000);
  await move(top(document.getElementById('ch-community')),1800);await hold(900);
  const s=document.querySelectorAll('.steps li');
  await move(top(s[0])-innerHeight*.5,2400);await hold(500);
  await move(top(s[3])-innerHeight*.5,2600);await hold(1800);
  await move(top(document.getElementById('reel'))-innerHeight*.2,2200);await hold(900);
  await move(top(document.querySelector('.plans'))-80,2000);await hold(1600);
  await move(top(document.querySelector('.plan-cta'))-innerHeight*.55,1800);await hold(1200);
})()`);
await c.send('Page.stopScreencast');
const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? f.t + 0.04) - f.t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`;
writeFileSync(join(tmp, 'list.txt'), list);
const vw = DPR > 1 ? W * 2 : W;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'), '-vf', `scale=${vw}:-2,fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', out]);
const secs = frames.at(-1).t - frames[0].t;
console.log(`${out}: ${secs.toFixed(1)}s, ${frames.length} captured frames (${(frames.length / secs).toFixed(0)}/s)`);
c.close(); rmSync(tmp, { recursive: true, force: true }); process.exit(0);
