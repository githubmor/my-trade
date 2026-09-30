import { db } from '@/lib/db';
import { calculateDailyFeatures } from './daily-features.service';

interface DailyFeaturesRunnerOptions {
  onProgress?: (progress: {
    processed: number;
    skipped: number;
    failed: number;
    total: number;
  }) => Promise<void>;

  shouldStop?: () => Promise<boolean>;
}

export async function calculateAllDailyFeatures(options: DailyFeaturesRunnerOptions = {}) {
  const result = await db.query<{ instrument_id: number }>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_prices
      ORDER BY instrument_id;
    `
  );

  const total = result.rows.length;

  let processed = 0;
  const skipped = 0;
  let failed = 0;

  const errors: Array<{
    instrumentId: number;
    error: string;
  }> = [];

  for (const row of result.rows) {
    const instrumentId = Number(row.instrument_id);

    if (options.shouldStop && (await options.shouldStop())) {
      break;
    }

    try {
      await calculateDailyFeatures(instrumentId);
      processed++;
    } catch (error) {
      failed++;

      errors.push({
        instrumentId,
        error: error instanceof Error ? error.message : String(error)
      });

      console.error(`Failed to calculate features for instrument ${instrumentId}:`, error);
    }

    if (options.onProgress) {
      await options.onProgress({
        processed,
        skipped,
        failed,
        total
      });
    }
  }

  return {
    total,
    processed,
    skipped,
    failed,
    errors
  };
}
