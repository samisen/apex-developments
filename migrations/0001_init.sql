-- Apex Developments: D1 schema. Apply in the Cloudflare dashboard
-- (Storage & databases → D1 → apex → Console) or with
--   npx wrangler d1 execute apex --remote --file migrations/0001_init.sql
-- Later changes go in a new file, and run on the live database before the
-- code that needs them is published.

-- The team's changes to the site: one row, id 'live'. 'build' holds the time of the last rebuild.
CREATE TABLE IF NOT EXISTS content (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

-- Every saved version, newest last, so a change can be undone.
CREATE TABLE IF NOT EXISTS content_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  saved_by TEXT
);

-- Site statistics (see src/app/core/analytics/analytics.types.ts). No cookies, IPs or names.
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  t INTEGER NOT NULL,
  type TEXT NOT NULL,
  vid TEXT NOT NULL,
  sid TEXT NOT NULL,
  path TEXT NOT NULL,
  data TEXT
);
CREATE INDEX IF NOT EXISTS events_t ON events (t);

-- Messages sent with the site's forms (see src/app/core/enquiries/enquiry.ts).
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '[]',
  plan TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'en',
  mailed INTEGER NOT NULL DEFAULT 0,
  -- when the team first opened it; empty while it is unread
  read_at INTEGER,
  tag TEXT
);
CREATE INDEX IF NOT EXISTS enquiries_at ON enquiries (at);
CREATE INDEX IF NOT EXISTS enquiries_tag ON enquiries (tag, at);

-- Wrong admin passwords, per hashed IP, to pause guessing. Rows older than 15 minutes are deleted.
CREATE TABLE IF NOT EXISTS login_failures (
  tag TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_failures_tag ON login_failures (tag, at);
