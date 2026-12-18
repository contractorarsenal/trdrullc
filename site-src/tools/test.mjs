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
    const clipped=[...document.querySelectorAll('.line>span,.price,.plan-name,.panel h3,.tabs button')].filter(e=>{if(!e.offsetParent)return false;const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return t.width&&(t.right>innerWidth+1||t.left<-1)}).map(e=>e.textContent.slice(0,30));
    const btn=[...document.querySelectorAll('.btn')].filter(b=>b.offsetParent&&b.firstElementChild&&b.firstElementChild.getBoundingClientRect().width>b.clientWidth-6).map(b=>b.textContent.trim());
    const cut=[...document.querySelectorAll('.line>span')].filter(s=>{const range=document.createRange();range.selectNodeContents(s);const t=range.getBoundingClientRect(),p=s.parentElement.getBoundingClientRect();return t.width&&(t.right>p.right+1||t.left<p.left-1)}).map(s=>s.textContent);
    const offNav=[...document.querySelectorAll('#nav .brand,#nav .btn,#burger')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+0.5).length;
    return {cut,offNav,overflow:document.documentElement.scrollWidth-innerWidth,clipped,len:document.documentElement.scrollHeight,pricingAt:Math.round(document.getElementById('pricing').getBoundingClientRect().top+scrollY),tightButtons:btn,cls:+window.__cls.toFixed(3),render:document.documentElement.dataset.render}})()`);
  check(`layout ${w}x${h}`, m.overflow === 0 && !m.cut.length && !m.offNav && !m.clipped.length && !m.tightButtons.length && m.cls < 0.05 && top.ctaBottom <= top.vh, { ...top, ...m });
}

// ── interactions (desktop) ──
await c.size(1440, 900); await fresh();
check('tabs: one panel at a time', await c.ev(`[...document.querySelectorAll('.panel')].filter(p=>p.offsetParent).length`) === 1);
for (const id of ['calls', 'community', 'workshops', 'mindset', 'course']) {
  await c.ev(`document.getElementById('tab-${id}').click()`); await sleep(120);
  check(`tab ${id} shows its panel`, await c.ev(`!!document.getElementById('panel-${id}').offsetParent && document.getElementById('tab-${id}').getAttribute('aria-selected')==='true'`));
}
await c.ev(`document.getElementById('tab-course').focus()`);
await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown' }); await sleep(150);
check('tabs work from the keyboard', await c.ev(`document.activeElement.id==='tab-calls'`));

// ── call card carousel ──
await to('#rail', 250); await sleep(400);
await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
const rx = () => c.ev(`document.getElementById('rail').scrollLeft`);
const a0 = await rx(); await sleep(2000); const a1 = await rx();
check('carousel moves slowly on its own', a1 - a0 > 30 && a1 - a0 < 110, `${Math.round(a1 - a0)}px in 2s`);
await c.ev(`document.getElementById('rail-pause').click()`); await sleep(100);
const p0 = await rx(); await sleep(1200);
check('pause button stops it', Math.abs((await rx()) - p0) < 2);
await c.ev(`document.getElementById('rail-pause').click()`);
const box = await c.ev(`(()=>{const r=document.getElementById('rail').getBoundingClientRect();return {x:Math.round(r.left+200),y:Math.round(r.top+80)}})()`);
await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...box }); await sleep(300);
const h0 = await rx(); await sleep(1200);
check('hover pauses it', Math.abs((await rx()) - h0) < 2);
await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
await sleep(300);
await c.ev(`(()=>{const r=document.getElementById('rail');r.dispatchEvent(new WheelEvent('wheel'));r.scrollLeft=(r.querySelectorAll('.card')[7].offsetLeft-r.querySelectorAll('.card')[0].offsetLeft)+50})()`); await sleep(300);
check('carousel loops without running out', (await rx()) < 200, String(Math.round(await rx())));
const n0 = await rx(); await c.ev(`document.querySelector('[data-step="1"]').click()`); await sleep(900);
check('next arrow moves one card', (await rx()) - n0 > 300);
await c.ev(`document.querySelector('.card button').click()`); await sleep(500);
check('card opens full screen', await c.ev(`document.getElementById('viewer').open && !!document.querySelector('.viewer-body img').naturalWidth`));
await c.ev(`document.querySelector('#viewer [data-close]').click()`); await sleep(200);
check('one real example, no invented story', await c.ev(`document.querySelectorAll('.example').length===1 && !/Sam Altman|catches on|utility pole|shark costume/i.test(document.body.innerText)`));

// ── videos ──
const vid = (id) => c.ev(`(()=>{const v=document.querySelector('[data-video=${id}]'),p=v.closest('.player');return {playing:!v.paused,muted:v.muted,t:+v.currentTime.toFixed(2),w:v.videoWidth,cue:p.querySelector('.cue').textContent.slice(0,40),btn:p.querySelector('.sound').textContent,box:[Math.round(p.getBoundingClientRect().width),Math.round(p.getBoundingClientRect().height)]}})()`);
check('film featured once', await c.ev(`document.querySelectorAll('[data-video=intro]').length===1 && !document.body.innerHTML.includes('traderu-homepage-cut.mp4')`));
await to('.community', 100); await sleep(2500);
let v = await vid('intro');
check('film autoplays muted on screen, captioned', v.playing && v.muted && v.t > 0.5 && v.cue.length > 5 && v.w === 1280, v);
await c.ev(`document.querySelector('[data-video=intro]').closest('.player').querySelector('.sound').click()`); await sleep(900);
v = await vid('intro');
check('sound on starts from the first word', v.playing && !v.muted && v.t < 1.6 && v.btn === 'Mute', v);
await c.shot(`${out}/film_1440.jpg`);
await to('.videos', 100); await sleep(2500);
const m1 = await vid('member_1'), m2 = await vid('member_2'), f0 = await vid('intro');
check('film pauses when it leaves the screen', !f0.playing);
check('both member previews play muted', m1.playing && m1.muted && m2.playing && m2.muted, { m1, m2 });
check('member videos same size', m1.box.join() === m2.box.join(), [m1.box, m2.box]);
await c.ev(`document.querySelector('[data-video=member_1]').closest('.player').querySelector('.sound').click()`); await sleep(500);
await c.ev(`document.querySelector('[data-video=member_2]').closest('.player').querySelector('.sound').click()`); await sleep(700);
check('only one video has sound', await c.ev(`[...document.querySelectorAll('[data-video]')].filter(v=>!v.muted).map(v=>v.dataset.video).join()`) === 'member_2');
await c.ev(`document.querySelector('[data-video=member_2]').closest('.player').querySelector('[data-toggle]').click()`); await sleep(400);
check('play/pause control', !(await vid('member_2')).playing);
await c.ev(`(()=>{const p=document.querySelector('[data-video=member_2]').closest('.player'),s=p.querySelector('[data-seek]');s.value=500;s.dispatchEvent(new Event('input'))})()`); await sleep(500);
check('seek control', (await vid('member_2')).t > 20);
await c.ev(`Element.prototype.requestFullscreen=function(){window.__fs=this.className;return Promise.resolve()}`);
const fs = await c.ev(`(()=>{const b=document.querySelector('[data-video=member_2]').closest('.player').querySelector('[data-fs]').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})()`);
for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, ...fs, button: 'left', clickCount: 1 });
await sleep(900);
check('full screen button asks for full screen on its player', /player tall/.test(await c.ev(`window.__fs`)));
check('video events count only with sound on', await c.ev(`JSON.stringify([...new Set(window.dataLayer.filter(e=>e.event==='video_play').map(e=>e.video))].sort())`) === '["intro","member_1","member_2"]');
check('member videos carry no names', await c.ev(`[...document.querySelectorAll('.member figcaption')].map(f=>f.textContent).join()`) === 'Member video,Member video');
await to('#faq'); await c.ev(`document.querySelectorAll('.faq-item summary')[0].click()`); await sleep(150); await c.ev(`document.querySelectorAll('.faq-item summary')[2].click()`); await sleep(200);
check('faq single open', await c.ev(`document.querySelectorAll('.faq-item[open]').length`) === 1);
await c.ev(`document.getElementById('live-help-btn').click()`); await sleep(500);
const vis = await c.ev(`[...document.querySelectorAll('#help-form input,#help-form textarea')].filter(e=>e.type!=='hidden'&&e.name!=='botcheck').map(e=>[e.name,e.required,e.placeholder,parseFloat(getComputedStyle(e).fontSize)>=16].join('|'))`);
check('support form has exactly four required fields', JSON.stringify(vis) === JSON.stringify(['name|true|Your full name|true', 'email|true|you@example.com|true', 'instagram_username|true|@username|true', 'message|true|How can we help you?|true']), vis);
// the real inbox is never touched: every request to the form service is answered here
await c.ev(`window.__sent=[];window.__reply={success:true};window.__wait=600;const real=window.fetch;window.fetch=(u,o)=>/web3forms/.test(u)?new Promise(r=>{window.__sent.push(Object.fromEntries(o.body));setTimeout(()=>r(new Response(JSON.stringify(window.__reply),{status:window.__reply.success?200:400})),window.__wait)}):real(u,o)`);
const set = (v) => c.ev(`(()=>{const v=${JSON.stringify(v)};for(const k in v)document.getElementById('help-'+k).value=v[k]})()`);
const submit = () => c.ev(`document.getElementById('help-form').requestSubmit()`);
const errs = () => c.ev(`[...document.querySelectorAll('#help-form .err:not(.hidden)')].map(e=>e.id.replace(/help-|-error/g,''))`);
await submit();
check('empty form: four errors, nothing sent', (await errs()).join() === 'name,email,instagram,message' && await c.ev('__sent.length') === 0, await errs());
await set({ name: 'Test Person', email: 'nope@x', instagram: 'two words', message: '   ' }); await submit();
check('bad email, handle and blank message rejected', (await errs()).join() === 'email,instagram,message' && await c.ev('__sent.length') === 0, await errs());
for (const [i, typed] of ['some.name_1', '@Some.Name_1', 'https://instagram.com/Some.Name_1/?hl=en'].entries()) {
  await set({ name: ' Test Person ', email: 'test@example.com', instagram: typed, message: 'Please cancel ' + i });
  await submit(); await submit(); await sleep(100);
  const busy = await c.ev(`document.getElementById('help-submit-btn').disabled&&document.getElementById('help-submit-label').textContent`);
  await sleep(900);
  check(`sends once, with loading state (${typed})`, busy === 'Sending...' && await c.ev('__sent.length') === i + 1, String(busy));
  check('handle normalised', await c.ev(`__sent.at(-1).instagram_username`) === '@some.name_1' && await c.ev(`__sent.at(-1).name`) === 'Test Person');
  check('success state', await c.ev(`!document.getElementById('help-success').classList.contains('hidden')`));
  await c.ev(`document.getElementById('help-done-btn').click()`); await sleep(400);
  await c.ev(`document.getElementById('live-help-btn').click()`); await sleep(200);
}
check('no order or Whop fields are sent', !/whop|order/i.test(await c.ev(`Object.keys(__sent[0]).join()`)), await c.ev(`Object.keys(__sent[0]).join()`));
await set({ name: 'Test Person', email: 'test@example.com', instagram: 'abc', message: 'Please cancel 2' }); await submit(); await sleep(200);
check('identical message is not sent twice', await c.ev('__sent.length') === 3);
await c.ev(`document.getElementById('help-done-btn').click()`); await sleep(400);
await c.ev(`window.__reply={success:false}`);
const cancelLink = await c.ev(`!!document.querySelector('.qa [data-topic], .faq-item [data-topic]')`); // present only while Starter is shown
await c.ev(`(document.querySelector('.qa [data-topic], .faq-item [data-topic]')||document.getElementById('live-help-btn')).click()`); await sleep(300);
await set({ name: 'Test Person', email: 'test@example.com', instagram: 'abc', message: 'Fail case' }); await submit(); await sleep(1000);
check('failure shows an error and keeps the message', await c.ev(`!document.getElementById('help-error').classList.contains('hidden')&&document.getElementById('help-message').value==='Fail case'&&!document.getElementById('help-submit-btn').disabled`));
if (cancelLink) check('Contact Support link carries the cancellation topic', await c.ev(`__sent.at(-1).help_topic`) === 'Cancel Starter Access' && /Cancel Starter/.test(await c.ev(`__sent.at(-1).subject`)));
else check('Starter is hidden from the homepage', await c.ev(`!/starter|opening soon|checkout\\/calls|\\$99\\.99(?!\\d)|every 14 days/i.test(document.documentElement.innerHTML.replace(/<(style|script)[\\s\\S]*?<\\/\\1>/g,''))`));
await c.ev(`document.getElementById('help-modal-close').click()`);
await c.ev(`document.addEventListener('click',e=>{if(e.target.closest('a[href^="/checkout"],a[data-checkout]'))e.preventDefault()},true)`);
// Starter is on sale only when its switch was on at build time; both states are checked
const starterOpen = await c.ev(`!!document.querySelector('.calls-plan a.btn')`);
console.log(`     Starter checkout on the page: ${starterOpen ? 'open' : 'not open'}`);
for (const s of ['.plan.full .btn', ...(starterOpen ? ['.calls-plan a.btn'] : [])]) await c.ev(`document.querySelector('${s}').click()`);
const ev = await c.ev(`JSON.stringify(window.dataLayer.filter(e=>e.event==='checkout_initiated').map(e=>[e.cta_location,e.plan,e.value]))`);
check('checkout events carry plan and value', ev === (starterOpen ? '[["pricing","full",299.99],["pricing_calls","calls",99.99]]' : '[["pricing","full",299.99]]'), ev);
check('hero is headline, one sentence, one buy button straight to checkout, one text link to the details', await c.ev(`(()=>{const h=document.querySelector('.hero-copy');const b=h.querySelectorAll('a,button');const t=h.innerText.replace(/\\s+/g,' ').trim();return b.length===2&&b[0].hasAttribute('data-checkout')&&/^(https:\\/\\/whop\\.com\\/checkout\\/plan_ZGMrESSXs8qbw\\?a=dotcomjay|\\/checkout)$/.test(b[0].getAttribute('href'))&&b[0].textContent.trim()==="Get Full Access"&&b[0].dataset.cta==='hero'&&b[1].getAttribute('href')==='#what'&&b[1].textContent.replace(/\\s+/g,' ').trim()==="See what\u2019s included \u2193"&&t.toLowerCase()==="learn how to trade. learn to trade memecoins with the trader u community. get full access see what\u2019s included \u2193"&&!/299|payment|free class|questions|3\\.0/i.test(t)&&!document.querySelector('.hero .lockup,.hero .kicker,.hero .ask,.hero .buy-price')})()`));
check('headline: last word is orange', await c.ev(`(()=>{const e=document.querySelector('.hero h1 em');return !!e&&getComputedStyle(e).color!==getComputedStyle(document.querySelector('.hero h1 .line>span')).color})()`));
const links = await c.ev(`JSON.stringify([...document.querySelectorAll('a[href^="/checkout"],a[data-checkout]')].map(a=>[a.dataset.cta,a.getAttribute('href'),a.target]))`);
check('each checkout link matches its plan', JSON.parse(links).every(([k, h, t]) => !t && (['pricing_calls', 'popup'].includes(k) ? h === '/checkout/calls' : h === '/checkout' || h === 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay')), links);
check('no stale prices', await c.ev(`(()=>{const t=document.body.innerText+(document.getElementById('promo')?.textContent||'');return !/\\$99(?!\\.99)|\\$499|\\$697|15% off|100X code/i.test(t)})()`));

// ── touch phone: menu, sticky bar, swipe ──
await c.size(390, 844); await fresh();
await c.ev(`document.getElementById('burger').click()`); await sleep(500);
check('menu opens', await c.ev(`document.getElementById('menu').open`)); await c.shot(`${out}/menu_390.jpg`);
await c.ev(`document.querySelector('#menu a[href="#pricing"]').click()`); await sleep(1500);
check('menu link closes and scrolls', await c.ev(`!document.getElementById('menu').open && Math.abs(document.getElementById('pricing').getBoundingClientRect().top)<120`));
check('full access first on phone', await c.ev(`!document.querySelector('.calls-plan')||document.querySelector('.plan.full').getBoundingClientRect().top<document.querySelector('.calls-plan').getBoundingClientRect().top`));
check('sticky hidden at pricing', await c.ev(`!document.getElementById('sticky').classList.contains('show')`));
await to('#trenches'); await sleep(600);
check('sticky shown mid page', await c.ev(`document.getElementById('sticky').classList.contains('show')`));
await to('#rail', 300); await sleep(600);
const before = await c.ev(`document.getElementById('rail').scrollLeft`);
const y = await c.ev(`Math.round(document.getElementById('rail').getBoundingClientRect().top+80)`);
await c.send('Input.synthesizeScrollGesture', { x: 300, y, xDistance: -260, yDistance: 0, gestureSourceType: 'touch', speed: 900 }); await sleep(900);
check('touch swipe moves the call cards', await c.ev(`document.getElementById('rail').scrollLeft`) > before + 120);
await to('.videos', 100); await sleep(700);
const vy = await c.ev(`Math.round(document.querySelector('.videos').getBoundingClientRect().top+200)`);
await c.send('Input.synthesizeScrollGesture', { x: 320, y: vy, xDistance: -260, yDistance: 0, gestureSourceType: 'touch', speed: 900 }); await sleep(900);
check('touch swipe moves the member videos', await c.ev(`document.querySelector('.videos').scrollLeft`) > 150);
await c.ev(`scrollTo({top:0,behavior:'instant'})`); await sleep(500);
await c.send('Input.synthesizeScrollGesture', { x: 195, y: 300, yDistance: -500, gestureSourceType: 'touch', speed: 1200 }); await sleep(900);
check('touch scroll is never trapped on the cards', await c.ev('scrollY') > 350);

check('no development notes on the page', await c.ev(`!/not live|to be confirmed|not yet built|TODO|webhook/i.test(document.body.innerText+(document.getElementById('promo')?.textContent||''))`));
if (!starterOpen) check('closed Starter has no checkout link anywhere', await c.ev(`!document.querySelector('a[href="/checkout/calls"]')`));

// ── calls offer dialog ──
const openP = () => c.ev(`!!document.getElementById('promo')?.open`);
const clear = () => c.ev(`localStorage.clear();sessionStorage.clear()`);
const deep = (p) => c.ev(`scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*${p},behavior:'instant'})`);
if (!starterOpen) {
  await c.size(390, 844); await c.go(U, 800); await clear(); await fresh('', 2000); await deep(0.85); await sleep(17000);
  check('popup never offers Starter while it is closed', !(await openP()));
} else {
for (const [w, h] of [[1440, 900], [390, 844], [320, 568]]) {
  await c.size(w, h); await c.go(U, 800); await clear(); await fresh('', 2000);
  await deep(0.85); await sleep(4000);
  check(`popup not in the first 15s ${w}`, !(await openP()));
  await sleep(12000);
  const o = await openP();
  const fit = o && await c.ev(`(()=>{const d=document.getElementById('promo'),r=d.getBoundingClientRect(),vis=s=>{const b=d.querySelector(s).getBoundingClientRect();return b.bottom<=r.bottom+1&&b.top>=r.top-1};return {h:Math.round(r.height),scroll:d.scrollHeight-d.clientHeight,cta:vis('[data-cta=popup]'),full:vis('[data-track=popup_view_full]'),x:vis('.promo-x'),art:d.querySelector('img').src.includes('pass-calls')}})()`);
  check(`popup opens after engagement ${w}`, o && fit.cta && fit.x && fit.art, fit || '');
  await c.shot(`${out}/popup_${w}.jpg`);
  await c.ev(`document.querySelector('.promo-x').click()`); await sleep(300);
  const until = await c.ev(`(Number(localStorage.getItem('u3-promo-until'))-Date.now())/864e5`);
  check(`dismissal kept seven days ${w}`, !(await openP()) && until > 6.99 && until <= 7, String(until.toFixed(2)));
}
await fresh('', 2000); await deep(0.85); await sleep(16500);
check('popup stays dismissed after reload', !(await openP()));
await c.size(1440, 900);
const leave = () => c.ev(`document.dispatchEvent(new MouseEvent('mouseout',{clientY:-1,relatedTarget:null}))`);
await c.go(U, 800); await clear(); await fresh('', 2000); await leave(); await sleep(300);
check('exit intent ignored in the first 8s', !(await openP()));
await sleep(7000); await leave(); await sleep(400);
check('exit intent opens it on desktop', await openP());
await clear(); await fresh('', 9000); await to('#pricing'); await sleep(500); await leave(); await sleep(400);
check('popup not while comparing plans', !(await openP()));
await clear(); await fresh('', 1500); await to('.community', 100); await sleep(1500);
await c.ev(`document.querySelector('[data-video=intro]').closest('.player').querySelector('.sound').click()`); await sleep(7500); await leave(); await sleep(400);
check('popup waits while a video plays', !(await openP()) && await c.ev(`!document.querySelector('[data-video=intro]').paused`));
await clear(); await fresh('', 1500); await c.ev(`sessionStorage.setItem('u3-checkout','1')`); await sleep(7500); await leave(); await sleep(400);
check('popup never after a checkout click', !(await openP()));
}
check('no script errors', !c.errors.filter((e) => !/favicon|404|501/.test(e)).length, c.errors.filter((e) => !/favicon|404|501/.test(e)).slice(0, 4));

// ── fallbacks ──
const still = () => c.ev(`(()=>{const a=document.querySelector('.hero-art'),i=a.querySelector('.art-full');return {mode:document.documentElement.dataset.render,shown:getComputedStyle(a).opacity,drawn:!!i.naturalWidth&&i.getBoundingClientRect().height>100,live:document.getElementById('hero').classList.contains('live'),scene:performance.getEntriesByType('resource').some(r=>r.name.includes('scene.js'))}})()`);
await c.size(390, 844); await c.go(U + '?nopromo&render=none', 3000);
let f = await still();
check('no WebGL: still cards, 3D code not loaded', f.mode === 'still' && f.shown === '1' && f.drawn && !f.scene, f); await c.shot(`${out}/fallback_390.jpg`);
await c.go(U + '?nopromo&render=low', 2500);
check('low tier uses still cards', (await still()).mode === 'still');
const broken = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `HTMLCanvasElement.prototype.getContext=function(){return null}` });
await c.go(U + '?nopromo', 3000);
check('real WebGL failure falls back', (await still()).shown === '1');
await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: broken.result.identifier });
await c.go(U + '?nopromo', 3500);
await c.ev(`document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`); await sleep(1200);
f = await still();
check('lost GPU context falls back', f.mode === 'still' && !f.live && f.shown === '1', f);
await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await c.size(1440, 900); await c.go(U + '?nopromo', 2500);
const red = await c.ev(`(()=>({mode:document.documentElement.dataset.render,h1:getComputedStyle(document.querySelector('h1 .line>span')).transform,drift:document.documentElement.classList.contains('drift'),scene:performance.getEntriesByType('resource').some(r=>r.name.includes('scene.js'))}))()`);
check('reduced motion: still cards, no animation', red.mode === 'poster' && !red.drift && red.h1 === 'none' && !red.scene, red);
await to('#rail', 250); const r0 = await c.ev(`document.getElementById('rail').scrollLeft`); await sleep(1500);
check('reduced motion: carousel does not move', await c.ev(`document.getElementById('rail').scrollLeft`) === r0);
await to('.videos', 100); await sleep(1500);
check('reduced motion: videos do not autoplay', await c.ev(`[...document.querySelectorAll('[data-video]')].every(v=>v.paused)`));
await c.ev(`scrollTo({top:0,behavior:'instant'})`); await sleep(400); await c.shot(`${out}/reduced_1440.jpg`);
console.log(failed ? `${failed} FAILED` : 'all passed');
c.close(); process.exit(failed ? 1 : 0);
