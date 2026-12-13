const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

// Reads the settings and refuses anything that could touch a Full Access member's roles.
export function readConfig(env) {
  const c = {
    dryRun: env.DRY_RUN !== 'false',
    account: env.WHOP_ACCOUNT_ID,
    plans: list(env.STARTER_PLAN_IDS),
    guild: env.DISCORD_GUILD_ID,
    base: String(env.STARTER_ROLE_ID || '').trim(),
    lessons: list(env.LESSON_ROLE_IDS),
    protected: list(env.PROTECTED_ROLE_IDS),
  };
  const missing = [];
  for (const k of ['account', 'guild', 'base']) if (!c[k]) missing.push(k);
  for (const k of ['plans', 'lessons', 'protected']) if (!c[k].length) missing.push(k);
  if (missing.length) throw new Error('not configured: ' + missing.join(', '));
  c.managed = [c.base, ...c.lessons];
  if (new Set(c.managed).size !== c.managed.length) throw new Error('the same role is listed twice');
  const clash = c.managed.filter((r) => c.protected.includes(r));
  if (clash.length) throw new Error('a protected role is listed as a Starter role: ' + clash.join(', '));
  return c;
}
