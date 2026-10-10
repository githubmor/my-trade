import { db } from '@/lib/db';
import { calculateDailySignals } from './daily-signals.service';

interface DailySignalsRunnerOptions {
  onProgress?: (progress: {
    processed: number;
    skipped: number;
    failed: number;
    total: number;
  }) => Promise<void>;

  shouldStop?: () => Promise<boolean>;
}

export async function runDailySignals(options: DailySignalsRunnerOptions = {}) {
  const result = await db.query<{
    instrument_id: number;
  }>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_indicators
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
      const result = await calculateDailySignals(instrumentId, {
        shouldStop: options.shouldStop
      });

      if (result.stopped) {
        break;
      }

      processed++;
    } catch (error) {
      failed++;

      errors.push({
        instrumentId,
        error: error instanceof Error ? error.message : String(error)
      });

      console.error(`Failed to calculate signals for instrument ${instrumentId}:`, error);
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
