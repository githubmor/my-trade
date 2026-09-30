import { claimNextProcessingJob } from '@/lib/market/worker/job.repository';

import { runMarketJob } from '@/lib/market/worker/market-job.runner';

const POLL_INTERVAL = 3000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function startMarketWorker() {
  console.log('[MARKET] Worker started');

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
}

if (require.main === module) {
  startMarketWorker().catch((error) => {
    console.error('[MARKET] Worker crashed:', error);

    process.exitCode = 1;
  });
}
