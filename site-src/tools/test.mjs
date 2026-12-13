// Behaviour and layout checks against the local Worker preview: node tools/test.mjs <shotdir>
import { chrome, sleep } from './lab.mjs';
const out = process.argv[2];
const U = 'http://127.0.0.1:8790/';
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`); };
const c = await chrome(9387);
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(e){}` });
const scrollAll = () => c.ev(`(async()=>{for(let y=0;y<=document.documentElement.scrollHeight;y+=innerHeight*0.7){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,70))}})()`);
const to = (sel, off = 0) => c.ev(`(()=>{const e=document.querySelector('${sel}');scrollTo({top:e.getBoundingClientRect().top+scrollY-${off},behavior:'instant'})})()`);
const fresh = async (q = '?nopromo', wait = 3000) => { await c.go(U + q, wait); };

// ── layout at every width ──
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
  await c.size(w, h); await fresh();
  const top = await c.ev(`(()=>{const r=document.querySelector('.hero .btn-go').getBoundingClientRect();return {ctaBottom:Math.round(r.bottom),vh:innerHeight}})()`);
  await c.shot(`${out}/fold_${w}.jpg`);
  await scrollAll(); await sleep(900);
  const m = await c.ev(`(()=>{
    const clipped=[...document.querySelectorAll('.line>span,.modules h3,.skills li,.price,.steps h3,.channels h3,.tile figcaption b')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width)return false;const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return t.right>innerWidth+1||t.left<-1}).map(e=>e.textContent.slice(0,30)).filter((x,i,a)=>!e_rail(x));
    function e_rail(){return false}
    const inRail=[...document.querySelectorAll('.tile figcaption b')].map(e=>e.textContent.slice(0,30));
    const btn=[...document.querySelectorAll('.btn')].filter(b=>b.offsetParent&&b.firstElementChild&&b.firstElementChild.getBoundingClientRect().width>b.clientWidth-6).map(b=>b.textContent.trim());
    const cut=[...document.querySelectorAll('.line>span')].filter(s=>{const range=document.createRange();range.selectNodeContents(s);const t=range.getBoundingClientRect(),p=s.parentElement.getBoundingClientRect();return t.width&&(t.right>p.right+1||t.left<p.left-1)}).map(s=>s.textContent);
    const offNav=[...document.querySelectorAll('#nav .brand,#nav .btn,#burger')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+0.5).length;
    return {cut,offNav,overflow:document.documentElement.scrollWidth-innerWidth,clipped:clipped.filter(x=>!inRail.includes(x)),tightButtons:btn,cls:+window.__cls.toFixed(3),render:document.documentElement.dataset.render}})()`);
  check(`layout ${w}x${h}`, m.overflow === 0 && !m.cut.length && !m.offNav && !m.clipped.length && !m.tightButtons.length && m.cls < 0.05 && top.ctaBottom <= top.vh, { ...top, ...m });
}

