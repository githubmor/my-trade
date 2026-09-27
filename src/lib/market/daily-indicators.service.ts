import { db } from '@/lib/db';

export async function calculateDailyIndicators(instrumentId: number) {
  const result = await db.query(
    `
      INSERT INTO market.daily_indicators (
        instrument_id,
        trading_date,
        rsi_14,
        macd_12_26,
        macd_signal_9,
        macd_histogram,
        bollinger_middle_20,
        bollinger_upper_20,
        bollinger_lower_20
      )
      WITH RECURSIVE price_changes AS (
        SELECT
          instrument_id,
          trading_date,
          close_price,
          LAG(close_price) OVER (
            ORDER BY trading_date
          ) AS previous_close
        FROM market.daily_prices
        WHERE instrument_id = $1
      ),

      changes AS (
        SELECT
          instrument_id,
          trading_date,
          close_price,
          close_price - previous_close AS price_change,
          GREATEST(close_price - previous_close, 0) AS gain,
          GREATEST(previous_close - close_price, 0) AS loss
        FROM price_changes
        WHERE previous_close IS NOT NULL
      ),

      numbered AS (
        SELECT
          *,
          ROW_NUMBER() OVER (
            ORDER BY trading_date
          ) AS rn
        FROM changes
      ),

      rsi_recursive AS (
        -- First RSI seed:
        -- average gain/loss over the first 14 changes
        SELECT
          n.instrument_id,
          n.trading_date,
          n.rn,
          (
            SELECT AVG(gain)
            FROM numbered seed
            WHERE seed.rn BETWEEN 1 AND 14
          ) AS average_gain,
          (
            SELECT AVG(loss)
            FROM numbered seed
            WHERE seed.rn BETWEEN 1 AND 14
          ) AS average_loss
        FROM numbered n
        WHERE n.rn = 14

        UNION ALL

        -- Wilder smoothing
        SELECT
          n.instrument_id,
          n.trading_date,
          n.rn,
          (
            (r.average_gain * 13) + n.gain
          ) / 14 AS average_gain,
          (
            (r.average_loss * 13) + n.loss
          ) / 14 AS average_loss
        FROM rsi_recursive r
        JOIN numbered n
          ON n.rn = r.rn + 1
      ),

      rsi_values AS (
        SELECT
          instrument_id,
          trading_date,
          CASE
            WHEN average_loss = 0 AND average_gain > 0 THEN 100
            WHEN average_loss = 0 THEN 50
            ELSE
              100 - (
                100 / (
                  1 + (average_gain / average_loss)
                )
              )
          END AS rsi_14
        FROM rsi_recursive
      ),

      bollinger AS (
        SELECT
          instrument_id,
          trading_date,

          AVG(close_price) OVER (
            ORDER BY trading_date
            ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
          ) AS bollinger_middle_20,

          STDDEV_SAMP(close_price) OVER (
            ORDER BY trading_date
            ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
          ) AS bollinger_stddev_20

        FROM market.daily_prices
        WHERE instrument_id = $1
      )

      SELECT
        b.instrument_id,
        b.trading_date,

        r.rsi_14,

        NULL AS macd_12_26,
        NULL AS macd_signal_9,
        NULL AS macd_histogram,

        b.bollinger_middle_20,

        b.bollinger_middle_20 + (
          2 * b.bollinger_stddev_20
        ) AS bollinger_upper_20,

        b.bollinger_middle_20 - (
          2 * b.bollinger_stddev_20
        ) AS bollinger_lower_20

      FROM bollinger b

      LEFT JOIN rsi_values r
        ON r.instrument_id = b.instrument_id
        AND r.trading_date = b.trading_date

      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        rsi_14 = EXCLUDED.rsi_14,
        macd_12_26 = EXCLUDED.macd_12_26,
        macd_signal_9 = EXCLUDED.macd_signal_9,
        macd_histogram = EXCLUDED.macd_histogram,
        bollinger_middle_20 = EXCLUDED.bollinger_middle_20,
        bollinger_upper_20 = EXCLUDED.bollinger_upper_20,
        bollinger_lower_20 = EXCLUDED.bollinger_lower_20,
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
