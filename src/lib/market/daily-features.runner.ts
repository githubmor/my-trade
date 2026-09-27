import { db } from '@/lib/db';
import { calculateDailyFeatures } from './daily-features.service';

export async function calculateAllDailyFeatures() {
  const result = await db.query<{ instrument_id: number }>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_prices
      ORDER BY instrument_id;
    `
  );

  let processed = 0;
  let failed = 0;

  const errors: Array<{
    instrumentId: number;
    error: string;
  }> = [];

  for (const row of result.rows) {
    try {
      await calculateDailyFeatures(row.instrument_id);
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
