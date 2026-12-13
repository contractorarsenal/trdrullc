import test from 'node:test';
import assert from 'node:assert';
import worker from '../../src/index.js';

const good = { name: ' Test Person ', email: 'test@example.com', instagram_username: 'https://instagram.com/Some.Name/', message: 'Please cancel', help_topic: 'Cancel Starter Access' };
const send = (env, fields, headers = {}) => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  return worker.fetch(new Request('https://x.test/api/support', { method: 'POST', body, headers }), env);
};
const env = () => {
  const sent = [];
  return { sent, SUPPORT_FROM: 'support@x.test', SUPPORT_TO: 'team@x.test', SUPPORT_EMAIL: { send: async (m) => sent.push(m) } };
};

test('a valid cancellation is emailed once, to the support address, replying to the member', async () => {
  const e = env();
  assert.equal((await send(e, good)).status, 200);
  assert.equal(e.sent.length, 1);
  assert.equal(e.sent[0].to, 'team@x.test');
  assert.equal(e.sent[0].replyTo, 'test@example.com');
  assert.equal(e.sent[0].subject, 'Trader U Support: Cancel Starter Access');
  assert.match(e.sent[0].text, /Instagram: @some\.name\n/);
});
test('bad input is refused on the server', async () => {
  const e = env();
  const r = await send(e, { name: '', email: 'nope', instagram_username: 'two words', message: ' ' });
  assert.equal(r.status, 422);
  assert.deepEqual((await r.json()).errors, ['name', 'email', 'instagram_username', 'message']);
  assert.equal(e.sent.length, 0);
});
test('recipient cannot be chosen by the sender and headers cannot be injected', async () => {
  const e = env();
  await send(e, { ...good, to: 'evil@x.test', name: 'A\r\nBcc: evil@x.test', help_topic: 'anything\r\nBcc: z' });
  assert.equal(e.sent[0].to, 'team@x.test');
  assert.equal(e.sent[0].subject, 'New Trader U Support Message');
  assert.doesNotMatch(e.sent[0].text.split('\n')[0], /\r/);
});
test('bots, other sites and other methods send nothing', async () => {
  const e = env();
  assert.equal((await send(e, { ...good, botcheck: 'on' })).status, 200);
  assert.equal((await send(e, good, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await worker.fetch(new Request('https://x.test/api/support'), e)).status, 405);
  assert.equal(e.sent.length, 0);
});
test('not configured answers 501 so the page uses Web3Forms; a mail failure is an error', async () => {
  assert.equal((await send({}, good)).status, 501);
  const e = env();
  e.SUPPORT_EMAIL.send = async () => { throw new Error('down'); };
  assert.equal((await send(e, good)).status, 502);
});
