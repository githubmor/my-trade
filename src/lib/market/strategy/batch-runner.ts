import { db } from '@/lib/db';
import { evaluateStrategyHistory } from './historical-evaluator';
import { isStrategyInstrumentCompleted, markStrategyInstrumentCompleted } from './strategy-processing-status';
import { isStrategyBatchStopRequested, resetStrategyBatchStop } from './batch-control';

interface InstrumentRow {
  id: number;
}

export interface StrategyBatchResult {
  strategyId: number;
  total: number;
  processed: number;
  skipped: number;
  failed: number;
  entryCount: number;
  exitCount: number;
  stopped: boolean;
}

export async function runStrategyBatch(strategyId: number): Promise<StrategyBatchResult> {
  await resetStrategyBatchStop(strategyId);
  const strategyResult = await db.query(
    `
      SELECT id
      FROM market.strategies
      WHERE id = $1
    `,
    [strategyId]
  );

  if (strategyResult.rowCount === 0) {
    throw new Error(`Strategy ${strategyId} not found`);
  }

  const instrumentsResult = await db.query<InstrumentRow>(
    `
    SELECT DISTINCT instrument_id AS id
    FROM market.daily_signals
    ORDER BY instrument_id
  `
  );

  const instruments = instrumentsResult.rows;

  let processed = 0;
  let skipped = 0;
  let failed = 0;
  let entryCount = 0;
  let exitCount = 0;
  let stopped = false;

  for (const instrument of instruments) {
    if (await isStrategyBatchStopRequested(strategyId)) {
      stopped = true;
      break;
    }

    const completed = await isStrategyInstrumentCompleted(strategyId, instrument.id);

    if (completed) {
      skipped++;
      continue;
    }

    try {
      const result = await evaluateStrategyHistory(strategyId, instrument.id);

      await markStrategyInstrumentCompleted(strategyId, instrument.id);

      processed++;
      entryCount += result.entryCount;
      exitCount += result.exitCount;
    } catch (error) {
      failed++;

      console.error(`Failed to evaluate strategy ${strategyId} for instrument ${instrument.id}:`, error);
    }
  }

  return {
    strategyId,
    total: instruments.length,
    processed,
    skipped,
    failed,
    entryCount,
    exitCount,
    stopped
  };
}
