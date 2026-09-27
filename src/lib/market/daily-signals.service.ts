import { db } from '@/lib/db';
import { deleteDailySignalsForInstrument, insertDailySignals } from './daily-signals.repository';
import { calculateRsiSignals } from './signals/rsi';
import { calculateMacdSignals } from './signals/macd';
import { calculateMovingAverageSignals } from './signals/moving-average';
import { calculateBollingerSignals } from './signals/bollinger';
import { calculateTrendSignals } from './signals/trend';
import { calculateMomentumSignals } from './signals/momentum';
import { calculateVolumeSignals } from './signals/volume';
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
}

export async function calculateDailySignals(instrumentId: number): Promise<number> {
  const result = await db.query<DailyIndicatorSignalRow>(
    `
 SELECT
  di.trading_date,
  dp.close_price,
  dp.low_price,
  dp.high_price,
  di.rsi_14,
  di.macd_12_26,
  di.macd_signal_9,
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
di.obv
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

  if (result.rows.length === 0) {
    return 0;
  }

  const signals = result.rows.flatMap((row, index) => {
    const previousRow = index > 0 ? result.rows[index - 1] : null;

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
      )
    ];
  });

  const client = await db.connect();

  try {
    await client.query('BEGIN');

    await deleteDailySignalsForInstrument(client, instrumentId);

    await insertDailySignals(client, signals);

    await client.query('COMMIT');

    return signals.length;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
