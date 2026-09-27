import { db } from '@/lib/db';
import { calculateDailyIndicators } from './daily-indicators.service';

export async function calculateAllDailyIndicators() {
  const instrumentsResult = await db.query<{
    instrument_id: number;
  }>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_prices
      ORDER BY instrument_id;
    `
  );

  const total = instrumentsResult.rows.length;

  let processed = 0;
  let failed = 0;

  const errors: Array<{
    instrumentId: number;
    error: string;
  }> = [];

  for (const row of instrumentsResult.rows) {
    const instrumentId = Number(row.instrument_id);

    try {
      await calculateDailyIndicators(instrumentId);
      processed++;
    } catch (error) {
      failed++;

      errors.push({
        instrumentId,
        error: error instanceof Error ? error.message : String(error)
      });

      console.error(`Failed to calculate indicators for instrument ${instrumentId}:`, error);
    }
  }

  return {
    total,
    processed,
    failed,
    errors
  };
}
