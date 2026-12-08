-- Delivery state for pushing paid bookings to wowatour-ops. One row per booking.
-- synced_version is the snapshot version Ops last accepted, so the sweep only
-- resends bookings that changed since. Dry-run results are kept separately and
-- never count as synced.

CREATE TABLE IF NOT EXISTS ops_sync_state (
  booking_reference TEXT PRIMARY KEY NOT NULL,
  synced_version TEXT,
  synced_at TEXT,
  last_outcome TEXT,
  dry_run_version TEXT,
  dry_run_outcome TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  last_attempt_at TEXT,
  next_attempt_at TEXT
);