// ── interactions (desktop) ──
await c.size(1440, 900); await fresh();
await to('.steps li:nth-child(4)', 400); await sleep(2000);
check('study counts to the card value', await c.ev(`document.getElementById('count').textContent`) === '383X');
for (const n of [1, 2, 3, 4, 5, 6]) { await to(`.steps li:nth-child(${n})`, 300); await sleep(120); }
check('study reaches last step', await c.ev(`document.querySelector('.steps li:nth-child(6)').classList.contains('on')&&window.dataLayer.some(e=>e.event==='walkthrough_complete')`));
await c.ev(`document.querySelector('.open-card').click()`); await sleep(500);
check('card opens full screen', await c.ev(`document.getElementById('viewer').open && !!document.querySelector('.viewer-body img').naturalWidth`));
await c.ev(`document.querySelector('#viewer [data-close]').click()`); await sleep(200);
await to('#reel', 100); await sleep(500);
for (const id of ['member_1', 'intro', 'member_2']) {
  await c.ev(`document.querySelector('[data-id="${id}"]').click()`); await sleep(1800);
  const v = await c.ev(`(()=>{const v=document.querySelector('.viewer-body video');return v&&{playing:!v.paused,t:v.currentTime>0,cues:v.textTracks[0].mode,w:v.videoWidth,h:Math.round(v.getBoundingClientRect().height)}})()`);
  check(`video viewer ${id}`, v && v.playing && v.t && v.cues === 'showing' && v.h > 200, v);
  if (id === 'member_1') await c.shot(`${out}/viewer_1440.jpg`);
  await c.ev(`document.getElementById('viewer').close()`); await sleep(200);
}
check('viewer releases video', await c.ev(`!document.querySelector('.viewer-body video')`));
await c.ev(`document.querySelector('[data-scroll="reel"][data-dir="1"]').click()`); await sleep(900);
check('gallery arrows scroll', await c.ev(`document.getElementById('reel').scrollLeft>100`));
await to('#faq'); await c.ev(`document.querySelectorAll('.faq-item summary')[0].click()`); await sleep(150); await c.ev(`document.querySelectorAll('.faq-item summary')[2].click()`); await sleep(200);
check('faq single open', await c.ev(`document.querySelectorAll('.faq-item[open]').length`) === 1);
await c.ev(`document.getElementById('live-help-btn').click()`); await sleep(500);
await c.ev(`document.querySelector('.help-option').click()`); await sleep(300);
check('support dialog reaches step 2', await c.ev(`document.getElementById('help-modal').classList.contains('open')&&!document.getElementById('help-step-2').classList.contains('hidden')&&document.getElementById('help-form').action`) === 'https://api.web3forms.com/submit');
await c.ev(`document.getElementById('help-modal-close').click()`);
await c.ev(`document.addEventListener('click',e=>{if(e.target.closest('a[href^="/checkout"]'))e.preventDefault()},true)`);
for (const s of ['.hero .btn-go', '.plan.full .btn', '.calls-plan .btn']) await c.ev(`document.querySelector('${s}').click()`);
const ev = await c.ev(`JSON.stringify(window.dataLayer.filter(e=>e.event==='checkout_initiated').map(e=>[e.cta_location,e.plan,e.value]))`);
check('checkout events carry plan and value', ev === '[["hero","full",299],["pricing_calls","calls",99.99]]', ev + ' (second $299 click within 1.5s is de-duplicated)');
const links = await c.ev(`JSON.stringify([...document.querySelectorAll('a[href^="/checkout"]')].map(a=>[a.dataset.cta,a.getAttribute('href'),a.target]))`);
check('each checkout link matches its plan', JSON.parse(links).every(([k, h, t]) => !t && h === (['pricing_calls', 'popup'].includes(k) ? '/checkout/calls' : '/checkout')), links);
check('no stale prices', await c.ev(`(()=>{const t=document.body.innerText+document.getElementById('promo').textContent;return !/\\$99(?!\\.99)|\\$499|\\$697|15% off|100X code/i.test(t)})()`));

// ── touch phone: menu, sticky bar, swipe ──
await c.size(390, 844); await fresh();
await c.ev(`document.getElementById('burger').click()`); await sleep(500);
check('menu opens', await c.ev(`document.getElementById('menu').open`)); await c.shot(`${out}/menu_390.jpg`);
await c.ev(`document.querySelector('#menu a[href="#pricing"]').click()`); await sleep(1500);
check('menu link closes and scrolls', await c.ev(`!document.getElementById('menu').open && Math.abs(document.getElementById('pricing').getBoundingClientRect().top)<120`));
check('full access first on phone', await c.ev(`document.querySelector('.plan.full').getBoundingClientRect().top<document.querySelector('.calls-plan').getBoundingClientRect().top`));
check('sticky hidden at pricing', await c.ev(`!document.getElementById('sticky').classList.contains('show')`));
await to('#ch-calls'); await sleep(600);
check('sticky shown mid page', await c.ev(`document.getElementById('sticky').classList.contains('show')`));
await to('#rail', 300); await sleep(600);
const before = await c.ev(`document.getElementById('rail').scrollLeft`);
const y = await c.ev(`Math.round(document.getElementById('rail').getBoundingClientRect().top+80)`);
await c.send('Input.synthesizeScrollGesture', { x: 300, y, xDistance: -260, yDistance: 0, gestureSourceType: 'touch', speed: 900 }); await sleep(900);
check('touch swipe moves gallery', await c.ev(`document.getElementById('rail').scrollLeft`) > before + 80);
await to('#journey'); await sleep(300);
const y0 = await c.ev('scrollY');
await c.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -500, gestureSourceType: 'touch', speed: 1200 }); await sleep(900);
check('touch scroll moves through the 3D journey', await c.ev('scrollY') > y0 + 300);

