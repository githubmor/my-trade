import {
  completeProcessingJob,
  failProcessingJob,
  isProcessingJobStopRequested,
  stopProcessingJob,
  updateProcessingJobProgress,
  type ProcessingJob
} from './job.repository';

import { collectTsetmcAdjustments } from '@/lib/collectors/tsetmc-adjustments.collector';
import { recordTsetmcAdjustmentSync } from '@/lib/market/tsetmc-adjustments.repository';
import { applyTsetmcPriceAdjustments, listPriceAdjustmentApplicationInstruments } from '@/lib/market/price-adjustment-application';
import { collectCodalNotices } from '@/lib/collectors/codal-notices.collector';
import { db } from '@/lib/db';

import { calculateAllDailyFeatures } from '@/lib/market/daily-features.runner';
import { runDailySignals } from '@/lib/market/daily-signals.runner';
import { runStrategyBatch } from '@/lib/market/strategy/batch-runner';
import { calculateAllDailyIndicators } from '@/lib/market/daily-indicators.runner';

export async function runMarketJob(job: ProcessingJob): Promise<void> {
  try {
    switch (job.jobType) {
      case 'FEATURES':
        await runFeaturesJob(job);
        return;

      case 'INDICATORS':
        await runIndicatorsJob(job);
        return;

      case 'SIGNALS':
        await runSignalsJob(job);
        return;

      case 'STRATEGY':
        await runStrategyJob(job);
        return;

      case 'TSETMC_ADJUSTMENTS':
        await runTsetmcAdjustmentsJob(job);
        return;

      case 'PRICE_ADJUSTMENTS_APPLY':
        await runPriceAdjustmentsApplyJob(job);
        return;

      case 'CODAL_NOTICES':
        await runCodalNoticesJob(job);
        return;

      default:
        throw new Error(`Unsupported job type: ${job.jobType}`);
    }
  } catch (error) {
    await failProcessingJob(job.id, error);

    console.error(`[MARKET] Job ${job.id} failed:`, error);
  }
}

