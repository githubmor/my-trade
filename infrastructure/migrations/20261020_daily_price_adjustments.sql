BEGIN;

CREATE TABLE IF NOT EXISTS market.daily_adjusted_prices (
  instrument_id BIGINT NOT NULL REFERENCES market.instruments(id) ON DELETE CASCADE,
  trading_date DATE NOT NULL,
  adjustment_factor NUMERIC NOT NULL,
  open_price NUMERIC,
  high_price NUMERIC,
  low_price NUMERIC,
  close_price NUMERIC,
  last_price NUMERIC,
  previous_close NUMERIC,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (instrument_id, trading_date),
  CHECK (adjustment_factor > 0)
);

CREATE INDEX IF NOT EXISTS idx_daily_adjusted_prices_date
  ON market.daily_adjusted_prices (trading_date);

CREATE TABLE IF NOT EXISTS market.price_adjustment_applications (
  instrument_id BIGINT PRIMARY KEY REFERENCES market.instruments(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'WARNING', 'ERROR', 'NO_DATA', 'NO_ADJUSTMENTS')),
  adjusted_row_count INTEGER NOT NULL DEFAULT 0 CHECK (adjusted_row_count >= 0),
  event_count INTEGER NOT NULL DEFAULT 0 CHECK (event_count >= 0),
  issue_count INTEGER NOT NULL DEFAULT 0 CHECK (issue_count >= 0),
  issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE market.processing_jobs
  DROP CONSTRAINT IF EXISTS processing_jobs_type_check;

ALTER TABLE market.processing_jobs
  ADD CONSTRAINT processing_jobs_type_check CHECK (
    job_type IN (
      'FEATURES', 'INDICATORS', 'SIGNALS', 'STRATEGY',
      'TSETMC_ADJUSTMENTS', 'CODAL_NOTICES', 'PRICE_ADJUSTMENTS_APPLY'
    )
  );

COMMIT;
