import { db } from '@/lib/db';
import { calculateDailySignals } from './daily-signals.service';

interface InstrumentRow {
  instrument_id: number;
}

export interface DailySignalsRunResult {
  total: number;
  processed: number;
  failed: number;
  errors: Array<{
    instrumentId: number;
    error: string;
  }>;
}

export async function runDailySignals(): Promise<DailySignalsRunResult> {
  const result = await db.query<InstrumentRow>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_indicators
      ORDER BY instrument_id
    `
  );

  let processed = 0;
  let failed = 0;

  const errors: DailySignalsRunResult['errors'] = [];

  for (const row of result.rows) {
    try {
      await calculateDailySignals(row.instrument_id);
      processed++;
    } catch (error) {
      failed++;

      errors.push({
        instrumentId: row.instrument_id,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  return {
    total: result.rows.length,
    processed,
    failed,
    errors
  };
}
