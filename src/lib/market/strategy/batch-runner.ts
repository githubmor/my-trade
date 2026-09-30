import { db } from '@/lib/db';
import { isStrategyInstrumentCompleted, markStrategyInstrumentCompleted } from './strategy-processing-status';
import { evaluateStrategyHistory } from './historical-evaluator';
import { isStrategyBatchStopRequested } from './batch-control';

export interface StrategyBatchProgress {
  processed: number;
  skipped: number;
  failed: number;
  total: number;
}

interface StrategyBatchRunnerOptions {
  onProgress?: (progress: StrategyBatchProgress) => Promise<void>;
  shouldStop?: () => Promise<boolean>;
}

export async function runStrategyBatch(strategyId: number, options: StrategyBatchRunnerOptions = {}) {
  const result = await db.query<{ instrument_id: number }>(
    `
      SELECT DISTINCT instrument_id
      FROM market.daily_signals
      ORDER BY instrument_id;
    `
  );

  const total = result.rows.length;

  let processed = 0;
  let skipped = 0;
  let failed = 0;
  let stopped = false;

  const errors: Array<{
    instrumentId: number;
    error: string;
  }> = [];

  for (const row of result.rows) {
    const instrumentId = Number(row.instrument_id);

    // Job System stop
    if (options.shouldStop && (await options.shouldStop())) {
      stopped = true;
      break;
    }

    // Legacy strategy-level stop
    if (await isStrategyBatchStopRequested(strategyId)) {
      stopped = true;
      break;
    }

    // Already completed
    if (await isStrategyInstrumentCompleted(strategyId, instrumentId)) {
      skipped++;

      if (options.onProgress) {
        await options.onProgress({
          processed,
          skipped,
          failed,
          total
        });
      }

      continue;
    }

    try {
      await evaluateStrategyHistory(strategyId, instrumentId);

      await markStrategyInstrumentCompleted(strategyId, instrumentId);

      processed++;
    } catch (error) {
      failed++;

      errors.push({
        instrumentId,
        error: error instanceof Error ? error.message : String(error)
      });

      console.error(`Failed to evaluate strategy ${strategyId} for instrument ${instrumentId}:`, error);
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
    stopped,
    errors
  };
}