async function runFeaturesJob(job: ProcessingJob): Promise<void> {
  const result = await calculateAllDailyFeatures({
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),
    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const summary = {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  };

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function runIndicatorsJob(job: ProcessingJob): Promise<void> {
  const result = await calculateAllDailyIndicators({
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),
    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const summary = {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  };

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function runSignalsJob(job: ProcessingJob): Promise<void> {
  const result = await runDailySignals({
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),
    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const summary = {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  };

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function runStrategyJob(job: ProcessingJob): Promise<void> {
  if (job.targetId === null) {
    throw new Error('Strategy job requires targetId');
  }

  const result = await runStrategyBatch(job.targetId, {
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),
    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const summary = {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  };

  if (result.stopped || (await isProcessingJobStopRequested(job.id))) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function runTsetmcAdjustmentsJob(job: ProcessingJob): Promise<void> {
  const instruments = await getTsetmcInstruments(job.targetId);
  const summary = { processed: 0, skipped: 0, failed: 0, total: instruments.length };

  for (const instrument of instruments) {
    if (await isProcessingJobStopRequested(job.id)) {
      await stopProcessingJob(job.id, summary);
      return;
    }

    try {
      const result = await collectTsetmcAdjustments({ ...instrument, log: job.targetId !== null });
      let applicationHasIssues = false;

      const applied = await applyTsetmcPriceAdjustments(instrument.instrumentId);
      if (applied.status === 'WARNING' || applied.status === 'ERROR' || applied.status === 'NO_DATA') {
        applicationHasIssues = true;
        console.error('[PRICE-ADJUSTMENTS] Automatic application reported issues', applied);
      }

      if (result.errors.length > 0 || applicationHasIssues) {
        summary.failed++;
        console.error('[TSETMC-ADJUSTMENTS] Instrument collection or price application needs review', {
          instrumentId: instrument.instrumentId,
          collectionErrors: result.errors,
          applicationStatus: applied.status,
          applicationIssues: applied.issues
        });
      } else if (result.priceAdjustments.received + result.shareChanges.received === 0) {
        summary.skipped++;
      } else {
        summary.processed++;
      }
    } catch (error) {
      summary.failed++;
      await recordTsetmcAdjustmentSync({
        instrumentId: instrument.instrumentId,
        status: 'ERROR',
        error: error instanceof Error ? error.message : String(error)
      }).catch((statusError) => console.error('[TSETMC-ADJUSTMENTS] Failed to persist instrument status', statusError));
      console.error('[TSETMC-ADJUSTMENTS] Instrument collection failed', {
        instrumentId: instrument.instrumentId,
        error: error instanceof Error ? error.message : String(error)
      });
    }

    const completed = summary.processed + summary.skipped + summary.failed;

    if (job.targetId !== null || completed % 10 === 0 || completed === summary.total) {
      await updateProcessingJobProgress(job.id, summary);
      console.log(`[TSETMC-ADJUSTMENTS] Job ${job.id}: ${completed}/${summary.total} instruments`, {
        processed: summary.processed,
        skipped: summary.skipped,
        failed: summary.failed
      });
    }

    // A short pause between instruments keeps the full-market backfill serial and polite to TSETMC.
    if (job.targetId === null && summary.processed + summary.skipped + summary.failed < summary.total) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function runPriceAdjustmentsApplyJob(job: ProcessingJob): Promise<void> {
  const instruments = await listPriceAdjustmentApplicationInstruments(job.targetId);
  const summary = { processed: 0, skipped: 0, failed: 0, total: instruments.length };

  for (const instrumentId of instruments) {
    if (await isProcessingJobStopRequested(job.id)) {
      await stopProcessingJob(job.id, summary);
      return;
    }

    try {
      const result = await applyTsetmcPriceAdjustments(instrumentId);
      if (result.status === 'WARNING' || result.status === 'ERROR' || result.status === 'NO_DATA') summary.failed++;
      else summary.processed++;
    } catch (error) {
      summary.failed++;
      console.error('[PRICE-ADJUSTMENTS] Application failed', {
        instrumentId, error: error instanceof Error ? error.message : String(error)
      });
    }

    const completed = summary.processed + summary.skipped + summary.failed;
    if (job.targetId !== null || completed % 10 === 0 || completed === summary.total) {
      await updateProcessingJobProgress(job.id, summary);
    }
  }

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }
  await completeProcessingJob(job.id, summary);
}

async function runCodalNoticesJob(job: ProcessingJob): Promise<void> {
  if (job.targetId === null) {
    throw new Error('CODAL_NOTICES job requires targetId (instrument ID)');
  }

  const instrumentId = job.targetId;
  const sourceId = await getTsetmcSourceId(instrumentId);

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, {
      processed: 0,
      skipped: 0,
      failed: 0,
      total: 0
    });
    return;
  }

  const result = await collectCodalNotices({
    instrumentId,
    sourceId
  });

  const summary = {
    processed: Math.max(0, result.received - result.skipped - result.failed),
    skipped: result.skipped,
    failed: result.failed,
    total: result.received
  };

  if (await isProcessingJobStopRequested(job.id)) {
    await stopProcessingJob(job.id, summary);
    return;
  }

  await completeProcessingJob(job.id, summary);
}

async function getTsetmcSourceId(instrumentId: number): Promise<string> {
  const result = await db.query<{ source_id: string }>(
    `
      SELECT source_id
      FROM market.instruments
      WHERE id = $1
        AND source = 'tsetmc'
      LIMIT 1
    `,
    [instrumentId]
  );

  const sourceId = result.rows[0]?.source_id;

  if (!sourceId) {
    throw new Error(`TSETMC instrument not found: ${instrumentId}`);
  }

  return sourceId;
}

async function getTsetmcInstruments(
  targetId: number | null
): Promise<Array<{ instrumentId: number; sourceId: string }>> {
  const result = await db.query<{ id: string; source_id: string }>(
    `
      SELECT id, source_id
      FROM market.instruments
      WHERE source = 'tsetmc'
        AND ($1::bigint IS NOT NULL OR instrument_type IN ('stock', 'fund'))
        AND ($1::bigint IS NULL OR id = $1)
      ORDER BY id
    `,
    [targetId]
  );

  if (targetId !== null && result.rows.length === 0) {
    throw new Error(`TSETMC instrument not found: ${targetId}`);
  }

  return result.rows.map((row) => ({ instrumentId: Number(row.id), sourceId: row.source_id }));
}
