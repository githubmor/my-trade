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
        log_return,

        intraday_range,
        intraday_range_percent,
        close_position,
        gap,
        gap_percent,

        sma_5,
        sma_20,
        sma_50,

        volatility_5,
        volatility_20,
        volatility_50,

        volume_change,
        volume_change_percent,
        volume_ratio_5,
        volume_ratio_20,
        volume_ratio_50,

        trade_value_change,
        trade_value_change_percent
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
        END AS log_return,

        CASE
          WHEN high_price IS NOT NULL
            AND low_price IS NOT NULL
          THEN
            high_price - low_price
          ELSE NULL
        END AS intraday_range,

        CASE
          WHEN high_price IS NOT NULL
            AND low_price IS NOT NULL
            AND previous_close IS NOT NULL
            AND previous_close <> 0
          THEN
            ((high_price - low_price) / previous_close) * 100
          ELSE NULL
        END AS intraday_range_percent,

        CASE
          WHEN high_price IS NOT NULL
            AND low_price IS NOT NULL
            AND close_price IS NOT NULL
            AND high_price <> low_price
          THEN
            (close_price - low_price) / (high_price - low_price)
          ELSE NULL
        END AS close_position,

        CASE
          WHEN open_price IS NOT NULL
            AND previous_close IS NOT NULL
          THEN
            open_price - previous_close
          ELSE NULL
        END AS gap,

        CASE
          WHEN open_price IS NOT NULL
            AND previous_close IS NOT NULL
            AND previous_close <> 0
          THEN
            ((open_price - previous_close) / previous_close) * 100
          ELSE NULL
        END AS gap_percent,

        AVG(close_price) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 4 PRECEDING AND CURRENT ROW
        ) AS sma_5,

        AVG(close_price) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
        ) AS sma_20,

        AVG(close_price) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 49 PRECEDING AND CURRENT ROW
        ) AS sma_50,

        STDDEV_SAMP(
          CASE
            WHEN previous_close IS NOT NULL
              AND previous_close <> 0
              AND close_price IS NOT NULL
              AND close_price > 0
            THEN
              (close_price / previous_close) - 1
            ELSE NULL
          END
        ) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 4 PRECEDING AND CURRENT ROW
        ) AS volatility_5,

        STDDEV_SAMP(
          CASE
            WHEN previous_close IS NOT NULL
              AND previous_close <> 0
              AND close_price IS NOT NULL
              AND close_price > 0
            THEN
              (close_price / previous_close) - 1
            ELSE NULL
          END
        ) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
        ) AS volatility_20,

        STDDEV_SAMP(
          CASE
            WHEN previous_close IS NOT NULL
              AND previous_close <> 0
              AND close_price IS NOT NULL
              AND close_price > 0
            THEN
              (close_price / previous_close) - 1
            ELSE NULL
          END
        ) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
          ROWS BETWEEN 49 PRECEDING AND CURRENT ROW
        ) AS volatility_50,

        volume - LAG(volume) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
        ) AS volume_change,

        CASE
          WHEN LAG(volume) OVER (
            PARTITION BY instrument_id
            ORDER BY trading_date
          ) IS NOT NULL
            AND LAG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
            ) <> 0
          THEN
            (
              (
                volume::NUMERIC
                - LAG(volume) OVER (
                    PARTITION BY instrument_id
                    ORDER BY trading_date
                  )::NUMERIC
              )
              /
              LAG(volume) OVER (
                PARTITION BY instrument_id
                ORDER BY trading_date
              )::NUMERIC
            ) * 100
          ELSE NULL
        END AS volume_change_percent,

        CASE
          WHEN volume IS NOT NULL
            AND AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 4 PRECEDING AND CURRENT ROW
            ) <> 0
          THEN
            volume
            /
            AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 4 PRECEDING AND CURRENT ROW
            )
          ELSE NULL
        END AS volume_ratio_5,

        CASE
          WHEN volume IS NOT NULL
            AND AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
            ) <> 0
          THEN
            volume
            /
            AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 19 PRECEDING AND CURRENT ROW
            )
          ELSE NULL
        END AS volume_ratio_20,

        CASE
          WHEN volume IS NOT NULL
            AND AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 49 PRECEDING AND CURRENT ROW
            ) <> 0
          THEN
            volume
            /
            AVG(volume) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
              ROWS BETWEEN 49 PRECEDING AND CURRENT ROW
            )
          ELSE NULL
        END AS volume_ratio_50,

        trade_value - LAG(trade_value) OVER (
          PARTITION BY instrument_id
          ORDER BY trading_date
        ) AS trade_value_change,

        CASE
          WHEN LAG(trade_value) OVER (
            PARTITION BY instrument_id
            ORDER BY trading_date
          ) IS NOT NULL
            AND LAG(trade_value) OVER (
              PARTITION BY instrument_id
              ORDER BY trading_date
            ) <> 0
          THEN
           (
              (
                trade_value::NUMERIC
                - LAG(trade_value) OVER (
                    PARTITION BY instrument_id
                    ORDER BY trading_date
                  )::NUMERIC
              )
              /
              LAG(trade_value) OVER (
                PARTITION BY instrument_id
                ORDER BY trading_date
              )::NUMERIC
            ) * 100
          ELSE NULL
        END AS trade_value_change_percent

      FROM market.daily_prices
      WHERE instrument_id = $1

      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        price_change = EXCLUDED.price_change,
        price_change_percent = EXCLUDED.price_change_percent,
        daily_return = EXCLUDED.daily_return,
        log_return = EXCLUDED.log_return,

        intraday_range = EXCLUDED.intraday_range,
        intraday_range_percent = EXCLUDED.intraday_range_percent,
        close_position = EXCLUDED.close_position,
        gap = EXCLUDED.gap,
        gap_percent = EXCLUDED.gap_percent,

        sma_5 = EXCLUDED.sma_5,
        sma_20 = EXCLUDED.sma_20,
        sma_50 = EXCLUDED.sma_50,

        volatility_5 = EXCLUDED.volatility_5,
        volatility_20 = EXCLUDED.volatility_20,
        volatility_50 = EXCLUDED.volatility_50,

        volume_change = EXCLUDED.volume_change,
        volume_change_percent = EXCLUDED.volume_change_percent,
        volume_ratio_5 = EXCLUDED.volume_ratio_5,
        volume_ratio_20 = EXCLUDED.volume_ratio_20,
        volume_ratio_50 = EXCLUDED.volume_ratio_50,

        trade_value_change = EXCLUDED.trade_value_change,
        trade_value_change_percent = EXCLUDED.trade_value_change_percent,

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
