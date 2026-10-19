CREATE TABLE IF NOT EXISTS market.instrument_adjustment_sync_status (
  instrument_id bigint PRIMARY KEY REFERENCES market.instruments(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('SUCCESS', 'ERROR')),
  last_attempt_at timestamptz NOT NULL,
  last_success_at timestamptz,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'ERROR' AND last_error IS NOT NULL) OR status = 'SUCCESS')
);

CREATE INDEX IF NOT EXISTS instrument_adjustment_sync_status_attempt_idx
  ON market.instrument_adjustment_sync_status (last_attempt_at DESC);