// ── calls offer dialog ──
const openP = () => c.ev(`document.getElementById('promo').open`);
const clear = () => c.ev(`localStorage.clear();sessionStorage.clear()`);
for (const [w, h] of [[1440, 900], [390, 844], [320, 568]]) {
  await c.size(w, h); await c.go(U, 800); await clear(); await fresh('', 3000);
  check(`popup not during the opening ${w}`, !(await openP()));
  await to('#ch-community'); await c.ev(`scrollTo({top:(document.body.scrollHeight-innerHeight)*0.5,behavior:'instant'})`); await sleep(3800);
  const o = await openP();
  const fit = o && await c.ev(`(()=>{const d=document.getElementById('promo'),r=d.getBoundingClientRect(),vis=s=>{const b=d.querySelector(s).getBoundingClientRect();return b.bottom<=r.bottom+1&&b.top>=r.top-1};return {h:Math.round(r.height),scroll:d.scrollHeight-d.clientHeight,cta:vis('[data-cta=popup]'),no:vis('.promo-no'),x:vis('.promo-x')}})()`);
  check(`popup opens after engagement ${w}`, o && fit.cta && fit.x, fit || '');
  await c.shot(`${out}/popup_${w}.jpg`);
  await c.ev(`document.querySelector('.promo-no').click()`); await sleep(300);
  const until = await c.ev(`(Number(localStorage.getItem('u3-promo-until'))-Date.now())/864e5`);
  check(`dismissal kept seven days ${w}`, !(await openP()) && until > 6.99 && until <= 7, String(until.toFixed(2)));
}
await fresh('', 2000); await c.ev(`scrollTo({top:(document.body.scrollHeight-innerHeight)*0.5,behavior:'instant'})`); await sleep(4000);
check('popup stays dismissed after reload', !(await openP()));
await c.size(1440, 900); await c.go(U, 800); await clear(); await fresh('', 17500);
check('popup after 15 seconds', await openP());
await clear(); await fresh('', 2000);
await c.ev(`(()=>{const v=document.querySelector('[data-video=intro]');v.scrollIntoView({behavior:'instant'});v.muted=false;return v.play()})()`); await sleep(16000);
check('popup waits while a video plays', !(await openP()) && await c.ev(`!document.querySelector('[data-video=intro]').paused`));
await clear(); await fresh('', 1500); await c.ev(`sessionStorage.setItem('u3-checkout','1')`); await sleep(16500);
check('popup never after a checkout click', !(await openP()));
await clear(); await fresh('', 1500); await to('#pricing'); await sleep(16500);
check('popup not over pricing', !(await openP()));
check('no script errors', !c.errors.filter((e) => !/favicon|404/.test(e)).length, c.errors.slice(0, 4));

// ── fallbacks ──
await c.size(390, 844); await c.go(U + '?nopromo&render=none', 3000);
let f = await c.ev(`(()=>{const v=document.querySelector('.backdrop video');return {mode:document.documentElement.dataset.render,video:!!v&&!v.paused&&v.currentTime>0,bg:getComputedStyle(document.getElementById('backdrop')).backgroundImage.includes('hero-m'),scene:performance.getEntriesByType('resource').some(r=>r.name.includes('scene.js'))}})()`);
check('no WebGL: loop and poster, 3D code not loaded', f.video && f.bg && !f.scene, f); await c.shot(`${out}/fallback_390.jpg`);
await c.ev(`scrollTo({top:document.querySelectorAll('[data-beat]')[3].offsetTop,behavior:'instant'})`); await sleep(700);
check('fallback swaps stills with scroll', await c.ev(`document.getElementById('backdrop').style.backgroundImage.includes('three-m')`)); await c.shot(`${out}/fallback_three_390.jpg`);
await c.go(U + '?nopromo&render=low', 2500);
check('low tier uses video', await c.ev(`document.documentElement.dataset.render`) === 'video');
const broken = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `HTMLCanvasElement.prototype.getContext=function(){return null}` });
await c.go(U + '?nopromo', 3000);
check('real WebGL failure falls back', await c.ev(`document.documentElement.dataset.render`) === 'video');
await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: broken.result.identifier });
await c.go(U + '?nopromo', 3500);
await c.ev(`document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`); await sleep(1200);
check('lost GPU context falls back', await c.ev(`document.documentElement.dataset.render`) === 'video');
await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await c.size(1440, 900); await c.go(U + '?nopromo', 2500);
const red = await c.ev(`(()=>({mode:document.documentElement.dataset.render,video:!!document.querySelector('.backdrop video'),ticker:getComputedStyle(document.querySelector('.ticker div')).animationName,h1:getComputedStyle(document.querySelector('h1 .line>span')).transform,hidden:[...document.querySelectorAll('[data-r]')].filter(e=>getComputedStyle(e).opacity==='0').length,scene:performance.getEntriesByType('resource').some(r=>r.name.includes('scene.js'))}))()`);
check('reduced motion: still poster, no animation', red.mode === 'poster' && !red.video && red.ticker === 'none' && red.h1 === 'none' && !red.hidden && !red.scene, red);
await c.shot(`${out}/reduced_1440.jpg`);
console.log(failed ? `${failed} FAILED` : 'all passed');
c.close(); process.exit(failed ? 1 : 0);
