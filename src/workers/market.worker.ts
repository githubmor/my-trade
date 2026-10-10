import { db } from '@/lib/db';

import { claimNextProcessingJob } from '@/lib/market/worker/job.repository';
import { runMarketJob } from '@/lib/market/worker/market-job.runner';

const POLL_INTERVAL = 3000;

// ثابت و اختصاصی برای Market Worker
const MARKET_WORKER_LOCK_ID = 730021;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function recoverAbandonedJobs() {
  const result = await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = 'STOPPED',
        stop_requested = TRUE,
        completed_at = NOW(),
        updated_at = NOW()
      WHERE status IN ('RUNNING', 'STOP_REQUESTED')
      RETURNING id, job_type, status
    `
  );

  for (const job of result.rows) {
    console.warn(`[MARKET] Recovered abandoned job ${job.id} (${job.job_type})`);
  }

  console.log(`[MARKET] Recovered ${result.rowCount ?? 0} abandoned job(s)`);
}

export async function startMarketWorker() {
  // از اتصال اختصاصی استفاده می‌کنیم تا قفل تا پایان عمر Worker حفظ شود.
  const lockClient = await db.connect();

  let lockAcquired = false;

  try {
    const lockResult = await lockClient.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_lock($1) AS locked',
      [MARKET_WORKER_LOCK_ID]
    );

    lockAcquired = lockResult.rows[0]?.locked === true;

    if (!lockAcquired) {
      console.warn('[MARKET] Another Market Worker is already running. This worker will exit.');
      return;
    }

    console.log('[MARKET] Worker started');

    await recoverAbandonedJobs();

    while (true) {
      try {
        const job = await claimNextProcessingJob();

        if (!job) {
          await sleep(POLL_INTERVAL);
          continue;
        }

        console.log(`[MARKET] Starting job ${job.id} (${job.jobType})`);

        await runMarketJob(job);

        console.log(`[MARKET] Job ${job.id} finished`);
      } catch (error) {
        console.error('[MARKET] Worker error:', error);
      }

      await sleep(POLL_INTERVAL);
    }
  } finally {
    if (lockAcquired) {
      try {
        await lockClient.query('SELECT pg_advisory_unlock($1)', [MARKET_WORKER_LOCK_ID]);
      } catch (error) {
        console.error('[MARKET] Failed to release advisory lock:', error);
      }
    }

    lockClient.release();
  }
}

if (require.main === module) {
  startMarketWorker().catch((error) => {
    console.error('[MARKET] Worker crashed:', error);

    process.exitCode = 1;
  });
}
