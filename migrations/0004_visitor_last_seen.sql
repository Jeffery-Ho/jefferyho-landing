ALTER TABLE visitors ADD COLUMN last_seen_at TEXT;
UPDATE visitors SET last_seen_at = first_seen_at WHERE last_seen_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_visitors_last_seen ON visitors(last_seen_at DESC);
