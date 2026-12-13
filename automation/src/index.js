// Whop tells us that something changed; we then read the truth from Whop and fix the Discord roles.
import { readConfig } from './config.js';
import { whopClient, discordClient } from './clients.js';
import { syncUser, d1 } from './sync.js';

const EVENTS = ['payment.succeeded', 'payment.failed', 'membership.activated', 'membership.deactivated', 'membership.updated',
  'membership.cancel_at_period_end_changed', 'refund.created', 'refund.updated', 'dispute.created', 'dispute.updated'];

export async function verify(request, body, secret, now = Date.now()) {
  const id = request.headers.get('webhook-id'), ts = request.headers.get('webhook-timestamp'), given = request.headers.get('webhook-signature') || '';
  if (!secret || !id || !ts || Math.abs(now / 1000 - Number(ts)) > 300 || !Number.isFinite(Number(ts))) return false;
  // Whop signs with the whole secret string as the key, not base64 decoded
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  for (const part of given.split(' ')) {
    const [version, sig] = part.split(',');
    if (version !== 'v1' || !sig) continue;
    let bytes;
    try { bytes = Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)); } catch { continue; }
    if (await crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(`${id}.${ts}.${body}`))) return true;
  }
  return false;
}

// refunds and disputes only name a payment, so it is looked up when the user is not in the event
export async function userOf(data, whop) {
  const direct = data.user?.id || data.user_id || data.buyer?.user_id || data.payment?.user?.id;
  if (direct) return direct;
  const paymentId = data.payment?.id || data.payment_id;
  if (!paymentId) return null;
  const payment = await whop.payment(paymentId);
  return payment.user?.id || payment.user_id || null;
}

function services(env, fetcher) {
  const config = readConfig(env), meter = { used: 0 };
  return { config, meter, whop: whopClient(env, meter, fetcher), discord: discordClient(env, config.guild, meter, fetcher), db: d1(env.DB) };
}

export async function handleWebhook(request, env, ctx, fetcher = fetch) {
  const body = await request.text();
  if (!(await verify(request, body, env.WHOP_WEBHOOK_SECRET))) return new Response('bad signature', { status: 401 });
  const event = JSON.parse(body);
  if (!EVENTS.includes(event.type)) return new Response('ignored');
  const s = services(env, fetcher); // throws while unconfigured, so Whop keeps retrying
  if ((event.account_id || event.company_id || s.config.account) !== s.config.account) return new Response('ignored');
  const eventId = request.headers.get('webhook-id');
  const userId = await userOf(event.data || {}, s.whop);
  if (userId) await s.db.mark(userId); // saved before replying, so the cron job finishes it if the sync below fails
  if (await s.db.seen(eventId, Date.now())) return new Response('duplicate');
  if (userId) ctx.waitUntil(syncUser(userId, s).catch((err) => console.error('sync failed', userId, err.message)));
  return new Response('ok');
}

export async function runScheduled(env, fetcher = fetch) {
  const s = services(env, fetcher);
  // safety net for any webhook that never arrived
  const newest = await s.whop.newestMemberships(s.config.account, s.config.plans);
  const ids = [...new Set(newest.filter((m) => s.config.plans.includes(m.variant_id) && m.user_id && ['active', 'trialing', 'past_due'].includes(m.status)).map((m) => m.user_id))];
  await s.db.discover(ids);
  for (const { whop_user_id } of await s.db.due(Date.now() - 6 * 3600e3, 8)) {
    if (s.meter.used + 6 + s.config.managed.length > 45) break; // stay under the 50 request limit
    try { await syncUser(whop_user_id, s); } catch (err) {
      console.error('sync failed', whop_user_id, err.message);
    }
  }
  await s.db.forget(Date.now() - 14 * 864e5);
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/whop/webhook') return new Response('not found', { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    try {
      return await handleWebhook(request, env, ctx);
    } catch (err) {
      console.error('webhook failed', err.message);
      return new Response('try again', { status: 500 });
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduled(env).catch((err) => console.error('scheduled run failed', err.message)));
  },
};
