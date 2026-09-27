import { db } from '@/lib/db';
import { deleteDailySignalsForInstrument, insertDailySignals } from './daily-signals.repository';
import { calculateRsiSignals } from './signals/rsi';

interface DailyIndicatorSignalRow {
  trading_date: Date;
  rsi_14: number | null;
}

export async function calculateDailySignals(instrumentId: number): Promise<number> {
  const result = await db.query<DailyIndicatorSignalRow>(
    `
      SELECT
        trading_date,
        rsi_14
      FROM market.daily_indicators
      WHERE instrument_id = $1
      ORDER BY trading_date ASC
    `,
    [instrumentId]
  );

  if (result.rows.length === 0) {
    return 0;
  }

  const signals = result.rows.flatMap((row) =>
    calculateRsiSignals(instrumentId, row.trading_date, row.rsi_14)
  );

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
