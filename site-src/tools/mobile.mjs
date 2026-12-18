// Phone behaviour checks, simulated in headless Chrome: node tools/mobile.mjs
// Needs the local preview on :8790. The popup checks run only on a build with Starter open.
import { chrome, sleep } from './lab.mjs';

const U = 'http://127.0.0.1:8790/';
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`); };
const c = await chrome(9396);
const fresh = async (q = '?nopromo', wait = 2600) => { await c.go(U + q, wait); };
const y = () => c.ev('Math.round(scrollY)');
const to = async (sel, off = 0) => { await c.ev(`scrollTo({top:document.querySelector('${sel}').getBoundingClientRect().top+scrollY-${off},behavior:'instant'})`); await sleep(500); };
const bar = () => c.ev(`document.getElementById('sticky').classList.contains('show')`);
const tap = async (sel) => { await c.ev(`document.querySelector('${sel}').click()`); await sleep(500); };
const touch = async (x, yy, dx, dy) => {
  await c.send('Input.synthesizeScrollGesture', { x, y: yy, xDistance: dx, yDistance: dy, gestureSourceType: 'touch', speed: 900 });
  await sleep(700);
};

// every requested width, short and tall
for (const [w, h] of [[320, 568], [360, 640], [360, 800], [375, 548], [375, 812], [390, 664], [390, 844], [393, 700], [393, 852], [402, 700], [402, 874], [414, 736], [414, 896], [430, 740], [430, 932], [440, 760], [440, 956]]) {
  await c.size(w, h); await fresh('?nopromo', 2000);
  const m = await c.ev(`(()=>{const b=document.querySelector('.hero .btn-go').getBoundingClientRect();
    const small=[...document.querySelectorAll('a,button,summary,input,textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('dialog,#help-modal,[aria-hidden=true]')&&!(e.type==='range')&&(r.height<43.5||r.width<43.5)}).map(e=>e.textContent.trim().slice(0,20)||e.tagName);
    return {cta:Math.round(b.bottom),over:document.documentElement.scrollWidth-innerWidth,small}})()`);
  check(`${w}x${h}: button on first screen, no sideways scroll, 44px targets`, m.cta <= h && m.over === 0 && !m.small.length, m);
}

// ── the bottom bar ──
await c.size(390, 664); await fresh();
check('bar hidden while the hero button is on screen', !(await bar()));
await to('#what'); check('bar appears once the hero button has gone', await bar());
const s = await c.ev(`(()=>{const a=document.querySelector('#sticky a'),r=a.getBoundingClientRect(),p=document.getElementById('sticky').getBoundingClientRect();return {text:a.textContent.replace(/\\s+/g,' ').trim(),h:Math.round(r.height),bar:Math.round(p.height),href:a.getAttribute('href')}})()`);
check('bar is compact and points at the gated checkout', s.bar <= 76 && s.h >= 44 && (s.href === '/checkout' || s.href === 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay') && /Get Full Access.*\$299\.99/.test(s.text), s);
await to('#pricing'); check('hidden at pricing', !(await bar()));
await to('#join', 100); check('hidden at the final button', !(await bar()));
await to('#trenches'); await tap('#burger'); check('hidden while the menu is open', !(await bar()));
await tap('#menu a.menu-support'); await sleep(500);
check('menu opens Contact Support', await c.ev(`document.getElementById('help-modal').classList.contains('open')&&!document.getElementById('menu').open`));
check('hidden while the form is open', !(await bar()));
check('no keyboard is thrown up before the form is seen', await c.ev(`document.activeElement.tagName!=='INPUT'`));
// iPhone keeps the page the same size when the keyboard opens and only shrinks the visual viewport
await c.ev(`document.getElementById('help-message').focus(); Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>360}); visualViewport.dispatchEvent(new Event('resize'))`); await sleep(600);
const kb = await c.ev(`(()=>{const p=document.getElementById('help-modal-panel').getBoundingClientRect(),f=document.getElementById('help-message').getBoundingClientRect();return {panelBottom:Math.round(p.bottom),panelTop:Math.round(p.top),field:[Math.round(f.top),Math.round(f.bottom)]}})()`);
check('form and focused field stay above the keyboard', kb.panelBottom <= 361 && kb.panelTop >= 0 && kb.field[0] >= kb.panelTop && kb.field[1] <= 361, kb);
await c.ev(`delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); document.activeElement.blur()`);
await tap('#help-modal-close'); await sleep(300); check('bar returns after closing', await bar());
await c.ev(`Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>document.body}); document.dispatchEvent(new Event('fullscreenchange'))`); await sleep(300);
check('hidden during full screen video', !(await bar()));
await c.ev(`delete document.fullscreenElement; document.dispatchEvent(new Event('fullscreenchange'))`);
await c.ev(`scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`); await sleep(500);
check('never over the footer', !(await bar()));

// ── touch ──
await fresh();
const art = await c.ev(`(()=>{const r=document.getElementById('art').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()`);
await touch(art.x, art.y, 0, -300);
check('swiping up on the cards scrolls the page', await y() > 180, String(await y()));
await fresh(); await touch(art.x, art.y, 140, 0);
check('swiping sideways on the cards does not move the page', await y() === 0 && await c.ev('document.documentElement.scrollWidth===innerWidth'));

// ── Instagram's browser: no autoplay ──
const stop = await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `HTMLMediaElement.prototype.play=function(){window.__tries=(window.__tries||0)+1;return Promise.reject(new DOMException('blocked','NotAllowedError'))}` });
await fresh(); await to('.community', 100); await sleep(900);
check('blocked autoplay leaves a poster and controls, no errors', await c.ev(`(()=>{const p=document.querySelector('[data-video=intro]').closest('.player');return p.classList.contains('paused')&&!!p.querySelector('video').poster&&!!p.querySelector('.sound').offsetParent})()`));
const tries = await c.ev('window.__tries||0'); await tap('[data-video=intro] ~ .sound');
check('a tap asks the video to play', await c.ev('window.__tries') > tries);
await c.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: stop.result.identifier });

// ── safe areas (notch and home indicator) ──
const inset = await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
if (inset.error) console.log('     safe areas: this Chrome cannot simulate them');
else {
  await fresh(); await to('#what');
  const sa = await c.ev(`(()=>({logo:Math.round(document.querySelector('#nav .brand').getBoundingClientRect().top),gap:Math.round(innerHeight-document.querySelector('#sticky a').getBoundingClientRect().bottom)}))()`);
  check('header clears the notch and the bar clears the home indicator', sa.logo >= 47 && sa.gap >= 34, sa);
  await c.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
}

// ── popup ──
const open = await c.ev(`!!document.getElementById('promo')&&!document.getElementById('promo').hasAttribute('data-off')`);
if (!open) console.log('     popup: not shown while Starter is closed (build with STARTER_OPEN=true to test it)');
else {
  await c.size(390, 664); await c.go(U, 800); await c.ev('localStorage.clear();sessionStorage.clear()'); await fresh('', 3000);
  check('popup does not interrupt arrival', !(await c.ev(`document.getElementById('promo').open`)));
  await c.ev(`scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*0.85,behavior:'instant'})`); await sleep(17000);
  const p = await c.ev(`(()=>{const d=document.getElementById('promo');if(!d.open)return null;const r=d.getBoundingClientRect(),x=d.querySelector('.promo-x').getBoundingClientRect();return {bottom:Math.round(r.bottom),top:Math.round(r.top),x:[x.width,x.height],full:d.querySelector('[data-track=popup_view_full]').getBoundingClientRect().bottom<=innerHeight,scroll:d.scrollHeight-d.clientHeight}})()`);
  check('popup is a bottom sheet with both choices visible', !!p && p.bottom === 664 && p.top > 0 && p.x[0] >= 44 && p.full && p.scroll <= 0, p || 'not open');
  check('bar hidden behind the popup', !(await bar()));
  await touch(195, p.top + 60, 0, 260);
  check('pulling the sheet down dismisses it', !(await c.ev(`document.getElementById('promo').open`)));
}
check('no script errors', !c.errors.filter((e) => !/favicon|404|501/.test(e)).length, c.errors.slice(0, 4));
console.log(failed ? `${failed} FAILED` : 'all passed');
c.close(); process.exit(failed ? 1 : 0);
