// Screenshots the journey and every section: node tools/tour.mjs <outdir> [widthxheight ...]
import { chrome, sleep } from './lab.mjs';
const [out, ...sizes] = process.argv.slice(2);
const U = 'http://127.0.0.1:8790/?nopromo';
const c = await chrome(9385);
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  await c.size(w, h);
  await c.go(U, 4200);
  const shot = (n) => c.shot(`${out}/${w}_${n}.jpg`);
  await shot('00');
  const at = (i, f) => c.ev(`(()=>{const b=[...document.querySelectorAll('[data-beat]')];const t=b.map(x=>x.offsetTop);t.push(t[t.length-1]+b[b.length-1].offsetHeight);scrollTo({top:document.getElementById('journey').offsetTop+t[${i}]+(t[${i}+1]-t[${i}])*${f},behavior:'instant'})})()`);
  let n = 1;
  for (const [i, f] of [[1, 0], [2, 0], [2, 0.7], [3, 0], [3, 0.75], [4, 0.02], [4, 0.36]]) { await at(i, f); await sleep(1500); await shot(String(n++).padStart(2, '0')); }
  for (const id of ['era', 'film', 'ch-edu', 'ch-calls', 'ch-community', 'ch-workshops', 'ch-mind', 'trenches', 'study', 'inside', 'pricing', 'plans', 'faq', 'join', 'foot']) {
    await c.ev(`(()=>{const e=${id === 'film' ? "document.querySelector('.film')" : id === 'study' ? "document.querySelectorAll('.steps li')[3]" : id === 'plans' ? "document.querySelector('.plan-cta')" : id === 'foot' ? "document.querySelector('footer')" : `document.getElementById('${id}')`};const y=e.getBoundingClientRect().top+scrollY-${id === 'study' ? Math.round(h * 0.45) : id === 'plans' ? Math.round(h * 0.6) : 0};scrollTo({top:y,behavior:'instant'})})()`);
    await sleep(1600); await shot(id);
  }
  console.log(w, await c.ev(`JSON.stringify({render:document.documentElement.dataset.render,overflow:document.documentElement.scrollWidth-innerWidth,height:document.documentElement.scrollHeight,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.getAttribute('src')).length})`));
}
console.log('errors', JSON.stringify(c.errors));
c.close(); process.exit(0);
