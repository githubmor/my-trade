import { TsetmcDailyCollector } from '@/lib/collectors/tsetmc-daily.collector';

import {
  completeDailyImportRun,
  failDailyImportRun,
  getWorkerDailyImportRun
} from '@/lib/raw/daily-import.repository';

const POLL_INTERVAL = 3000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function startDailyWorker() {
  const workerStartedAt = new Date();

  console.log(`[TSETMC] Daily worker started at ${workerStartedAt.toISOString()}`);

  const collector = new TsetmcDailyCollector();

  while (true) {
    try {
      const run = await getWorkerDailyImportRun(workerStartedAt);

      if (!run) {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'paused') {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'created') {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status !== 'running') {
        await sleep(POLL_INTERVAL);
        continue;
      }

      console.log(`[TSETMC] Starting daily run ${run.id}`);

      try {
        const result = await collector.collect(run.id);

        if (result.status === 'paused' || result.status === 'stopped') {
          console.log(`[TSETMC] Daily run ${run.id} is ${result.status}`);

          continue;
        }

        await completeDailyImportRun({
          runId: run.id,
          status: result.status === 'completed_with_errors' ? 'completed_with_errors' : 'completed'
        });

        console.log(`[TSETMC] Daily run ${run.id} completed`, result);
      } catch (error) {
        await failDailyImportRun(run.id, error);

        console.error(`[TSETMC] Daily run ${run.id} failed`, error);
      }
    } catch (error) {
      console.error('[TSETMC] Daily worker error:', error);
    }

    await sleep(POLL_INTERVAL);
  }
}
