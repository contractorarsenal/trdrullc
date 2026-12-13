// What a Starter buyer should have, worked out from Whop's current records. No side effects.

// A payment counts toward a lesson while the money is still ours.
const COUNTS = ['succeeded', 'partially_refunded', 'dispute_won', 'dispute_warning', 'dispute_warning_needs_response',
  'dispute_warning_under_review', 'dispute_warning_closed', 'dispute_closed', 'resolution_won'];
// A live dispute pauses all Starter access until it is decided.
const DISPUTED = ['dispute_needs_response', 'dispute_under_review', 'open_dispute'];

const planOf = (x) => x.variant_id || x.variant?.id || x.plan?.id;

export function decide({ memberships, payments }, config) {
  const mine = (x) => config.plans.includes(planOf(x));
  const owned = memberships.filter(mine);
  const paid = new Set(payments.filter((p) => mine(p) && p.status === 'paid' && COUNTS.includes(p.substatus)).map((p) => p.id));
  const disputed = payments.some((p) => mine(p) && DISPUTED.includes(p.substatus));
  // past_due keeps what was already unlocked while Whop retries; a failed payment is never counted
  const current = owned.some((m) => ['active', 'trialing', 'past_due'].includes(m.status));

  const lessons = Math.min(paid.size, config.lessons.length);
  let state = 'active';
  if (!current) state = 'ended';
  else if (disputed) state = 'disputed';
  else if (!paid.size) state = 'unpaid';
  else if (owned.every((m) => m.status !== 'active' && m.status !== 'trialing')) state = 'past_due';
  else if (paid.size >= config.lessons.length) state = 'complete';

  const entitled = state === 'active' || state === 'past_due' || state === 'complete';
  return { state, lessons: entitled ? lessons : 0, paid: paid.size, roles: entitled ? [config.base, ...config.lessons.slice(0, lessons)] : [] };
}

export function discordIdOf(memberships) {
  for (const m of memberships) for (const a of m.external_accounts || []) if (a.platform === 'discord' && /^\d{5,25}$/.test(a.external_id)) return a.external_id;
  return null;
}

// Only Starter roles are ever added or removed. Everything else on the member is left alone.
export function changes(has, want, managed) {
  return {
    add: want.filter((r) => managed.includes(r) && !has.includes(r)),
    remove: managed.filter((r) => has.includes(r) && !want.includes(r)),
  };
}
