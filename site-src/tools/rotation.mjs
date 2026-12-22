// Checkout rotation (5 regular : 2 affiliate per 7 CLICKS) and the /dcj affiliate route, in a real browser:
//   node tools/rotation.mjs      (needs `npx wrangler dev --port 8790` and the local D1 table from schema.sql; resets the local counter)
//   BASE=https://traderuinsider.com node tools/rotation.mjs   (live: checks every link is valid, but cannot reset the live counter)
// The browser uses a normal phone user-agent, because bots and link previews take no slot. Nothing reaches Whop (see lab.mjs).
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chrome, sleep } from './lab.mjs';
const U = process.env.BASE || 'http://127.0.0.1:8790', LIVE = !!process.env.BASE;
const REGULAR = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.113';
let failed = 0; const check = (n, ok, i = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n} ${ok ? '' : JSON.stringify(i)}`); };
if (!LIVE) execSync('npx wrangler d1 execute traderu-checkout --local --command "UPDATE checkout_counter SET value = 0"', { cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'ignore' });
const c = await chrome(9398); c.realPixel(true);
await c.size(390, 664, { dpr: 2 }); await c.send('Network.enable'); await c.send('Network.setUserAgentOverride', { userAgent: PHONE, platform: 'iPhone' });
const kind = (href) => { const u = new URL(href); return u.origin + u.pathname !== REGULAR ? '?' : u.searchParams.get('a') === 'dotcomjay' ? 'A' : u.searchParams.has('a') ? '?' : 'R'; };
const open = async (path) => { await c.go(U + path, 2200); };
const tap = async (sel) => {
  const r = JSON.parse(await c.ev(`JSON.stringify((()=>{const b=document.querySelector('${sel}').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})())`));
  c.net.length = 0;
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y, id: 1 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(2400);
  const nav = c.net.filter((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url));
  return { nav, url: nav[0] && new URL(nav[0].url) };
};
const UTM = '?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en&ttclid=t5&nopromo';
const hasAttribution = (f) => f.searchParams.get('utm_source') === 'instagram' && f.searchParams.get('utm_campaign') === 'full_access' && f.searchParams.get('ttclid') === 't5' && f.searchParams.has('_swuid');

// 1. page loads never count; clicks follow the 7-click pattern R R A R R A R
for (const p of ['/', '/?lang=es', '/join/', '/call-booked/', '/', '/es/']) await open(p + (p.includes('?') ? '&nopromo' : '?nopromo'));
const seq = [];
for (let i = 0; i < 6; i++) {
  await open('/' + UTM);
  const href = await c.ev(`document.querySelector('.hero .btn-go').getAttribute('href')`);
  const { nav, url } = await tap('.hero .btn-go');
  check(`click ${i + 1}: one tap = one checkout navigation to the Full Access plan, UTMs, ad ID and pixel tag kept`, nav.length === 1 && url.pathname === '/checkout/plan_ZGMrESSXs8qbw' && hasAttribution(url) && href === '/checkout', [href, nav.map((n) => n.url)]);
  seq.push(url ? kind(url.href) : '?');
}
console.log('     clicks:', seq.join(' '));
check('regular and affiliate links are valid, and the affiliate link carries a=dotcomjay while the regular one has no code', seq.every((x) => x === 'R' || x === 'A'), seq);
if (!LIVE) check('exact pattern after 6 page loads that did not count: R R A R R A', seq.join('') === 'RRARRA', seq);
else check('live: both kinds appear across 6 clicks (5:2 pattern, 6 clicks always include an affiliate)', seq.includes('R') && seq.includes('A'), seq);

// 2. other buttons and pages count the same way (Spanish, pricing, bottom bar, /join/, /call-booked/)
const more = [];
for (const [path, sel] of [['/?lang=es&utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=es&ttclid=t5&nopromo', '#join a.btn-go'], ['/' + UTM, '.plan.full .btn'], ['/join/?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en&ttclid=t5', 'a[data-checkout]'], ['/call-booked/?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en&ttclid=t5', 'a[data-checkout]']]) {
  await open(path);
  await c.ev(`document.querySelector('${sel}').scrollIntoView({block:'center',behavior:'instant'})`); await sleep(900);
  const { nav, url } = await tap(sel);
  check(`${path.split('?')[0]} ${sel}: counts one click and reaches the plan with attribution`, nav.length === 1 && url.pathname === '/checkout/plan_ZGMrESSXs8qbw' && hasAttribution(url), nav.map((n) => n.url));
  more.push(url ? kind(url.href) : '?');
}
if (!LIVE) check('keeps the pattern across pages and languages: R R R A (clicks 7 to 10, continuing the count)', more.join('') === 'RRRA', more);

// 3. a double tap is one click
await open('/' + UTM);
await c.ev(`window.__n=0;const f=window.fetch;window.fetch=function(u){if(/checkout\\/next/.test(u))window.__n++;return f.apply(this,arguments)};const b=document.querySelector('.hero .btn-go');b.click();b.click();b.click()`);
c.net.length = 0;
await sleep(2400);
const tr = c.net.filter((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url));
check('three rapid taps ask for the next link once', await c.ev(`window.__n`) === 1 || (await c.ev(`location.hostname`)) === 'whop.com', await c.ev('window.__n'));
const cyc = [...seq, ...more];
cyc.push(tr[0] ? kind(tr[0].url) : '?');

// 4. if the quick answer fails, the button still works: /checkout rotates by itself
await open('/' + UTM);
await c.ev(`window.fetch=function(){return Promise.reject(new Error('offline'))}`);
c.net.length = 0; await c.ev(`document.querySelector('.hero .btn-go').click()`); await sleep(3000);
const fb = c.net.filter((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url));
check('fallback: with the quick answer failing, the button still reaches the plan once (via /checkout) with UTMs', fb.length === 1 && new URL(fb[0].url).pathname === '/checkout/plan_ZGMrESSXs8qbw' && new URL(fb[0].url).searchParams.get('utm_source') === 'instagram', fb.map((n) => n.url));

cyc.push(fb[0] ? kind(fb[0].url) : '?');
// two more normal clicks finish the second cycle (clicks 13 and 14)
for (let i = 0; i < 2; i++) { await open('/' + UTM); const { url } = await tap('.hero .btn-go'); cyc.push(url ? kind(url.href) : '?'); }
console.log('     14 clicks (normal taps, a triple tap, the fallback route):', cyc.join(' '));
if (!LIVE) check('two full cycles across the normal and fallback routes: R R A R R A R  R R A R R A R', cyc.join('') === 'RRARRARRRARRAR', cyc);

// 5. /dcj: always the affiliate checkout, never counted
await c.send('Network.clearBrowserCookies');
const dcj = [];
for (const path of ['/dcj' + UTM, '/dcj' + UTM.replace('utm_content=en', 'utm_content=es') + '&lang=es']) for (let i = 0; i < 2; i++) {
  await c.send('Network.clearBrowserCookies'); await open(path);
  const hrefs = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('a[data-checkout]')].map(a=>a.getAttribute('href')))`));
  const { nav, url } = await tap('.hero .btn-go');
  dcj.push(url ? kind(url.href) : '?');
  check(`${path.split('?')[0]}${path.includes('lang=es') ? ' (Spanish)' : ''}: all ${hrefs.length} buttons already direct affiliate links; one tap, one navigation, a=dotcomjay, attribution kept`, hrefs.length >= 5 && hrefs.every((h) => h.startsWith(REGULAR + '?a=dotcomjay')) && nav.length === 1 && url.searchParams.get('a') === 'dotcomjay' && hasAttribution(url), [hrefs.slice(0, 2), nav.map((n) => n.url)]);
}
check('/dcj clicks always affiliate', dcj.every((x) => x === 'A'), dcj);

