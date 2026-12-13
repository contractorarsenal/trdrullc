-- One row per Starter buyer. Payments are never counted here: the number of paid lessons is
-- recalculated from Whop on every sync, so this table can be rebuilt at any time.
CREATE TABLE IF NOT EXISTS members (
  whop_user_id TEXT PRIMARY KEY,
  discord_id   TEXT,
  roles        TEXT NOT NULL DEFAULT '',   -- Starter roles this member should currently have
  lessons      INTEGER NOT NULL DEFAULT 0,
  state        TEXT NOT NULL DEFAULT 'new',
  dirty        INTEGER NOT NULL DEFAULT 1,
  synced_at    INTEGER NOT NULL DEFAULT 0
);
-- webhook ids already handled
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, received_at INTEGER NOT NULL);
