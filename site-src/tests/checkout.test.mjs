import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import worker from '../../src/index.js';

const FULL = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw?a=dotcomjay', STARTER = 'https://whop.com/checkout/starter-placeholder';
const counter = () => { let v = 0; return { count: () => v, prepare: () => ({ first: async () => ({ value: ++v }) }) }; };
const hit = (env, path, init) => worker.fetch(new Request('https://x.test' + path, init), env);
const to = async (r) => (await r).headers.get('Location');

test('Full Access always goes to the affiliate checkout; no rotation, parameter kept', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, CHECKOUT_URL_AFFILIATE: 'https://example.test/old' };
  for (const path of ['/checkout', '/checkout/', '/checkout?a=someoneelse', '/checkout?foo=bar']) {
    for (const ua of ['Mozilla/5.0', 'Instagram', 'TikTok']) assert.equal(await to(hit(env, path, { headers: { 'User-Agent': ua } })), FULL);
  }
  assert.equal((await hit(env, '/checkout', { method: 'HEAD' })).status, 204);
  assert.equal((await hit(env, '/checkout', { headers: { 'Sec-Purpose': 'prefetch' } })).status, 204);
  assert.equal(db.count(), 0);
});
test('the two switches are independent', async () => {
  const base = { CHECKOUT_DB: counter(), CHECKOUT_URL_CALLS: STARTER };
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
test('selling pages point their checkout buttons straight at Whop while Full Access is open', async () => {
  for (const path of ['/', '/join/', '/call-booked/', '/es/', '/?lang=es']) {
    const html = await (await hit({ FULL_CHECKOUT_OPEN: 'true', ASSETS: assets() }, path)).text();
    assert.ok(html.includes(`href="${FULL}" data-checkout`), path);
    assert.ok(html.includes('href="/checkout/calls"') && html.includes('href="/#support"'), 'other links are untouched');
    assert.ok(!html.includes('href="/checkout" data-checkout'));
  }
});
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
