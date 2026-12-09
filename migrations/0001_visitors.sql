CREATE TABLE IF NOT EXISTS visitors (
  id INTEGER PRIMARY KEY,
  ip_hash TEXT NOT NULL UNIQUE,
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
