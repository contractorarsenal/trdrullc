import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import worker from '../../src/index.js';

const FULL = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay', STARTER = 'https://whop.com/checkout/starter-placeholder';
const counter = () => { let v = 0; return { count: () => v, prepare: () => ({ first: async () => ({ value: ++v }) }) }; };
const hit = (env, path, init) => worker.fetch(new Request('https://traderuinsider.com' + path, init), env);
const to = async (r) => (await r).headers.get('Location');

const REGULAR = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw';
const person = { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone) Safari' } };
const post = (env, path, init = {}) => worker.fetch(new Request('https://traderuinsider.com' + path, { method: 'POST', ...init }), env);
test('Full Access: 5 regular and 2 affiliate per 7 clicks (R R A R R A R), two full cycles across /checkout and /checkout/next; same plan, affiliate code never taken from the address', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  const R = REGULAR, A = FULL;
  const seen = [];
  for (let i = 0; i < 14; i++) {
    if (i % 3 === 1) seen.push((await (await post(env, '/checkout/next', person)).json()).url);
    else seen.push(await to(hit(env, i % 2 ? '/checkout/?a=someoneelse' : '/checkout', person)));
  }
  assert.deepEqual(seen, [R, R, A, R, R, A, R, R, R, A, R, R, A, R]);
  assert.equal(db.count(), 14);
});
test('POST /checkout/next counts one click and says which link; /checkout shares the same count', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  const next = async () => { const r = await post(env, '/checkout/next', person); assert.equal(r.status, 200); assert.equal(r.headers.get('Cache-Control'), 'no-store, no-cache'); return (await r.json()).url; };
  assert.deepEqual([await next(), await next(), await to(hit(env, '/checkout', person)), await next()], [REGULAR, REGULAR, FULL, REGULAR]);
  assert.equal(db.count(), 4);
});
test('/checkout/next: POST only, same site only, closed means nothing, no counter means the affiliate link', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  assert.equal((await hit(env, '/checkout/next', person)).status, 405);
  assert.equal((await post(env, '/checkout/next', { headers: { ...person.headers, Origin: 'https://evil.test' } })).status, 403);
  assert.equal((await post({ ...env, FULL_CHECKOUT_OPEN: 'false' }, '/checkout/next', person)).status, 503);
  assert.equal(db.count(), 0);
  assert.equal((await (await post({ FULL_CHECKOUT_OPEN: 'true' }, '/checkout/next', person)).json()).url, FULL);
});
test('prefetches, HEAD, bots and link previews take no slot; no counter means the affiliate link', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  assert.equal((await hit(env, '/checkout', { method: 'HEAD' })).status, 204);
  assert.equal((await hit(env, '/checkout', { headers: { 'Sec-Purpose': 'prefetch' } })).status, 204);
  for (const ua of ['Googlebot/2.1', 'facebookexternalhit/1.1', 'Slackbot-LinkExpanding', 'TikTok-preview-bot', '']) {
    assert.equal(await to(hit(env, '/checkout', { headers: { 'User-Agent': ua } })), FULL);
    assert.equal((await (await post(env, '/checkout/next', { headers: { 'User-Agent': ua } })).json()).url, FULL);
  }
  assert.equal(db.count(), 0);
  assert.equal(await to(hit({ FULL_CHECKOUT_OPEN: 'true' }, '/checkout', person)), FULL);
  const broken = { prepare: () => ({ first: async () => { throw new Error('d1 down'); } }) };
  assert.equal(await to(hit({ FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: broken }, '/checkout', person)), FULL);
  const odd = { prepare: () => ({ first: async () => ({ value: 'x' }) }) };
  assert.equal(await to(hit({ FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: odd }, '/checkout', person)), FULL);
});
test('Instagram and TikTok in-app visitors rotate like anyone else', async () => {
  const env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: counter() };
  const seen = [];
  for (const ua of ['Mozilla/5.0 (iPhone) Instagram 330.0', 'Mozilla/5.0 (iPhone) musical_ly_35.1.0 JsSdk/2.0', 'Mozilla/5.0 (iPhone) Instagram 330.0']) seen.push(await to(hit(env, '/checkout', { headers: { 'User-Agent': ua } })));
  assert.deepEqual(seen, [REGULAR, REGULAR, FULL]);
});
test('visitors who came through /dcj skip the rotation everywhere and count nothing', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  const aff = { headers: { ...person.headers, Cookie: 'x=1; tu_aff=dcj; y=2' } };
  for (let i = 0; i < 4; i++) {
    assert.equal(await to(hit(env, '/checkout?utm_source=ig', aff)), FULL + '&utm_source=ig');
    assert.equal((await (await post(env, '/checkout/next', aff)).json()).url, FULL);
  }
  assert.equal(db.count(), 0);
  for (const bad of ['tu_aff=other', 'xtu_aff=dcj', 'tu_aff=dcjx']) assert.equal(await to(hit({ ...env, CHECKOUT_DB: counter() }, '/checkout', { headers: { ...person.headers, Cookie: bad } })), REGULAR);
});
test('the two switches are independent', async () => {
  const base = { CHECKOUT_URL_CALLS: STARTER }; // no counter: the affiliate link
  const fullOnly = { ...base, FULL_CHECKOUT_OPEN: 'true', STARTER_CHECKOUT_OPEN: 'false' };
  assert.equal(await to(hit(fullOnly, '/checkout')), FULL);
  assert.equal((await hit(fullOnly, '/checkout/calls')).status, 503);
  const starterOnly = { ...base, FULL_CHECKOUT_OPEN: 'false', STARTER_CHECKOUT_OPEN: 'true' };
  assert.equal(await to(hit(starterOnly, '/checkout/calls')), STARTER);
  assert.equal((await hit(starterOnly, '/checkout')).status, 503);
});
test('a closed switch redirects nobody and counts nothing', async () => {
  for (const flag of [undefined, 'false', 'TRUE', '1']) {
    const db = counter(), env = { FULL_CHECKOUT_OPEN: flag, STARTER_CHECKOUT_OPEN: flag, CHECKOUT_DB: db, CHECKOUT_URL_CALLS: STARTER };
    for (const path of ['/checkout', '/checkout/calls']) {
      const r = await hit(env, path);
      assert.equal(r.status, 503);
      assert.equal(r.headers.get('Location'), null);
    }
    assert.equal(db.count(), 0);
  }
});
test('Starter goes only to its own Whop link, never counted', async () => {
  const db = counter(), open = { STARTER_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, };
  assert.equal(await to(hit({ ...open, CHECKOUT_URL_CALLS: STARTER }, '/checkout/calls', { headers: { 'User-Agent': 'Instagram' } })), STARTER);
  for (const bad of [undefined, '', 'https://evil.test/x', FULL, 'https://whop.com/checkout/plan_ZGMrESSXs8qbw']) assert.equal((await hit({ ...open, CHECKOUT_URL_CALLS: bad }, '/checkout/calls')).status, 503);
  assert.equal(db.count(), 0);
});
test('the committed settings: Full Access open, Starter held, each with its own checkout', async () => {
  const toml = readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8');
  const v = Object.fromEntries([...toml.matchAll(/^(\w+) = "([^"]*)"$/gm)].map((m) => [m[1], m[2]]));
  assert.equal(await to(hit(v, '/checkout')), FULL);
  assert.equal((await hit(v, '/checkout/calls')).status, 503);
  assert.equal(await to(hit({ ...v, STARTER_CHECKOUT_OPEN: 'true' }, '/checkout/calls')), 'https://whop.com/checkout/plan_9wT9gL0CbnDAb');
});
test('videos answer byte ranges', async () => {
  const env = { ASSETS: { fetch: async () => new Response('0123456789', { headers: { 'Content-Type': 'video/mp4' } }) } };
  const get = async (range) => { const r = await hit(env, '/assets/video/a.mp4', range ? { headers: { Range: range } } : undefined); return [r.status, r.headers.get('Content-Range'), await r.text()]; };
  assert.deepEqual(await get(), [200, null, '0123456789']);
  assert.deepEqual(await get('bytes=0-1'), [206, 'bytes 0-1/10', '01']);
  assert.deepEqual(await get('bytes=7-'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await get('bytes=-3'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await get('bytes=8-99'), [206, 'bytes 8-9/10', '89']);
  assert.deepEqual(await get('bytes=10-'), [416, 'bytes */10', '']);
});

test('the fallback /checkout keeps ad IDs and UTMs, and never lets the address change the affiliate code', async () => {
  const env = { FULL_CHECKOUT_OPEN: 'true' };
  const to2 = async (path) => new URL(await to(hit(env, path)));
  const u = await to2('/checkout?ttclid=abc&utm_source=tiktok&utm_campaign=c1&fbclid=f&a=someoneelse&other=1');
  assert.equal(u.origin + u.pathname, 'https://whop.com/checkout/plan_ZGMrESSXs8qbw');
  assert.deepEqual([...u.searchParams], [['a', 'dotcomjay'], ['ttclid', 'abc'], ['utm_source', 'tiktok'], ['utm_campaign', 'c1'], ['fbclid', 'f']]);
});

const PAGE = '<a href="/checkout" data-checkout class="x">Buy</a><a href="/checkout/calls" data-plan="calls">Starter</a><a href="/#support">Help</a>';
const assets = (body = PAGE, type = 'text/html; charset=utf-8', status = 200) => ({ fetch: async () => new Response(body, { status, headers: { 'Content-Type': type, ETag: '"x"' } }) });
test('closed, wrong type, errors and HEAD leave the page exactly as it is', async () => {
  for (const [env, path, init] of [
    [{ FULL_CHECKOUT_OPEN: 'false', ASSETS: assets() }, '/join/'],
    [{ ASSETS: assets() }, '/'],
    [{ FULL_CHECKOUT_OPEN: 'true', ASSETS: assets(PAGE, 'application/json') }, '/join/'],
    [{ FULL_CHECKOUT_OPEN: 'true', ASSETS: assets(PAGE, 'text/html', 404) }, '/join/'],
    [{ FULL_CHECKOUT_OPEN: 'true', ASSETS: assets() }, '/join/', { method: 'HEAD' }],
  ]) {
    const res = await hit(env, path, init);
    if (init?.method !== 'HEAD') assert.equal(await res.text(), PAGE, path);
    assert.ok(!(res.headers.get('Content-Type') || '').includes('json') || path === '/join/');
  }
});
test('the pixel is on the page that says checkout is closed, once, for the right account', async () => {
  const html = await (await hit({ FULL_CHECKOUT_OPEN: 'false' }, '/checkout')).text();
  assert.equal(html.split('whop.setScope("biz_3eVJUF2cOGYU3z")').length - 1, 1);
  assert.equal(html.split('https://t.whop.tw').length - 1, 1);
});

const GET = (env, path, init = person) => hit(env, path, init);
const links = (html) => [...html.matchAll(/href="([^"]+)" data-checkout/g)].map((m) => m[1]);
test('main pages keep their /checkout buttons and never use a slot on load', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, ASSETS: assets() };
  for (const path of ['/', '/?lang=es', '/join/', '/call-booked/', '/es/']) assert.deepEqual(links(await (await GET(env, path)).text()), ['/checkout']);
  assert.equal(db.count(), 0);
});
test('/dcj is the homepage with every buy button on the affiliate checkout, outside the rotation', async () => {
  const db = counter(), page = PAGE + '<a href="/?lang=en" data-setlang="en">EN</a><a href="/?lang=es" data-setlang="es">ES</a><meta name="viewport" content="x">';
  const env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, ASSETS: { fetch: async (r) => new Response((new URL(r.url).pathname === '/es/' ? 'ES' : 'EN') + page, { headers: { 'Content-Type': 'text/html' } }) } };
  for (const [path, which] of [['/dcj', 'EN'], ['/dcj?lang=en&utm_source=ig', 'EN'], ['/dcj?lang=es', 'ES']]) {
    const res = await GET(env, path), html = await res.text();
    assert.ok(html.startsWith(which), path);
    assert.deepEqual(links(html), [FULL]);
    assert.ok(html.includes('href="/dcj?lang=en"') && html.includes('href="/dcj?lang=es"') && !html.includes('href="/?lang='));
    assert.ok(html.includes('<meta name="robots" content="noindex,nofollow">'));
    assert.match(res.headers.get('Set-Cookie'), /^tu_aff=dcj; Path=\/; Max-Age=2592000; SameSite=Lax; Secure$/);
    assert.equal(res.headers.get('Cache-Control'), 'private, no-cache');
  }
  assert.equal(db.count(), 0);
  const slash = await GET(env, '/dcj/?lang=es&utm_source=ig');
  assert.equal(slash.status, 308);
  assert.equal(slash.headers.get('Location'), 'https://traderuinsider.com/dcj?lang=es&utm_source=ig');
  assert.equal((await hit(env, '/dcj', { method: 'POST' })).status, 405);
});
test('/dcj when checkout is closed keeps the /checkout buttons (not open yet) and still sets nothing sold', async () => {
  const env = { FULL_CHECKOUT_OPEN: 'false', ASSETS: assets() };
  assert.deepEqual(links(await (await GET(env, '/dcj')).text()), ['/checkout']);
});
test('after /dcj, every selling page gives that visitor the affiliate checkout; others are unchanged', async () => {
  const env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: counter(), ASSETS: assets() };
  const aff = { headers: { ...person.headers, Cookie: 'tu_aff=dcj' } };
  for (const path of ['/', '/?lang=es', '/join/', '/call-booked/', '/es/']) {
    assert.deepEqual(links(await (await GET(env, path, aff)).text()), [FULL], path);
    assert.deepEqual(links(await (await GET(env, path)).text()), ['/checkout'], path);
  }
  assert.equal(env.CHECKOUT_DB.count(), 0);
  const res = await GET(env, '/join/', aff);
  assert.equal(res.headers.get('Set-Cookie'), null);
});

test('Preview and other addresses never touch the shared checkout counter (affiliate fallback)', async () => {
  for (const host of ['https://content-copy-json-traderullc.web-7f6.workers.dev', 'https://traderullc.web-7f6.workers.dev', 'https://x.test']) {
    const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
    assert.equal((await worker.fetch(new Request(host + '/checkout', person), env)).headers.get('Location'), FULL);
    const r = await worker.fetch(new Request(host + '/checkout/next', { method: 'POST', ...person }), env);
    assert.equal((await r.json()).url, FULL);
    assert.equal(db.count(), 0);
  }
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db };
  await worker.fetch(new Request('https://www.traderuinsider.com/checkout', person), env);
  assert.equal(db.count(), 1);
});
