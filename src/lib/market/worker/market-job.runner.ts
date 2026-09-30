import {
  completeProcessingJob,
  failProcessingJob,
  isProcessingJobStopRequested,
  stopProcessingJob,
  updateProcessingJobProgress,
  type ProcessingJob
} from './job.repository';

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

  const stopped = await isProcessingJobStopRequested(job.id);

  if (stopped) {
    await stopProcessingJob(job.id, {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
      total: result.total
    });

    return;
  }

  await completeProcessingJob(job.id, {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  });
}

async function runIndicatorsJob(job: ProcessingJob): Promise<void> {
  const result = await calculateAllDailyIndicators({
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),

    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const stopped = await isProcessingJobStopRequested(job.id);

  if (stopped) {
    await stopProcessingJob(job.id, {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
      total: result.total
    });

    return;
  }

  await completeProcessingJob(job.id, {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  });
}

async function runSignalsJob(job: ProcessingJob): Promise<void> {
  const result = await runDailySignals({
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),

    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  const stopped = await isProcessingJobStopRequested(job.id);

  if (stopped) {
    await stopProcessingJob(job.id, {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
      total: result.total
    });

    return;
  }

  await completeProcessingJob(job.id, {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  });
}

async function runStrategyJob(job: ProcessingJob): Promise<void> {
  if (job.targetId === null) {
    throw new Error('Strategy job requires targetId');
  }

  const result = await runStrategyBatch(job.targetId, {
    onProgress: (progress) => updateProcessingJobProgress(job.id, progress),

    shouldStop: () => isProcessingJobStopRequested(job.id)
  });

  if (result.stopped) {
    await stopProcessingJob(job.id, {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
      total: result.total
    });

    return;
  }

  await completeProcessingJob(job.id, {
    processed: result.processed,
    skipped: result.skipped,
    failed: result.failed,
    total: result.total
  });
}
