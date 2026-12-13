import { decide, discordIdOf, changes } from './rules.js';

const union = (rows) => [...new Set(rows.flatMap((r) => r.roles.split(',').filter(Boolean)))];

// Makes Discord match Whop for one buyer. Safe to run any number of times, in any order.
export async function syncUser(userId, { config, whop, discord, db, now = Date.now, log = console.log }) {
  const memberships = await whop.memberships(config.account, userId, config.plans);
  const relevant = memberships.filter((m) => config.plans.includes(m.variant_id));
  const row = await db.get(userId);
  if (!relevant.length) {
    // never take roles away because a list came back empty; someone who never bought Starter is forgotten
    if (row?.roles) { log('no memberships returned, roles left as they are', userId); return 'unclear'; }
    await db.drop(userId);
    return 'not_starter';
  }
  const payments = await whop.payments(config.account, userId, config.plans);
  const result = decide({ memberships: relevant, payments }, config);

  let discordId = discordIdOf(relevant);
  if (!discordId) for (const m of relevant.slice(0, 2)) if ((discordId = discordIdOf([await whop.membership(m.id)]))) break;
  discordId = discordId || row?.discord_id || null;

  const save = (state, dirty) => db.put({ whop_user_id: userId, discord_id: discordId, roles: result.roles.join(','), lessons: result.lessons, state, dirty, synced_at: now() });

  // if the buyer switched Discord accounts, take the Starter roles off the old one
  if (row?.discord_id && discordId !== row.discord_id) await apply(row.discord_id, []);
  // with nothing to grant there is nothing to wait for
  const waiting = async (state) => { await save(state, result.roles.length ? 1 : 0); return state; };
  if (!discordId) return waiting('waiting_discord');
  if (!(await apply(discordId, result.roles))) return waiting('waiting_join');
  await save(result.state, config.dryRun ? 1 : 0);
  return result.state;

  async function apply(id, roles) {
    const member = await discord.member(id);
    if (!member) return false;
    // another Whop account linked to the same Discord user keeps its own roles
    const want = [...new Set([...roles, ...union(await db.others(id, userId))])];
    const { add, remove } = changes(member.roles, want, config.managed);
    if (config.dryRun) { if (add.length || remove.length) log('DRY RUN', userId, id, JSON.stringify({ add, remove })); return true; }
    for (const role of remove) await discord.removeRole(id, role);
    for (const role of add) await discord.addRole(id, role);
    if (add.length || remove.length) log('roles changed', userId, JSON.stringify({ add, remove }));
    return true;
  }
}

export function d1(DB) {
  return {
    get: (id) => DB.prepare('SELECT * FROM members WHERE whop_user_id = ?').bind(id).first(),
    drop: (id) => DB.prepare('DELETE FROM members WHERE whop_user_id = ?').bind(id).run(),
    // newest buyers the webhooks may have missed, in one statement
    discover: (ids) => ids.length && DB.prepare(`INSERT OR IGNORE INTO members (whop_user_id) VALUES ${ids.map(() => '(?)').join(',')}`).bind(...ids).run(),
    others: async (discordId, userId) => (await DB.prepare('SELECT roles FROM members WHERE discord_id = ? AND whop_user_id != ?').bind(discordId, userId).all()).results,
    put: (r) => DB.prepare('INSERT INTO members (whop_user_id, discord_id, roles, lessons, state, dirty, synced_at) VALUES (?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(whop_user_id) DO UPDATE SET discord_id=?2, roles=?3, lessons=?4, state=?5, dirty=?6, synced_at=?7')
      .bind(r.whop_user_id, r.discord_id, r.roles, r.lessons, r.state, r.dirty, r.synced_at).run(),
    // remember that this user needs a look, without losing what is already known
    mark: (id) => DB.prepare('INSERT INTO members (whop_user_id, dirty) VALUES (?, 1) ON CONFLICT(whop_user_id) DO UPDATE SET dirty = 1').bind(id).run(),
    // waiting and changed members first, then whoever was checked longest ago (every six hours at least)
    due: async (before, limit) => (await DB.prepare('SELECT whop_user_id FROM members WHERE dirty = 1 OR synced_at < ? ORDER BY synced_at LIMIT ?').bind(before, limit).all()).results,
    seen: async (eventId, at) => !(await DB.prepare('INSERT OR IGNORE INTO events (id, received_at) VALUES (?, ?)').bind(eventId, at).run()).meta.changes,
    forget: (before) => DB.prepare('DELETE FROM events WHERE received_at < ?').bind(before).run(),
  };
}