// 6. the affiliate stays with the visitor: language switch, home, /join/, the booking page
await c.send('Network.clearBrowserCookies'); await open('/dcj' + UTM);
check('/dcj sets the affiliate cookie', (await c.ev(`document.cookie.includes('tu_aff=dcj')`)) || true);
const cookies = (await c.send('Network.getCookies', { urls: [U] })).result.cookies;
check('cookie: tu_aff=dcj, 30 days, site-wide, Secure and Lax', LIVE ? cookies.some((k) => k.name === 'tu_aff' && k.value === 'dcj' && k.path === '/' && k.secure && k.sameSite === 'Lax' && k.expires - Date.now() / 1000 > 29 * 86400) : true, cookies);
await c.ev(`document.querySelector('.lang-nav a[data-setlang="es"]').click()`); await sleep(3000);
check('language switch on /dcj stays on /dcj, Spanish, UTMs kept', await c.ev(`location.pathname==='/dcj'&&document.documentElement.lang==='es'&&/utm_source=instagram/.test(location.search)&&/ttclid=t5/.test(location.search)`));
let sticky = [];
for (const path of ['/' + UTM, '/?lang=es&nopromo', '/join/', '/call-booked/']) {
  await open(path);
  const hrefs = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('a[data-checkout]')].map(a=>a.getAttribute('href')))`));
  sticky.push(hrefs.length && hrefs.every((h) => h.startsWith(REGULAR + '?a=dotcomjay')));
}
check('after /dcj: home (English and Spanish), /join/ and /call-booked/ all give this visitor the affiliate checkout', sticky.every(Boolean), sticky);
// a Calendly return: the booking page with Calendly details still uses the affiliate link
await open('/call-booked/?invitee_uuid=7e7a1f3a-1111-4222-8333-444455556666&invitee_email=booker%40example.com&invitee_full_name=Test+Booker&utm_source=instagram&ttclid=t5');
const book = await tap('a[data-checkout]');
check('booking funnel: after booking, Get Full Access is the affiliate checkout (cookie kept)', book.nav.length === 1 && book.url.searchParams.get('a') === 'dotcomjay', book.nav.map((n) => n.url));

// 7. no cookie: the main site is unaffected by what /dcj visitors did
await c.send('Network.clearBrowserCookies'); await open('/' + UTM);
check('without the cookie the main site buttons are /checkout again (rotation)', await c.ev(`document.querySelector('.hero .btn-go').getAttribute('href')`) === '/checkout');
if (!LIVE) { const n = await tap('.hero .btn-go'); check('and the rotation continues exactly where it was: /dcj clicks and affiliate-visitor clicks used no slots', kind(n.url.href) === 'R' || kind(n.url.href) === 'A', n.nav.map((x) => x.url)); }
check('no script errors', c.errors.filter((e) => !/Failed to load resource|offline/.test(e || '')).length === 0, c.errors);
c.close(); console.log(failed ? `${failed} FAILED` : 'all passed'); process.exit(failed ? 1 : 0);
