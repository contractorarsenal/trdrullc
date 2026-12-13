import test from 'node:test';
import assert from 'node:assert';
import worker from '../../src/index.js';

const REGULAR = 'https://whop.com/checkout/plan_ZGMrESSXs8qbw', AFFILIATE = 'https://example.test/aff', STARTER = 'https://whop.com/checkout/starter-placeholder';
const counter = () => { let v = 0; return { count: () => v, prepare: () => ({ first: async () => ({ value: ++v }) }) }; };
const hit = (env, path, init) => worker.fetch(new Request('https://x.test' + path, init), env);
const to = async (r) => (await r).headers.get('Location');

test('Full Access rotation is unchanged; Instagram and prefetch are not counted', async () => {
  const db = counter(), env = { FULL_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, CHECKOUT_URL_AFFILIATE: AFFILIATE };
  assert.deepEqual([await to(hit(env, '/checkout')), await to(hit(env, '/checkout')), await to(hit(env, '/checkout'))], [REGULAR, AFFILIATE, REGULAR]);
  assert.equal(await to(hit(env, '/checkout', { headers: { 'User-Agent': 'Instagram' } })), REGULAR);
  assert.equal((await hit(env, '/checkout', { method: 'HEAD' })).status, 204);
  assert.equal(db.count(), 3);
});
test('the two switches are independent', async () => {
  const base = { CHECKOUT_DB: counter(), CHECKOUT_URL_CALLS: STARTER };
  const fullOnly = { ...base, FULL_CHECKOUT_OPEN: 'true', STARTER_CHECKOUT_OPEN: 'false' };
  assert.equal(await to(hit(fullOnly, '/checkout')), REGULAR);
  assert.equal((await hit(fullOnly, '/checkout/calls')).status, 503);
  const starterOnly = { ...base, FULL_CHECKOUT_OPEN: 'false', STARTER_CHECKOUT_OPEN: 'true' };
  assert.equal(await to(hit(starterOnly, '/checkout/calls')), STARTER);
  assert.equal((await hit(starterOnly, '/checkout')).status, 503);
});
test('a closed switch redirects nobody and counts nothing', async () => {
  for (const flag of [undefined, 'false', 'TRUE', '1']) {
    const db = counter(), env = { FULL_CHECKOUT_OPEN: flag, STARTER_CHECKOUT_OPEN: flag, CHECKOUT_DB: db, CHECKOUT_URL_AFFILIATE: AFFILIATE, CHECKOUT_URL_CALLS: STARTER };
    for (const path of ['/checkout', '/checkout/calls']) {
      const r = await hit(env, path);
      assert.equal(r.status, 503);
      assert.equal(r.headers.get('Location'), null);
    }
    assert.equal(db.count(), 0);
  }
});
test('Starter goes only to its own Whop link, never counted', async () => {
  const db = counter(), open = { STARTER_CHECKOUT_OPEN: 'true', CHECKOUT_DB: db, CHECKOUT_URL_AFFILIATE: 'https://whop.com/a' };
  assert.equal(await to(hit({ ...open, CHECKOUT_URL_CALLS: STARTER }, '/checkout/calls', { headers: { 'User-Agent': 'Instagram' } })), STARTER);
  for (const bad of [undefined, '', 'https://evil.test/x', REGULAR, 'https://whop.com/a']) assert.equal((await hit({ ...open, CHECKOUT_URL_CALLS: bad }, '/checkout/calls')).status, 503);
  assert.equal(db.count(), 0);
});
