import { db } from '@/lib/db';
import { deleteDailySignalsForInstrument, insertDailySignals } from './daily-signals.repository';
import { calculateRsiSignals } from './signals/rsi';
import { calculateMacdSignals } from './signals/macd';
import { calculateMovingAverageSignals } from './signals/moving-average';
import { calculateBollingerSignals } from './signals/bollinger';

interface DailyIndicatorSignalRow {
  trading_date: Date;
  rsi_14: number | null;
  macd_12_26: number | null;
  macd_signal_9: number | null;
  close_price: number | null;
  sma_5: number | null;
  sma_20: number | null;
  low_price: number | null;
  high_price: number | null;
  bollinger_lower_20: number | null;
  bollinger_upper_20: number | null;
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
  di.bollinger_upper_20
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
