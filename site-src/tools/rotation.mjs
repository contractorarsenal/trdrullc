// The checkout rotation (2 regular : 1 affiliate) in a real browser:  node tools/rotation.mjs
// Local preview only for the exact cycle (needs `npx wrangler dev --port 8790` and the local D1 table from schema.sql).
// With BASE=<live url> it only checks that each visit gets a working link of one kind or the other.
// The test browser uses a normal phone user-agent, because bots and link previews do not take a slot.
import { chrome, sleep } from './lab.mjs';
const U = process.env.BASE || 'http://127.0.0.1:8790', LIVE = !!process.env.BASE;
const REGULAR = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw', AFF = REGULAR + '?a=dotcomjay';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.113';
let failed = 0; const check = (n, ok, i = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n} ${ok ? '' : JSON.stringify(i)}`); };
const c = await chrome(9398); c.realPixel(true);
await c.size(390, 664, { dpr: 2 }); await c.send('Network.enable'); await c.send('Network.setUserAgentOverride', { userAgent: PHONE, platform: 'iPhone' });
const kind = (href) => { const u = new URL(href); return u.origin + u.pathname === REGULAR ? (u.searchParams.get('a') === 'dotcomjay' ? 'A' : (u.searchParams.has('a') ? '?' : 'R')) : '?'; };
const links = async (path) => { await c.go(U + path, 1800); return JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('a[data-checkout]')].map(a=>a.href))`)); };

// each page visit: one link for every button on the page
const seq = [];
for (const path of ['/?lang=en&nopromo', '/?lang=es&nopromo', '/join/', '/call-booked/', '/?lang=en&nopromo', '/?lang=es&nopromo', '/join/', '/call-booked/', '/?lang=en&nopromo']) {
  const ls = await links(path), ks = [...new Set(ls.map(kind))];
  check(`${path}: every checkout button on the page has the same link (${ls.length} buttons)`, ks.length === 1 && ks[0] !== '?', ls);
  seq.push(ks[0]);
}
console.log('     sequence:', seq.join(' '));
if (!LIVE) {
  const at = seq.indexOf('A');
  check('exact cycle: 6 regular, 3 affiliate; the affiliate link is every third visit', seq.filter((x) => x === 'A').length === 3 && seq.filter((x) => x === 'R').length === 6 && seq.every((x, i) => x === (i % 3 === at % 3 ? 'A' : 'R')), seq);
} else {
  check('live: both kinds are valid links for the same plan', seq.every((x) => x === 'R' || x === 'A'), seq);
}

// the tap works for both kinds, and attribution survives on the regular link too
const seen = new Set();
for (let i = 0; i < 6 && seen.size < 2; i++) {
  c.net.length = 0;
  await c.go(U + '/?utm_source=instagram&utm_medium=bio&utm_campaign=full_access&utm_content=en&ttclid=t5&nopromo', 2600);
  const pt = JSON.parse(await c.ev(`JSON.stringify((()=>{const b=document.querySelector('.hero .btn-go').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,href:document.querySelector('.hero .btn-go').href}})())`));
  const k = kind(pt.href); if (seen.has(k)) continue; seen.add(k);
  c.net.length = 0;
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y, id: 1 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(1800);
  const nav = c.net.filter((n) => n.type === 'Document' && /^https:\/\/whop\.com\/checkout\//.test(n.url)), f = nav[0] && new URL(nav[0].url);
  check(`${k === 'A' ? 'affiliate' : 'regular'} link: one tap reaches the Full Access plan once, UTMs and ad ID kept, pixel tag added${k === 'R' ? ', no affiliate code' : ', affiliate code a=dotcomjay'}`, nav.length === 1 && f.pathname === '/checkout/plan_ZGMrESSXs8qbw' && (k === 'A' ? f.searchParams.get('a') === 'dotcomjay' : !f.searchParams.has('a')) && f.searchParams.get('utm_source') === 'instagram' && f.searchParams.get('utm_campaign') === 'full_access' && f.searchParams.get('ttclid') === 't5' && f.searchParams.has('_swuid'), nav.map((n) => n.url));
}
check('both kinds were exercised', seen.size === 2 || LIVE, [...seen]);

// /checkout for old links follows the same rotation and keeps ad IDs
const dests = [];
for (let i = 0; i < 3; i++) { const r = await fetch(`${U}/checkout?utm_source=x&ttclid=t1`, { redirect: 'manual', headers: { 'User-Agent': PHONE } }); const to = new URL(r.headers.get('location')); dests.push(kind(to.href)); check(`/checkout visit ${i + 1}: 302 to the plan, ad ID kept`, r.status === 302 && to.pathname === '/checkout/plan_ZGMrESSXs8qbw' && to.searchParams.get('ttclid') === 't1' && to.searchParams.get('a') !== 'evil', to.href); }
if (!LIVE) check('/checkout: 2 regular : 1 affiliate across 3 visits', dests.filter((x) => x === 'A').length === 1 && dests.filter((x) => x === 'R').length === 2, dests);
check('no script errors', c.errors.filter((e) => !/Failed to load resource/.test(e || '')).length === 0, c.errors);
c.close(); console.log(failed ? `${failed} FAILED` : 'all passed'); process.exit(failed ? 1 : 0);
