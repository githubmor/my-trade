import { db } from '@/lib/db';
import { deleteDailySignalsForInstrument, insertDailySignals } from './daily-signals.repository';
import { calculateBollingerSignals } from './signals/bollinger';
import { calculateCandlestickSignals } from './signals/candlestick';
import { calculateDivergenceSignals } from './signals/divergence';
import { calculateIchimokuSignals } from './signals/ichimoku';
import { calculateMacdSignals } from './signals/macd';
import { calculateMomentumSignals } from './signals/momentum';
import { calculateMovingAverageSignals } from './signals/moving-average';
import { calculateParabolicSarSignals } from './signals/parabolic-sar';
import { calculatePriceActionSignals } from './signals/price-action';
import { calculateRsiSignals } from './signals/rsi';
import { calculateSupportResistanceSignals } from './signals/support-resistance';
import { calculateTrendSignals } from './signals/trend';
import { calculateVolatilitySignals } from './signals/volatility';
import { calculateVolumeSignals } from './signals/volume';
import type { DailySignal } from './signals/types';

interface CalculateDailySignalsOptions {
  shouldStop?: () => Promise<boolean>;
}

interface CalculateDailySignalsResult {
  processed: number;
  stopped: boolean;
}

interface DailyIndicatorSignalRow {
  trading_date: Date;
  close_price: number | null;
  low_price: number | null;
  high_price: number | null;

  rsi_14: number | null;

  macd_12_26: number | null;
  macd_signal_9: number | null;

  sma_5: number | null;
  sma_20: number | null;

  bollinger_lower_20: number | null;
  bollinger_upper_20: number | null;

  adx_14: number | null;
  plus_di_14: number | null;
  minus_di_14: number | null;

  aroon_up_14: number | null;
  aroon_down_14: number | null;
  stochastic_k_14: number | null;
  stochastic_d_3: number | null;

  cci_20: number | null;

  williams_r_14: number | null;

  mfi_14: number | null;

  roc_14: number | null;
  volume_ratio_5: number | null;
  volume_ratio_20: number | null;
  trade_value_change_percent: number | null;
  obv: number | null;

  ichimoku_tenkan_9: number | null;
  ichimoku_kijun_26: number | null;
  ichimoku_senkou_a: number | null;
  ichimoku_senkou_b: number | null;

  parabolic_sar: number | null;
  parabolic_sar_trend: number | null;

  gap_percent: number | null;

  previous_high_20: number | null;
  previous_low_20: number | null;
  previous_high_50: number | null;
  previous_low_50: number | null;

  atr_14: number | null;

  volatility_20: number | null;
  intraday_range_percent: number | null;

  previous_atr: number | null;
  previous_atr_20_average: number | null;

  previous_volatility_20: number | null;
  previous_volatility_20_average: number | null;

  previous_intraday_range_20_average: number | null;

  open_price: number | null;

  macd_histogram: number | null;

  previous_rsi_min_20: number | null;
  previous_rsi_max_20: number | null;

  previous_macd_histogram_min_20: number | null;
  previous_macd_histogram_max_20: number | null;

  previous_obv_min_20: number | null;
  previous_obv_max_20: number | null;
}

