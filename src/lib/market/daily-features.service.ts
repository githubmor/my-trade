import { db } from '@/lib/db';

export async function calculateDailyFeatures(instrumentId: number) {
  const result = await db.query(
    `
      INSERT INTO market.daily_features (
        instrument_id,
        trading_date,
        price_change,
        price_change_percent,
        daily_return,
        log_return
      )
      SELECT
        instrument_id,
        trading_date,

        close_price - previous_close AS price_change,

        CASE
          WHEN previous_close IS NOT NULL
            AND previous_close <> 0
          THEN
            ((close_price - previous_close) / previous_close) * 100
          ELSE NULL
        END AS price_change_percent,

        CASE
          WHEN previous_close IS NOT NULL
            AND previous_close <> 0
            AND close_price IS NOT NULL
            AND close_price > 0
          THEN
            (close_price / previous_close) - 1
          ELSE NULL
        END AS daily_return,

        CASE
          WHEN previous_close IS NOT NULL
            AND previous_close <> 0
            AND close_price IS NOT NULL
            AND close_price > 0
          THEN
            LN(close_price / previous_close)
          ELSE NULL
        END AS log_return

      FROM market.daily_prices
      WHERE instrument_id = $1

      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        price_change = EXCLUDED.price_change,
        price_change_percent = EXCLUDED.price_change_percent,
        daily_return = EXCLUDED.daily_return,
        log_return = EXCLUDED.log_return,
        updated_at = now()

      RETURNING instrument_id;
    `,
    [instrumentId]
  );

  return {
    instrumentId,
    processed: result.rowCount ?? 0
  };
}
