// The only two outside services. Each counts its requests, because one Worker run may make 50.
export function whopClient(env, meter, fetcher) {
  async function get(path, params) {
    const url = new URL('https://api.whop.com/api/v1' + path);
    for (const [k, v] of Object.entries(params || {})) for (const x of [].concat(v)) if (x !== undefined) url.searchParams.append(k, x);
    meter.used++;
    const r = await fetcher(url, { headers: { Authorization: 'Bearer ' + env.WHOP_API_KEY, 'Api-Version-Date': env.WHOP_API_VERSION } });
    if (!r.ok) throw new Error(`whop ${path} ${r.status}`);
    return r.json();
  }
  // every page of a list, up to 500 records
  async function all(path, params) {
    const out = [];
    let after;
    for (let page = 0; page < 5; page++) {
      const body = await get(path, { ...params, first: 100, after });
      out.push(...(body.data || []));
      if (!body.page_info?.has_next_page) return out;
      after = body.page_info.end_cursor;
    }
    throw new Error(`whop ${path} has more records than expected`);
  }
  return {
    memberships: (account, userId, plans) => all('/memberships', { account_id: account, user_id: userId, variant_ids: plans }),
    newestMemberships: async (account, plans) => (await get('/memberships', { account_id: account, variant_ids: plans, first: 100 })).data || [],
    membership: (id) => get('/memberships/' + id),
    payments: (account, userId, plans) => all('/payments', { account_id: account, user_id: userId, variant_ids: plans }),
    payment: (id) => get('/payments/' + id),
  };
}

export function discordClient(env, guild, meter, fetcher) {
  async function call(method, path) {
    meter.used++;
    const r = await fetcher('https://discord.com/api/v10' + path, {
      method,
      headers: {
        Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN,
        'User-Agent': 'DiscordBot (https://traderuinsider.com, 1.0)',
        'X-Audit-Log-Reason': 'Starter Access membership sync',
      },
    });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`discord ${method} ${r.status}`); // 429 included: the next run tries again
    return r.status === 204 ? {} : r.json();
  }
  return {
    // null when the person has not joined the server
    member: (id) => call('GET', `/guilds/${guild}/members/${id}`),
    addRole: (id, role) => call('PUT', `/guilds/${guild}/members/${id}/roles/${role}`),
    removeRole: (id, role) => call('DELETE', `/guilds/${guild}/members/${id}/roles/${role}`),
  };
}