export async function calculateDailySignals(
  instrumentId: number,
  options: CalculateDailySignalsOptions = {}
): Promise<CalculateDailySignalsResult> {
  const shouldStop = options.shouldStop;

  if (shouldStop && (await shouldStop())) {
    return { processed: 0, stopped: true };
  }
  const result = await db.query<DailyIndicatorSignalRow>(
    `
 SELECT
  di.trading_date,
  dp.open_price,
  dp.close_price,
  dp.low_price,
  dp.high_price,
  di.rsi_14,
  di.macd_12_26,
  di.macd_signal_9,
  di.macd_histogram,
  df.sma_5,
  df.sma_20,
  di.bollinger_lower_20,
  di.bollinger_upper_20,
  di.adx_14,
  di.plus_di_14,
  di.minus_di_14,
  di.aroon_up_14,
  di.aroon_down_14,
  di.stochastic_k_14,
  di.stochastic_d_3,
  di.cci_20,
  di.williams_r_14,
  di.mfi_14,
  di.roc_14,
  df.volume_ratio_5,
  df.volume_ratio_20,
  df.trade_value_change_percent,
  di.obv,
  di.ichimoku_tenkan_9,
  di.ichimoku_kijun_26,
  di.ichimoku_senkou_a,
  di.ichimoku_senkou_b,
  di.parabolic_sar,
  di.parabolic_sar_trend,
  df.gap_percent,

  MAX(dp.high_price) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_high_20,

  MIN(dp.low_price) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_low_20,

  MAX(dp.high_price) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 50 PRECEDING AND 1 PRECEDING
  ) AS previous_high_50,

  MIN(dp.low_price) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 50 PRECEDING AND 1 PRECEDING
  ) AS previous_low_50,
   di.atr_14,
df.volatility_20,
df.intraday_range_percent,

LAG(di.atr_14) OVER (
  PARTITION BY di.instrument_id
  ORDER BY di.trading_date
) AS previous_atr,

AVG(di.atr_14) OVER (
  PARTITION BY di.instrument_id
  ORDER BY di.trading_date
  ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
) AS previous_atr_20_average,

LAG(df.volatility_20) OVER (
  PARTITION BY di.instrument_id
  ORDER BY di.trading_date
) AS previous_volatility_20,

AVG(df.volatility_20) OVER (
  PARTITION BY di.instrument_id
  ORDER BY di.trading_date
  ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
) AS previous_volatility_20_average,

AVG(df.intraday_range_percent) OVER (
  PARTITION BY di.instrument_id
  ORDER BY di.trading_date
  ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
) AS previous_intraday_range_20_average,
   
  MIN(di.rsi_14) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_rsi_min_20,

  MAX(di.rsi_14) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_rsi_max_20,

  MIN(di.macd_histogram) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_macd_histogram_min_20,

  MAX(di.macd_histogram) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_macd_histogram_max_20,

  MIN(di.obv) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_obv_min_20,

  MAX(di.obv) OVER (
    PARTITION BY di.instrument_id
    ORDER BY di.trading_date
    ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING
  ) AS previous_obv_max_20

FROM market.daily_indicators di
INNER JOIN market.daily_prices dp
  ON dp.instrument_id = di.instrument_id
 AND dp.trading_date = di.trading_date
INNER JOIN market.daily_features df
  ON df.instrument_id = di.instrument_id
 AND df.trading_date = di.trading_date
WHERE di.instrument_id = $1
ORDER BY di.trading_date ASC
  `,
    [instrumentId]
  );

  if (shouldStop && (await shouldStop())) {
    return { processed: 0, stopped: true };
  }

  if (result.rows.length === 0) {
    return { processed: 0, stopped: false };
  }

  const signals = result.rows.flatMap((row, index) => {
    const previousRow = index > 0 ? result.rows[index - 1] : null;
    const previousPreviousRow = index > 1 ? result.rows[index - 2] : null;

    const previousVolatilityValue =
      previousRow?.volatility_20 === null || previousRow?.volatility_20 === undefined
        ? null
        : Number(previousRow.volatility_20);

    const previousVolatilityAverage =
      previousRow?.previous_volatility_20_average === null ||
      previousRow?.previous_volatility_20_average === undefined
        ? null
        : Number(previousRow.previous_volatility_20_average);

    const previousVolatilityHigh =
      previousVolatilityValue !== null &&
      previousVolatilityAverage !== null &&
      Number.isFinite(previousVolatilityValue) &&
      Number.isFinite(previousVolatilityAverage) &&
      previousVolatilityValue > previousVolatilityAverage * 1.2;

    const previousVolatilityLow =
      previousVolatilityValue !== null &&
      previousVolatilityAverage !== null &&
      Number.isFinite(previousVolatilityValue) &&
      Number.isFinite(previousVolatilityAverage) &&
      previousVolatilityValue < previousVolatilityAverage * 0.8;

    return [
      ...calculateRsiSignals(instrumentId, row.trading_date, row.rsi_14),

      ...calculateMacdSignals(
        instrumentId,
        {
          tradingDate: row.trading_date,
          macd: row.macd_12_26,
          signal: row.macd_signal_9
        },
        previousRow
          ? {
              tradingDate: previousRow.trading_date,
              macd: previousRow.macd_12_26,
              signal: previousRow.macd_signal_9
            }
          : null
      ),

      ...calculateMovingAverageSignals(
        instrumentId,
        {
          tradingDate: row.trading_date,
          close: row.close_price,
          sma5: row.sma_5,
          sma20: row.sma_20
        },
        previousRow
          ? {
              tradingDate: previousRow.trading_date,
              close: previousRow.close_price,
              sma5: previousRow.sma_5,
              sma20: previousRow.sma_20
            }
          : null
      ),
      ...calculateBollingerSignals(
        instrumentId,
        {
          tradingDate: row.trading_date,
          low: row.low_price,
          high: row.high_price,
          close: row.close_price,
          lower: row.bollinger_lower_20,
          upper: row.bollinger_upper_20
        },
        previousRow
          ? {
              tradingDate: previousRow.trading_date,
              low: previousRow.low_price,
              high: previousRow.high_price,
              close: previousRow.close_price,
              lower: previousRow.bollinger_lower_20,
              upper: previousRow.bollinger_upper_20
            }
          : null
      ),
      ...calculateTrendSignals(instrumentId, {
        tradingDate: row.trading_date,
        adx: row.adx_14,
        plusDi: row.plus_di_14,
        minusDi: row.minus_di_14,
        aroonUp: row.aroon_up_14,
        aroonDown: row.aroon_down_14
      }),
      ...calculateMomentumSignals(
        instrumentId,
        row.trading_date,
        row.stochastic_k_14,
        row.stochastic_d_3,
        previousRow?.stochastic_k_14 ?? null,
        previousRow?.stochastic_d_3 ?? null,
        row.cci_20,
        row.williams_r_14,
        row.mfi_14,
        row.roc_14,
        previousRow?.roc_14 ?? null
      ),
      ...calculateVolumeSignals(
        instrumentId,
        row.trading_date,
        row.volume_ratio_5,
        row.volume_ratio_20,
        row.trade_value_change_percent,
        row.obv,
        previousRow?.obv ?? null,
        index > 1 ? result.rows[index - 2].obv : null
      ),
      ...calculateIchimokuSignals(
        instrumentId,
        row.trading_date,
        row.close_price,
        row.ichimoku_tenkan_9,
        row.ichimoku_kijun_26,
        row.ichimoku_senkou_a,
        row.ichimoku_senkou_b,
        previousRow?.ichimoku_tenkan_9 ?? null,
        previousRow?.ichimoku_kijun_26 ?? null
      ),

      ...calculateParabolicSarSignals(
        instrumentId,
        row.trading_date,
        row.parabolic_sar,
        row.parabolic_sar_trend,
        previousRow?.parabolic_sar_trend ?? null
      ),

      ...calculatePriceActionSignals(
        instrumentId,
        row.trading_date,
        row.high_price,
        row.low_price,
        row.previous_high_20,
        row.previous_low_20,
        row.previous_high_50,
        row.previous_low_50,
        row.gap_percent
      ),
      ...calculateVolatilitySignals(
        instrumentId,
        row.trading_date,
        row.atr_14,
        row.previous_atr,
        row.previous_atr_20_average,
        row.volatility_20,
        row.previous_volatility_20,
        row.previous_volatility_20_average,
        row.intraday_range_percent,
        row.previous_intraday_range_20_average,
        previousVolatilityHigh,
        previousVolatilityLow
      ),
      ...calculateSupportResistanceSignals(
        instrumentId,
        row.trading_date,
        row.close_price,
        row.low_price,
        row.high_price,
        previousRow?.close_price ?? null,
        row.previous_low_20,
        row.previous_high_20,
        previousRow?.previous_low_20 ?? null,
        previousRow?.previous_high_20 ?? null
      ),
      ...calculateCandlestickSignals(
        instrumentId,
        row.trading_date,
        {
          open: row.open_price,
          high: row.high_price,
          low: row.low_price,
          close: row.close_price
        },
        previousRow
          ? {
              open: previousRow.open_price,
              high: previousRow.high_price,
              low: previousRow.low_price,
              close: previousRow.close_price
            }
          : null,
        previousPreviousRow
          ? {
              open: previousPreviousRow.open_price,
              high: previousPreviousRow.high_price,
              low: previousPreviousRow.low_price,
              close: previousPreviousRow.close_price
            }
          : null
      ),
      ...calculateDivergenceSignals(
        instrumentId,
        row.trading_date,
        row.low_price,
        row.high_price,
        row.rsi_14,
        row.previous_rsi_min_20,
        row.previous_rsi_max_20,
        row.macd_histogram,
        row.previous_macd_histogram_min_20,
        row.previous_macd_histogram_max_20,
        row.obv,
        row.previous_obv_min_20,
        row.previous_obv_max_20,
        row.previous_low_20,
        row.previous_high_20
      )
    ];
  });

  if (shouldStop && (await shouldStop())) {
    return { processed: 0, stopped: true };
  }

  const client = await db.connect();

  try {
    await client.query('BEGIN');

    if (shouldStop && (await shouldStop())) {
      await client.query('ROLLBACK');
      return { processed: 0, stopped: true };
    }

    await deleteDailySignalsForInstrument(client, instrumentId);

    if (shouldStop && (await shouldStop())) {
      await client.query('ROLLBACK');
      return { processed: 0, stopped: true };
    }

    const completed = await insertDailySignals(client, signals, shouldStop);

    if (!completed) {
      await client.query('ROLLBACK');
      return { processed: 0, stopped: true };
    }

    await client.query('COMMIT');

    return {
      processed: signals.length,
      stopped: false
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
