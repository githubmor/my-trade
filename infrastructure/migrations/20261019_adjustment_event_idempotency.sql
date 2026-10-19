-- Preserve the existing event identities while making NULL values compare as equal.
-- This prevents repeated TSETMC events with missing price/share values from
-- bypassing the unique constraints on PostgreSQL 15+.
BEGIN;

ALTER TABLE market.tsetmc_price_adjustments
  DROP CONSTRAINT IF EXISTS tsetmc_price_adjustments_instrument_id_event_date_adjusted__key;

ALTER TABLE market.tsetmc_price_adjustments
  ADD CONSTRAINT tsetmc_price_adjustments_instrument_id_event_date_adjusted__key
  UNIQUE NULLS NOT DISTINCT (instrument_id, event_date, adjusted_close, unadjusted_close);

ALTER TABLE market.instrument_share_changes
  DROP CONSTRAINT IF EXISTS instrument_share_changes_instrument_id_event_date_number_of_key;

ALTER TABLE market.instrument_share_changes
  ADD CONSTRAINT instrument_share_changes_instrument_id_event_date_number_of_key
  UNIQUE NULLS NOT DISTINCT (instrument_id, event_date, number_of_shares_old, number_of_shares_new);

COMMIT;
