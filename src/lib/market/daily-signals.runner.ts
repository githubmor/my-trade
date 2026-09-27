import { db } from '@/lib/db';
import { calculateDailySignals } from './daily-signals.service';
import { isDailySignalsStopRequested, resetDailySignalsStop } from './daily-signals.control';

interface InstrumentRow {
  instrument_id: number;
  is_completed: boolean;
}

export interface DailySignalsRunResult {
  total: number;
  processed: number;
  skipped: number;
  failed: number;
  totalSignals: number;
  errors: Array<{
    instrumentId: number;
    error: string;
  }>;
}

export async function runDailySignals(): Promise<DailySignalsRunResult> {
  resetDailySignalsStop();
  const result = await db.query<InstrumentRow>(
    `
      SELECT
        di.instrument_id,
        EXISTS (
          SELECT 1
          FROM market.signal_processing_status sps
          WHERE sps.instrument_id = di.instrument_id
            AND sps.status = 'COMPLETED'
        ) AS is_completed
      FROM (
        SELECT DISTINCT instrument_id
        FROM market.daily_indicators
      ) di
      ORDER BY di.instrument_id
    `
  );

  const total = result.rows.length;

  let processed = 0;
  let skipped = 0;
  let failed = 0;
  let totalSignals = 0;

  const errors: DailySignalsRunResult['errors'] = [];

  console.log(`[Signal Runner] Starting batch for ${total} instruments...`);

  for (const row of result.rows) {
    const instrumentId = Number(row.instrument_id);

    if (isDailySignalsStopRequested()) {
      console.log(`[Signal Runner] Stop requested. Stopping before instrument ${instrumentId}.`);

      break;
    }

    if (row.is_completed) {
      skipped++;

      console.log(
        `[Signal Runner] [${processed + skipped + failed}/${total}] Skipping completed instrument ${instrumentId}`
      );

      continue;
    }

    const startedAt = Date.now();

    console.log(
      `[Signal Runner] [${processed + skipped + failed + 1}/${total}] Starting instrument ${instrumentId}...`
    );

    try {
      const signalCount = await calculateDailySignals(instrumentId);

      await db.query(
        `
          INSERT INTO market.signal_processing_status (
            instrument_id,
            status,
            completed_at
          )
          VALUES ($1, 'COMPLETED', NOW())
          ON CONFLICT (instrument_id)
          DO UPDATE SET
            status = EXCLUDED.status,
            completed_at = EXCLUDED.completed_at
        `,
        [instrumentId]
      );

      processed++;
      totalSignals += signalCount;

      const elapsedMs = Date.now() - startedAt;

      console.log(
        `[Signal Runner] [${processed + skipped + failed}/${total}] Completed instrument ${instrumentId} | signals=${signalCount} | elapsed=${elapsedMs}ms`
      );
    } catch (error) {
      failed++;

      const message = error instanceof Error ? error.message : String(error);

      errors.push({
        instrumentId,
        error: message
      });

      const elapsedMs = Date.now() - startedAt;

      console.error(
        `[Signal Runner] [${processed + skipped + failed}/${total}] FAILED instrument ${instrumentId} | elapsed=${elapsedMs}ms | error=${message}`
      );
    }
  }

  console.log(
    `[Signal Runner] Batch completed | total=${total} | processed=${processed} | skipped=${skipped} | failed=${failed} | signals=${totalSignals}`
  );

  return {
    total,
    processed,
    skipped,
    failed,
    totalSignals,
    errors
  };
}
