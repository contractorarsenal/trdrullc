// Whop Pixel and checkout attribution, in a real browser against the local Worker preview:
//   node tools/pixel.mjs        (needs: npx wrangler dev --port 8790)
// Nothing here reaches Whop. lab.mjs records the pixel's requests and answers them locally; whop.com pages are stubs.
import { chrome, sleep } from './lab.mjs';
const U = process.env.BASE || 'http://127.0.0.1:8790';
const BIZ = 'biz_3eVJUF2cOGYU3z', AFF = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay';
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(info)}`); };
const c = await chrome(9392);
c.realPixel(true);
await c.size(390, 844);
const reset = () => { c.net.length = 0; };
const events = () => c.net.filter((n) => n.method === 'POST' && /t\.whop\.tw\/conversions/.test(n.url)).map((n) => JSON.parse(n.body));
const loads = () => c.ev(`document.querySelectorAll('script[src*="t.whop.tw/s.js"]').length + (window.whop ? 0 : 99)`);
const visit = async (path, wait = 3500) => { if (await c.ev(`location.origin`) !== new URL(U).origin) await c.go(U + '/favicon.svg', 400); await c.ev(`try{localStorage.removeItem('u-lang');localStorage.removeItem('u-lang-asked')}catch(e){}`); reset(); await c.go(U + path, wait); };

// ── a page view, once, for the right account, on every page ──
for (const [name, path] of [['English home', '/?nopromo'], ['Spanish home', '/?lang=es&nopromo'], ['/join/', '/join/'], ['/join/ Spanish', '/join/?lang=es'], ['/call-booked/', '/call-booked/'], ['/free-class/', '/free-class/'], ['checkout-closed style pages', '/workshops/'], ['legal page', '/terms.html']]) {
  await visit(path);
  const ev = events(), page = ev.filter((e) => e.event_name === 'page');
  check(`${name}: pixel script loaded once`, await loads() === 1, await loads());
  check(`${name}: exactly one page view, for ${BIZ}`, page.length === 1 && page[0].company_id === BIZ && ev.every((e) => e.company_id === BIZ), ev.map((e) => [e.event_name, e.company_id]));
  check(`${name}: scope is only this account`, await c.ev(`JSON.stringify(whop.s)`) === JSON.stringify([BIZ]));
}
// the Spanish home really is Spanish
await visit('/?lang=es&nopromo');
check('Spanish home: page is Spanish with the pixel', await c.ev(`document.documentElement.lang`) === 'es' && events().some((e) => e.event_name === 'page' && /lang=es/.test(e.url)));

// ── ad IDs and UTMs reach the page view; the language switch keeps one pixel per page ──
await visit('/?utm_source=tiktok&utm_campaign=t1&ttclid=abc123&nopromo');
check('page view records the UTMs and ad click ID', events().some((e) => e.event_name === 'page' && /utm_source=tiktok/.test(e.url) && /ttclid=abc123/.test(e.url) && /utm_campaign=t1/.test(e.url)));
reset();
await c.ev(`document.querySelector('.lang-nav a[data-setlang="es"]').click()`);
await sleep(3500);
check('EN to ES switch: Spanish page, one pixel load, one page view', await c.ev(`document.documentElement.lang`) === 'es' && await loads() === 1 && events().filter((e) => e.event_name === 'page').length === 1, [await loads(), events().map((e) => e.event_name)]);

// ── checkout: a normal link straight to Whop, affiliate code intact, tracking carried, pixel link added ──
for (const [name, path, sel] of [['English home hero card', '/?utm_source=tiktok&utm_medium=paid&utm_campaign=t1&ttclid=abc123&fbclid=fb9&nopromo', '.plan.full .btn'], ['Spanish home', '/?lang=es&utm_source=ig&nopromo', '.plan.full .btn'], ['/join/', '/join/?utm_source=tiktok&ttclid=abc123', 'a[data-checkout]'], ['/call-booked/', '/call-booked/?utm_source=ig', 'a[data-checkout]']]) {
  await visit(path);
  const href = await c.ev(`document.querySelector('${sel}').getAttribute('href')`);
  check(`${name}: button is the /checkout link until clicked (a page load never counts)`, href === '/checkout', href);
  const q = new URLSearchParams(path.split('?')[1] || '');
  reset();
  await c.ev(`document.querySelector('${sel}').click()`);
  await sleep(2400);
  const nav = c.net.find((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url));
  const f = nav && new URL(nav.url);
  check(`${name}: click goes to the Full Access plan (the test browser counts as a bot, so the affiliate link)`, !!f && f.pathname === '/checkout/plan_ZGMrESSXs8qbw' && f.searchParams.get('a') === 'dotcomjay', nav && nav.url);
  check(`${name}: UTMs and ad IDs carried onto the link, nothing else added`, !!f && ['utm_source', 'utm_medium', 'utm_campaign', 'ttclid', 'fbclid'].filter((k) => q.has(k)).every((k) => f.searchParams.get(k) === q.get(k)) && [...f.searchParams.keys()].every((k) => k === 'a' || k === '_swuid' || /^(utm_|fbclid|ttclid)/.test(k)), nav && nav.url);
  check(`${name}: the pixel added the visitor to the link when followed`, !!f && f.searchParams.has('_swuid'), nav && nav.url);
  check(`${name}: checkout click sent no pixel purchase or checkout event (Whop records those itself)`, !events().some((e) => /purchase|checkout/i.test(e.event_name)), events().map((e) => e.event_name));
}

// ── /dcj: the same pages, every button already a direct affiliate link, language switch stays on /dcj ──
for (const [name, path] of [['/dcj English', '/dcj?utm_source=ig&ttclid=t3&nopromo'], ['/dcj Spanish', '/dcj?lang=es&utm_source=ig&ttclid=t3&nopromo']]) {
  await visit(path);
  const all = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('a[data-checkout]')].map(a=>a.href))`));
  check(`${name}: all ${all.length} buy buttons are direct affiliate links with UTMs and ad ID`, all.length >= 5 && all.every((h) => { const u = new URL(h); return u.origin + u.pathname === 'https://whop.com/checkout/plan_ZGMrESSXs8qbw' && u.searchParams.get('a') === 'dotcomjay' && u.searchParams.get('utm_source') === 'ig' && u.searchParams.get('ttclid') === 't3'; }), all);
  reset(); await c.ev(`document.querySelector('.hero .btn-go').click()`); await sleep(1800);
  const nav = c.net.find((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url)), f = nav && new URL(nav.url);
  check(`${name}: the hero button goes to checkout at once with a=dotcomjay and the pixel tag`, !!f && f.searchParams.get('a') === 'dotcomjay' && f.searchParams.has('_swuid') && c.net.filter((n) => /\/checkout\/next/.test(n.url)).length === 0, nav && nav.url);
}
await visit('/dcj?utm_source=ig&nopromo');
check('/dcj language switch stays on /dcj and keeps UTMs', JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.lang-nav a')].map(a=>a.getAttribute('href')))`)).every((h) => h.startsWith('/dcj?lang=') && /utm_source=ig/.test(h)));
check('/dcj is not indexed', await c.ev(`!!document.querySelector('meta[name=robots][content*=noindex]')`));

// ── the hero button: one real touch tap goes straight to checkout with attribution, in both languages ──
const tap = async (sel) => {
  const r = JSON.parse(await c.ev(`JSON.stringify((()=>{const b=document.querySelector('${sel}').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})())`));
  const pt = [{ x: r.x, y: r.y, id: 1 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const SOCIAL = [['Instagram English', '/?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en&nopromo', 'en', 'Get Full Access'], ['TikTok English', '/?utm_source=tiktok&utm_medium=bio&utm_campaign=full_access&utm_content=en&ttclid=tt1&nopromo', 'en', 'Get Full Access'], ['Instagram Spanish', '/?lang=es&utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=es&nopromo', 'es', 'Únete a Trader U'], ['TikTok Spanish', '/?lang=es&utm_source=tiktok&utm_medium=bio&utm_campaign=full_access&utm_content=es&ttclid=tt2&nopromo', 'es', 'Únete a Trader U']];
for (const [name, path, lang, label] of SOCIAL) {
  for (const [w, h] of [[320, 568], [390, 664], [390, 844]]) {
    await c.size(w, h); await visit(path, 3000);
    const m = JSON.parse(await c.ev(`JSON.stringify((()=>{const b=document.querySelector('.hero .btn-go'),r=b.getBoundingClientRect(),m=document.querySelector('.hero-more').getBoundingClientRect();return {text:b.textContent.replace(/\\s+/g,' ').trim(),bottom:Math.round(r.bottom),h:Math.round(r.height),moreH:Math.round(m.height),over:document.documentElement.scrollWidth-innerWidth,vh:innerHeight}})())`));
    check(`${name} ${w}x${h}: hero button "${label}" fully on the first screen, 44px targets, no sideways scroll`, m.text === label && m.bottom <= m.vh && m.h >= 44 && m.moreH >= 40 && m.over <= 0, m);
  }
  await c.size(390, 664); await visit(path, 3000);
  const q = new URLSearchParams(path.split('?')[1]);
  await c.ev(`window.__ev=[];document.addEventListener('click',e=>{if(e.target.closest('.hero .btn-go'))window.__ev=JSON.parse(JSON.stringify(window.dataLayer.filter(x=>x.event==='checkout_initiated')))},true)`);
  reset(); await tap('.hero .btn-go'); await sleep(2400);
  const nav = c.net.find((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url));
  const f = nav && new URL(nav.url);
  check(`${name}: one tap on the hero button reaches the Full Access checkout`, !!f && f.pathname === '/checkout/plan_ZGMrESSXs8qbw' && f.searchParams.get('a') === 'dotcomjay', nav && nav.url);
  check(`${name}: UTMs, ad ID and the pixel's visitor tag arrive with it`, !!f && ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ttclid'].filter((k) => q.has(k)).every((k) => f.searchParams.get(k) === q.get(k)) && f.searchParams.has('_swuid'), nav && nav.url);
  check(`${name}: exactly one checkout navigation per tap`, c.net.filter((n) => n.type === 'Document' && /whop\.com\/checkout/.test(n.url)).length === 1);
}
// analytics, read before the page leaves
for (const [name, path, lang] of [['English', '/?nopromo', 'en'], ['Spanish', '/?lang=es&nopromo', 'es']]) {
  await c.size(390, 844); await visit(path, 3000);
  await c.ev(`document.querySelector('.hero-more').click()`); await sleep(1500);
  check(`${name}: "See what's included" scrolls to the details`, await c.ev(`Math.abs(document.getElementById('what').getBoundingClientRect().top)<160`));
  await visit(path, 3000);
  const ev = JSON.parse(await c.ev(`(async()=>{document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);const hit=s=>document.querySelector(s).click();const out=[];for(const [sel,wait] of [['.hero .btn-go'],['.nav a[data-checkout],nav a[data-checkout]'],['.plan.full .btn'],['#sticky a'],['#join a[data-checkout],.final a[data-checkout]']]){const el=document.querySelector(sel);if(el){el.click();await new Promise(r=>setTimeout(r,1700))}}return JSON.stringify(window.dataLayer.filter(e=>e.event==='checkout_initiated'))})()`));
  check(`${name}: Full Access clicks carry location, plan, value and language`, ev.length >= 3 && ev.every((e) => e.language === lang && e.plan === 'full' && e.value === 299.99 && e.currency === 'USD') && ev.some((e) => e.cta_location === 'hero') && ev.some((e) => e.cta_location === 'nav') && ev.some((e) => e.cta_location === 'pricing'), ev.map((e) => [e.cta_location, e.language]));
}
await c.size(390, 844);

// ── /checkout still works for old links and keeps the same plan and affiliate code ──
{
  const r = await fetch(`${U}/checkout?utm_source=x&ttclid=t1&a=evil`, { redirect: 'manual' });
  const to = new URL(r.headers.get('location'));
  check('/checkout fallback: 302 to the same plan (regular or affiliate, never a spoofed code), ad IDs kept', r.status === 302 && to.pathname === '/checkout/plan_ZGMrESSXs8qbw' && [null, 'dotcomjay'].includes(to.searchParams.get('a')) && to.searchParams.get('ttclid') === 't1' && to.searchParams.getAll('a').length <= 1, to.href);
}

// ── /call-booked/: only a Calendly booking counts ──
const BOOK = '?invitee_uuid=7e7a1f3a-1111-4222-8333-444455556666&invitee_email=booker%40example.com&invitee_full_name=Test+Booker&event_start_time=2026-12-20T18%3A00%3A00Z';
const schedules = () => events().filter((e) => e.event_name === 'schedule');
await visit('/call-booked/'); await c.ev(`localStorage.clear()`);
await visit('/call-booked/');
check('direct visit: no booking reported', schedules().length === 0, events().map((e) => e.event_name));
for (const bad of ['?invitee_email=booker%40example.com', '?invitee_uuid=7e7a1f3a-1111-4222-8333-444455556666', '?invitee_uuid=zzz&invitee_email=nope', '?utm_source=ig']) {
  await visit('/call-booked/' + bad);
  check(`incomplete address (${bad.slice(0, 40)}): no booking reported`, schedules().length === 0);
}
await visit('/call-booked/' + BOOK);
check('Calendly redirect: one schedule event with the booking ID, email and name', schedules().length === 1 && schedules()[0].event_id && /cal_7e7a1f3a-1111-4222-8333-444455556666$/.test(schedules()[0].event_id) && schedules()[0].user?.email === 'booker@example.com' && schedules()[0].company_id === BIZ, schedules());
reset(); await c.ev(`location.reload()`); await sleep(3500);
check('refresh: no second booking', schedules().length === 0 && events().some((e) => e.event_name === 'page'), events().map((e) => e.event_name));
await visit('/call-booked/' + BOOK);
check('same booking link opened again: no second booking', schedules().length === 0);
await c.ev(`localStorage.clear()`); await visit('/call-booked/' + BOOK);
check('even with browser storage cleared the event ID is the same, so Whop counts it once', schedules().length === 1 && /^[\s\S]*cal_7e7a1f3a-1111-4222-8333-444455556666$/.test(schedules()[0].event_id));
await c.ev(`localStorage.clear()`);

// ── leads: only after the form really succeeded ──
const stub = (ok) => c.ev(`(()=>{window.__real=window.__real||window.fetch;window.__ok=${ok};window.fetch=(u,o)=>/\\/api\\/support/.test(u)?Promise.resolve(new Response(JSON.stringify({success:window.__ok}),{status:window.__ok?200:500,headers:{'Content-Type':'application/json'}})):window.__real(u,o)})()`);
const fill = (v) => c.ev(`(()=>{const v=${JSON.stringify(v)};for(const k in v)document.getElementById('help-'+k).value=v[k]})()`);
const send = () => c.ev(`document.getElementById('help-form').requestSubmit()`);
const leads = () => events().filter((e) => e.event_name === 'lead');
for (const [lang, path] of [['English', '/?nopromo'], ['Spanish', '/?lang=es&nopromo']]) {
  await visit(path);
  await c.ev(`document.querySelector('#live-help-btn').click()`); await sleep(400);
  await stub(false);
  await fill({ name: 'Test Person', email: 'test@example.com', instagram: 'abc', message: 'Question before I join' });
  reset(); await send(); await sleep(1500);
  check(`${lang}: failed submission is not a lead`, leads().length === 0 && await c.ev(`!document.getElementById('help-error').classList.contains('hidden')`), events().map((e) => e.event_name));
  await fill({ name: 'Test Person', email: 'bad', instagram: '', message: '' }); reset(); await send(); await sleep(600);
  check(`${lang}: invalid form is not a lead`, leads().length === 0);
  await fill({ name: 'Test Person', email: 'test@example.com', instagram: 'abc', message: 'Question before I join' });
  await stub(true); reset(); await send(); await sleep(1800);
  check(`${lang}: successful submission is exactly one lead with its own ID, email and name`, leads().length === 1 && /^lead_.{8,}/.test(leads()[0].event_id) && leads()[0].user?.email === 'test@example.com' && leads()[0].company_id === BIZ, leads());
  const first = leads()[0]?.event_id;
  reset(); await c.ev(`document.getElementById('help-done-btn').click()`); await sleep(500);
  await fill({ name: 'Test Person', email: 'test@example.com', instagram: 'abc', message: 'Question before I join' }); await send(); await sleep(1200);
  check(`${lang}: sending the identical message again is not a second lead`, leads().length === 0);
  await fill({ name: 'Other Person', email: 'other@example.com', instagram: 'abc', message: 'A different question' }); await send(); await sleep(1500);
  check(`${lang}: a different message is a new lead with a new ID`, leads().length === 1 && leads()[0].event_id !== first, leads().map((l) => l.event_id));
}
// existing members writing in (cancel, free class) are not leads
await visit('/?nopromo#support-free-class'); await sleep(600); await stub(true);
await fill({ name: 'Member', email: 'member@example.com', instagram: 'abc', message: 'Free class please' }); reset(); await send(); await sleep(1500);
check('free class request from a member is not a lead', leads().length === 0 && await c.ev(`!document.getElementById('help-success').classList.contains('hidden')`));
await visit('/?nopromo');
check('opening the page or the form never counts a lead', leads().length === 0 && !events().some((e) => e.event_name === 'schedule'));

check('no script errors', c.errors.filter((e) => !/Failed to load resource/.test(e || '')).length === 0, c.errors);
c.close();
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
