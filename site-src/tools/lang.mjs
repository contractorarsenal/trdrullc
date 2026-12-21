// Language behaviour and the Spanish homepage, on phones first:  node tools/lang.mjs   (needs: npx wrangler dev --port 8790)
// Nothing here reaches Whop (see lab.mjs).
import { chrome, sleep } from './lab.mjs';
const U = process.env.BASE || 'http://127.0.0.1:8790';
const AFF = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay';
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(info)}`); };
const c = await chrome(9394);
const fresh = async (path, w = 390, h = 844, wait = 3000) => { await c.size(w, h); await c.go(U + '/lab-blank', 300).catch(() => {}); await c.go(U + path, wait); };
const wipe = () => c.ev(`localStorage.clear();sessionStorage.clear()`);
const ev = async (x) => JSON.parse(await c.ev(`JSON.stringify((()=>{${x}})())`));
const picker = () => ev(`const b=document.getElementById('langask');if(!b||b.hidden)return null;const r=b.getBoundingClientRect(),h=document.querySelector('.hero .btn-go').getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),bottom:Math.round(r.bottom),vh:innerHeight,vw:innerWidth,left:Math.round(r.left),right:Math.round(r.right),text:b.innerText.replace(/\\s+/g,' ').trim(),hitsHero:!(r.bottom<h.top||r.top>h.bottom||r.right<h.left||r.left>h.right),btn:[...b.querySelectorAll('a,button')].map(x=>Math.round(x.getBoundingClientRect().height))}`);
const here = () => ev(`return {path:location.pathname,q:location.search,lang:document.documentElement.lang,h1:document.querySelector('h1').innerText.replace(/\\s+/g,' ')}`);
const store = () => ev(`return {l:localStorage.getItem('u-lang'),asked:localStorage.getItem('u-lang-asked')}`);

// first visit: asked once, small, dismissible, never over the buy button
for (const [w, h] of [[320, 568], [390, 664], [390, 844]]) {
  await fresh('/'); await wipe(); await fresh('/?utm_source=tiktok&ttclid=t9', w, h);
  const p = await picker();
  check(`first visit ${w}x${h}: the language question shows with both choices`, !!p && /español \(méxico\)/i.test(p.text) && /english/i.test(p.text), p);
  check(`first visit ${w}x${h}: small, fits the screen, 44px targets, does not cover the buy button`, !!p && p.right <= p.vw && p.left >= 0 && p.h <= 64 && p.btn.every((x) => x >= 44) && !p.hitsHero, p);
}
// choosing English
await fresh('/'); await wipe(); await fresh('/?utm_source=ig');
await c.ev(`document.querySelector('[data-lang-en]').click()`); await sleep(300);
check('English: question closes and the choice is remembered', !(await picker()) && (await store()).l === 'en', await store());
await c.go(U + '/?utm_source=ig', 2500);
check('English remembered: no question on the next visit, stays on English', !(await picker()) && (await here()).lang === 'en' && (await here()).path === '/');
// dismissing
await fresh('/'); await wipe(); await fresh('/');
await c.ev(`document.querySelector('[data-lang-x]').click()`); await sleep(300);
await c.go(U + '/', 2500);
check('dismissed: closes, and is never asked again', !(await picker()) && (await here()).lang === 'en', await store());
// scrolling away
await fresh('/'); await wipe(); await fresh('/');
check('question is there before scrolling', !!(await picker()));
await c.ev(`scrollTo(0,400)`); await sleep(500);
check('scrolling past the hero closes it', !(await picker()));
await c.go(U + '/', 2500);
check('and it does not come back', !(await picker()));
// choosing Spanish: UTMs and ad ID ride along; remembered; later visits to / open Spanish
await fresh('/'); await wipe(); await fresh('/?utm_source=tiktok&utm_campaign=c1&ttclid=t9');
const esHref = await c.ev(`document.querySelector('#langask a').getAttribute('href')`);
check('Spanish choice keeps UTMs and the ad click ID', /lang=es/.test(esHref) && /utm_source=tiktok/.test(esHref) && /utm_campaign=c1/.test(esHref) && /ttclid=t9/.test(esHref), esHref);
await c.ev(`document.querySelector('#langask a').click()`); await sleep(3000);
let h = await here();
check('Spanish choice opens the Spanish homepage, no question, UTMs kept', h.lang === 'es' && h.path === '/' && /lang=es/.test(h.q) && /utm_source=tiktok/.test(h.q) && !(await picker()) && h.h1.toLowerCase() === 'aprende a hacer trading.', h);
await c.go(U + '/?utm_source=tiktok&ttclid=t9', 3000);
h = await here();
check('remembered Spanish: a later visit to / opens Spanish with the ad IDs kept and no question', h.lang === 'es' && /lang=es/.test(h.q) && /ttclid=t9/.test(h.q) && !(await picker()), h);
// /?lang=es skips the question and sets the choice
await fresh('/'); await wipe(); await fresh('/?lang=es&utm_source=instagram');
h = await here();
check('/?lang=es: Spanish straight away, no question, choice remembered', h.lang === 'es' && h.h1.toLowerCase() === 'aprende a hacer trading.' && !(await picker()) && (await store()).l === 'es', [h, await store()]);
await c.go(U + '/es/', 2500);
check('/es/ also opens Spanish with no question', (await here()).lang === 'es' && !(await picker()));

// the switch stays on screen on phones, keeps ad IDs, and EN works even after choosing Spanish
for (const [w, hh] of [[320, 568], [390, 844]]) {
  for (const lang of ['en', 'es']) {
    await fresh('/'); await wipe(); await fresh(`/?lang=${lang === 'es' ? 'es&' : 'en&'}utm_source=ig&ttclid=t1&nopromo`, w, hh);
    const s = await ev(`const g=document.querySelector('.lang-nav'),r=g.getBoundingClientRect(),cs=getComputedStyle(g);const a=[...g.querySelectorAll('a')].map(x=>({t:x.textContent,cur:x.hasAttribute('aria-current'),h:Math.round(x.getBoundingClientRect().height),w:Math.round(x.getBoundingClientRect().width),href:x.getAttribute('href')}));const b=document.querySelector('.burger').getBoundingClientRect();return {vis:cs.display!=='none'&&r.width>0,inView:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=100,a,over:document.documentElement.scrollWidth-innerWidth,gap:Math.round(b.left-r.right)}`);
    check(`${lang.toUpperCase()} page ${w}px: EN / ES switch is in the header, no menu needed, 44px, nothing overflows`, s.vis && s.inView && s.a.length === 2 && s.a.every((x) => x.h >= 44 && x.w >= 44) && s.over <= 0 && s.gap >= 0, s);
    check(`${lang.toUpperCase()} page ${w}px: current language marked, links keep UTMs and ad ID`, s.a.find((x) => x.cur)?.t === lang.toUpperCase() && s.a.every((x) => /utm_source=ig/.test(x.href) && /ttclid=t1/.test(x.href)), s.a);
  }
}
await fresh('/'); await wipe(); await fresh('/?lang=es&utm_source=ig&nopromo');
await c.ev(`document.querySelector('.lang-nav a[data-setlang="en"]').click()`); await sleep(3000);
h = await here();
check('ES to EN: lands on English and stays there (does not bounce back to Spanish)', h.lang === 'en' && h.path === '/' && /utm_source=ig/.test(h.q) && !(await picker()), h);
await c.go(U + '/?utm_source=ig&nopromo', 2500);
check('...and the next visit to / stays English', (await here()).lang === 'en');

// both buy buttons go straight to Whop in both languages, and the scroll link works
for (const [name, path, label, more, finalTitle] of [['English', '/?lang=en&nopromo', 'Get Full Access', 'See what’s included ↓', 'Join Trader U 3.0'], ['Spanish', '/?lang=es&nopromo', 'Únete a Trader U', 'Ver qué incluye ↓', 'Únete a Trader U']]) {
  await fresh(path, 390, 664);
  const b = await ev(`const q=s=>document.querySelector(s);const norm=x=>x.replace(/\\s+/g,' ').trim();const hero=q('.hero .btn-go'),fin=q('#join a.btn-go');return {hero:[norm(hero.textContent),hero.href,hero.getBoundingClientRect().bottom<=innerHeight],fin:[norm(fin.textContent),fin.href],more:norm(q('.hero-more').textContent),h2:norm(q('#join h2').textContent),sub:q('#join .final-sub')?.textContent||''}`);
  check(`${name}: hero and bottom buy buttons are /checkout buttons (the rotation picks the Whop link on click)`, b.hero[1].endsWith('/checkout') && b.fin[1].endsWith('/checkout') && b.hero[0] === label && b.fin[0] === label && b.hero[2], b);
  check(`${name}: scroll link and closing title`, b.more === more && b.h2.replace(/\s+/g, ' ') === finalTitle.replace(/ 3\.0$/, name === 'English' ? ' 3.0' : ''), b);
  if (name === 'Spanish') check('Spanish: closing line', b.sub === 'Aprende a comprar y vender memecoins y únete a nuestra comunidad.', b.sub);
  const to = await ev(`document.querySelector('.hero-more').click();return 1`); await sleep(1500);
  check(`${name}: scroll link goes to the details`, await c.ev(`Math.abs(document.getElementById('what').getBoundingClientRect().top)<140`));
}

// Spanish copy
await fresh('/?lang=es&nopromo', 390, 844);
const es = await ev(`const strip=n=>n.cloneNode(true);const body=document.body.cloneNode(true);body.querySelectorAll('script,style,#langask').forEach(x=>x.remove());const attrs=[...body.querySelectorAll('[aria-label],[alt],[data-cap],[placeholder]')].map(e=>[e.getAttribute('aria-label'),e.getAttribute('alt'),e.getAttribute('data-cap')].join(' ')).join(' ');const text=body.innerText+' '+attrs;return {text,tabs:[...document.querySelectorAll('.tabs button')].map(b=>b.textContent.trim()),nav:[...document.querySelectorAll('.nav-links a')].map(a=>a.textContent.trim()),h2:[...document.querySelectorAll('h2.giant')].map(h=>h.textContent.replace(/\\s+/g,' ').trim()),feats:[...document.querySelectorAll('.offer .yes li')].map(l=>l.textContent.trim()),flow:[...document.querySelectorAll('.flow li')].map(l=>l.textContent.trim()),sub:document.querySelector('.hero-sub').textContent,titles:[...document.querySelectorAll('.panel h3')].map(h=>h.textContent.trim())}`);
check('Spanish: no "Full Access", "calls", "Obtener" or "Talleres" anywhere on the page', !/full access|\bcalls?\b|obtener|obtén|taller|workshop|Starter/i.test(es.text), es.text.match(/.{20}(full access|\bcalls?\b|obtener|obtén|taller|workshop|Starter).{20}/i)?.[0]);
check('Spanish: "llamada" only for booking a call', [...es.text.matchAll(/llamada/gi)].length >= 1 && !/llamada en|llamadas? (de|anterior)/i.test(es.text) && /Agenda una llamada para saber más/.test(es.text));
check('Spanish: sections are El curso, Ideas de trading, La comunidad, Mentalidad (no workshops)', JSON.stringify(es.titles) === JSON.stringify(['El curso', 'Ideas de trading', 'La comunidad', 'Mentalidad']) && es.tabs.length === 4, [es.titles, es.tabs]);
check('Spanish: header links', es.nav.includes('Ideas de trading') && es.nav.includes('Comunidad'), es.nav);
check('Spanish: hero sentence and Acceso completo features', es.sub === 'Te enseñamos cómo comprar y vender memecoins, paso a paso.' && es.feats[0] === 'Acceso inmediato al curso completo' && es.feats[1] === 'Comunidad privada en Discord' && es.feats[2] === 'Acceso a todos los canales donde compartimos ideas de compra y venta', es.feats);
check('Spanish: ideas section wording', /Estas son ideas que compartimos antes en Discord\. Toca una tarjeta para ver los detalles\./.test(es.text) && /Cómo compartimos una idea de trading/.test(es.text) && JSON.stringify(es.flow) === JSON.stringify(['Encontramos una moneda.', 'La investigamos.', 'La compartimos en la comunidad y explicamos qué vimos.', 'Seguimos lo que pasa después.']), es.flow);
check('Spanish: member videos title, Chepe stays, price and taxes clear', /Lo que dicen nuestros miembros\./i.test(es.text) && /Chepeex, fundador/.test(es.text) && /\$299\.99/.test(es.text) && /un solo pago, más impuestos y cargos/.test(es.text) && es.h2.includes('Acceso completo'), es.h2);
check('Spanish: no script errors', c.errors.filter((e) => !/Failed to load resource/.test(e || '')).length === 0, c.errors);
c.close();
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
