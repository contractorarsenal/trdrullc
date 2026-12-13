// Runs the real Worker code against a stand-in Whop, a stand-in Discord and a real SQLite database.
import test from 'node:test';
import assert from 'node:assert';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleWebhook, runScheduled, verify } from '../src/index.js';
import { readConfig } from '../src/config.js';

const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) || null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return { prepare: (sql) => stmt(sql), raw: db };
}

const FULL = '900', STAFF = '901', BASE = '100', L = ['201', '202', '203'];
const DISCORD = '555000111222333';

function world() {
  const w = {
    memberships: [], payments: [], members: { [DISCORD]: { roles: ['777'] } }, writes: [], calls: 0, down: false,
    buy(user = 'user_a', { plan = 'plan_starter', discord = DISCORD } = {}) {
      w.memberships.push({ id: 'mem_' + w.memberships.length, user_id: user, variant_id: plan, status: 'active', external_accounts: discord ? [{ platform: 'discord', external_id: discord }] : [] });
      w.pay(user, {}, plan);
    },
    pay(user = 'user_a', extra = {}, plan = 'plan_starter') {
      w.payments.push({ id: 'pay_' + w.payments.length, user: { id: user }, user_id: user, variant_id: plan, status: 'paid', substatus: 'succeeded', ...extra });
    },
    roles: (id = DISCORD) => [...w.members[id].roles].sort(),
    env: {
      DB: d1(), DRY_RUN: 'false', WHOP_API_KEY: 'k', WHOP_WEBHOOK_SECRET: 'ws_test_secret', DISCORD_BOT_TOKEN: 't', WHOP_API_VERSION: 'v',
      WHOP_ACCOUNT_ID: 'biz_1', STARTER_PLAN_IDS: 'plan_starter', DISCORD_GUILD_ID: 'g', STARTER_ROLE_ID: BASE, LESSON_ROLE_IDS: L.join(','), PROTECTED_ROLE_IDS: `${FULL},${STAFF}`,
    },
  };
  w.fetch = async (url, init) => {
    w.calls++;
    const u = new URL(url), json = (b, status = 200) => new Response(JSON.stringify(b), { status });
    if (w.down) return json({}, 503);
    if (u.host === 'api.whop.com') {
      const path = u.pathname.replace('/api/v1', ''), user = u.searchParams.get('user_id');
      if (path === '/memberships') return json({ data: w.memberships.filter((m) => !user || m.user_id === user), page_info: {} });
      if (path === '/payments') return json({ data: w.payments.filter((p) => p.user_id === user), page_info: {} });
      if (path.startsWith('/payments/')) return json(w.payments.find((p) => p.id === path.split('/')[2]));
      if (path.startsWith('/memberships/')) return json(w.memberships.find((m) => m.id === path.split('/')[2]));
    }
    const [, , , , , , id, , role] = u.pathname.split('/');
    const member = w.members[id];
    if (!member) return json({}, 404);
    if (init.method === 'GET') return json(member);
    w.writes.push([init.method, id, role]);
    member.roles = init.method === 'PUT' ? [...new Set([...member.roles, role])] : member.roles.filter((r) => r !== role);
    return new Response(null, { status: 204 });
  };
  let n = 0;
  // delivers a signed webhook and waits for the background work
  w.hook = async (type, data, { id = 'msg_' + ++n, secret = 'ws_test_secret', ts = Math.floor(Date.now() / 1000), account = 'biz_1' } = {}) => {
    const body = JSON.stringify({ id, type, account_id: account, data });
    const sig = createHmac('sha256', secret).update(`${id}.${ts}.${body}`).digest('base64');
    const jobs = [];
    const r = await handleWebhook(new Request('https://x.test/whop/webhook', { method: 'POST', body, headers: { 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': 'v1,' + sig } }), w.env, { waitUntil: (p) => jobs.push(p) }, w.fetch);
    await Promise.all(jobs);
    return { status: r.status, text: await r.text() };
  };
  w.paid = (user = 'user_a') => w.hook('payment.succeeded', { user: { id: user } });
  w.row = (user = 'user_a') => w.env.DB.raw.prepare('SELECT * FROM members WHERE whop_user_id = ?').get(user);
  return w;
}
const quiet = (t) => { t.mock.method(console, 'log', () => {}); t.mock.method(console, 'error', () => {}); };

test('first purchase: calls and questions role plus lesson 1; other roles untouched', async (t) => {
  quiet(t); const w = world(); w.buy(); await w.paid();
  assert.deepEqual(w.roles(), [BASE, L[0], '777'].sort());
});
test('each paid renewal unlocks exactly one more lesson; duplicates and repeats change nothing', async (t) => {
  quiet(t); const w = world(); w.buy();
  await w.paid(); w.pay(); await w.hook('payment.succeeded', { user: { id: 'user_a' } }, { id: 'msg_renewal' });
  assert.deepEqual(w.roles(), [BASE, L[0], L[1], '777'].sort());
  const writes = w.writes.length;
  assert.equal((await w.hook('payment.succeeded', { user: { id: 'user_a' } }, { id: 'msg_renewal' })).text, 'duplicate');
  await w.paid(); await w.paid();
  assert.equal(w.writes.length, writes);
});
test('a renewal whose webhook never arrived is picked up by the scheduled run', async (t) => {
  quiet(t); const w = world(); w.buy(); w.pay();
  await runScheduled(w.env, w.fetch);
  assert.deepEqual(w.roles(), [BASE, L[0], L[1], '777'].sort());
});
test('a failed payment unlocks nothing; past due keeps what was paid for', async (t) => {
  quiet(t); const w = world(); w.buy(); await w.paid();
  w.pay('user_a', { status: 'open', substatus: 'failed' }); w.memberships[0].status = 'past_due';
  await w.hook('payment.failed', { user: { id: 'user_a' } });
  assert.deepEqual(w.roles(), [BASE, L[0], '777'].sort());
  assert.equal(w.row().state, 'past_due');
});
test('cancel at period end keeps access; once it ends Starter roles go and nothing else', async (t) => {
  quiet(t); const w = world(); w.buy(); await w.paid();
  w.memberships[0].cancel_at_period_end = true;
  await w.hook('membership.cancel_at_period_end_changed', { user_id: 'user_a' });
  assert.equal(w.roles().length, 3);
  w.memberships[0].status = 'canceled';
  await w.hook('membership.deactivated', { user_id: 'user_a' });
  assert.deepEqual(w.roles(), ['777']);
});
test('coming back continues from every lesson already paid for', async (t) => {
  quiet(t); const w = world(); w.buy(); w.pay(); await w.paid();
  w.memberships[0].status = 'canceled'; await w.hook('membership.deactivated', { user_id: 'user_a' });
  w.buy(); await w.paid();
  assert.deepEqual(w.roles(), [BASE, ...L, '777'].sort());
});
test('refunding the latest payment takes back that lesson; refunding the only one removes Starter', async (t) => {
  quiet(t); const w = world(); w.buy(); w.pay(); await w.paid();
  w.payments[1].substatus = 'refunded'; await w.hook('refund.created', { payment: { id: 'pay_1' } });
  assert.deepEqual(w.roles(), [BASE, L[0], '777'].sort());
  w.payments[0].substatus = 'refunded'; await w.hook('refund.updated', { payment_id: 'pay_0' });
  assert.deepEqual(w.roles(), ['777']);
});
test('a dispute pauses Starter; winning restores it, losing does not count that payment', async (t) => {
  quiet(t); const w = world(); w.buy(); w.pay(); await w.paid();
  w.payments[1].substatus = 'dispute_needs_response'; await w.hook('dispute.created', { buyer: { user_id: 'user_a' } });
  assert.deepEqual(w.roles(), ['777']);
  w.payments[1].substatus = 'dispute_won'; await w.hook('dispute.updated', { buyer: { user_id: 'user_a' } });
  assert.equal(w.roles().length, 4);
  w.payments[1].substatus = 'dispute_lost'; await w.hook('dispute.updated', { buyer: { user_id: 'user_a' } });
  assert.deepEqual(w.roles(), [BASE, L[0], '777'].sort());
});
test('after the last lesson, more renewals add nothing', async (t) => {
  quiet(t); const w = world(); w.buy(); for (let i = 0; i < 6; i++) w.pay(); await w.paid();
  assert.deepEqual(w.roles(), [BASE, ...L, '777'].sort());
  assert.equal(w.row().state, 'complete');
});
test('a Full Access member never loses a role, whatever happens to their Starter membership', async (t) => {
  quiet(t); const w = world(); w.members[DISCORD].roles = [FULL, STAFF, '777'];
  w.buy(); await w.paid();
  for (const status of ['past_due', 'canceled', 'expired', 'unresolved', 'completed']) {
    w.memberships[0].status = status; await w.hook('membership.updated', { user_id: 'user_a' });
    for (const role of [FULL, STAFF, '777']) assert.ok(w.members[DISCORD].roles.includes(role), status);
  }
  assert.deepEqual(w.roles(), [FULL, STAFF, '777'].sort());
  assert.ok(w.writes.every(([, , role]) => [BASE, ...L].includes(role)));
});
test('a Full Access purchase is ignored entirely', async (t) => {
  quiet(t); const w = world(); w.buy('user_full', { plan: 'plan_full' }); await w.paid('user_full');
  assert.equal(w.writes.length, 0);
  assert.equal(w.row('user_full'), undefined);
});
test('a buyer without Discord, or not in the server yet, is retried until it works', async (t) => {
  quiet(t); const w = world(); w.buy('user_a', { discord: null }); await w.paid();
  assert.equal(w.row().state, 'waiting_discord');
  w.memberships[0].external_accounts = [{ platform: 'discord', external_id: '42424242' }];
  await runScheduled(w.env, w.fetch);
  assert.equal(w.row().state, 'waiting_join');
  w.members['42424242'] = { roles: [] };
  await runScheduled(w.env, w.fetch);
  assert.deepEqual(w.roles('42424242'), [BASE, L[0]].sort());
});
test('switching Discord account moves the Starter roles', async (t) => {
  quiet(t); const w = world(); w.buy(); await w.paid();
  w.members['42424242'] = { roles: [] };
  w.memberships[0].external_accounts[0].external_id = '42424242';
  await w.hook('membership.updated', { user_id: 'user_a' });
  assert.deepEqual(w.roles(), ['777']);
  assert.deepEqual(w.roles('42424242'), [BASE, L[0]].sort());
});
test('an outage or an empty answer never removes anyone', async (t) => {
  quiet(t); const w = world(); w.buy(); await w.paid();
  w.down = true; await w.hook('membership.updated', { user_id: 'user_a' });
  assert.equal(w.row().dirty, 1); // left for the scheduled run
  w.down = false; w.memberships = []; await w.hook('membership.updated', { user_id: 'user_a' });
  assert.equal(w.roles().length, 3);
});
test('dry run changes nothing in Discord', async (t) => {
  quiet(t); const w = world(); w.env.DRY_RUN = 'true'; w.buy(); await w.paid();
  assert.equal(w.writes.length, 0);
});
test('webhooks are refused unless signed correctly, recent and for this account', async (t) => {
  quiet(t); const w = world(); w.buy();
  assert.equal((await w.hook('payment.succeeded', { user: { id: 'user_a' } }, { secret: 'wrong' })).status, 401);
  assert.equal((await w.hook('payment.succeeded', { user: { id: 'user_a' } }, { ts: Math.floor(Date.now() / 1000) - 3600 })).status, 401);
  assert.equal((await w.hook('payment.succeeded', { user: { id: 'user_a' } }, { account: 'biz_other' })).text, 'ignored');
  assert.equal(w.calls, 0);
  assert.equal(await verify(new Request('https://x.test', { headers: {} }), '{}', 'ws_test_secret'), false);
});
test('it refuses to run if a protected role could be touched or a setting is missing', () => {
  const env = world().env;
  assert.throws(() => readConfig({ ...env, LESSON_ROLE_IDS: `201,${FULL}` }), /protected role/);
  assert.throws(() => readConfig({ ...env, PROTECTED_ROLE_IDS: '' }), /protected/);
  assert.throws(() => readConfig({ ...env, STARTER_PLAN_IDS: '' }), /plans/);
  assert.equal(readConfig({ ...env, DRY_RUN: undefined }).dryRun, true);
});
