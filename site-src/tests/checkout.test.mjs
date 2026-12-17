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
  for (const path of ['/checkout', '/checkout/', '/checkout?ttclid=abc&a=someoneelse']) {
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
