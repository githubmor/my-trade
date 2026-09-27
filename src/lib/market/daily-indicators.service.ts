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
      SELECT
        instrument_id,
        trading_date,

        NULL AS rsi_14,
        NULL AS macd_12_26,
        NULL AS macd_signal_9,
        NULL AS macd_histogram,

        bollinger_middle_20,

        bollinger_middle_20 + (2 * bollinger_stddev_20)
          AS bollinger_upper_20,

        bollinger_middle_20 - (2 * bollinger_stddev_20)
          AS bollinger_lower_20

      FROM (
        SELECT
          instrument_id,
          trading_date,

          AVG(close_price) OVER (
            PARTITION BY instrument_id
            ORDER BY trading_date
            ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
          ) AS bollinger_middle_20,

          STDDEV_SAMP(close_price) OVER (
            PARTITION BY instrument_id
            ORDER BY trading_date
            ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
          ) AS bollinger_stddev_20

        FROM market.daily_prices
        WHERE instrument_id = $1
      ) calculated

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
