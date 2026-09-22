import { TsetmcDailyCollector } from '@/lib/collectors/tsetmc-daily.collector';

import {
  completeDailyImportRun,
  failDailyImportRun,
  getActiveDailyImportRun,
  startDailyImportRun
} from '@/lib/raw/daily-import.repository';

const POLL_INTERVAL = 3000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('[TSETMC] Daily worker started');

  const collector = new TsetmcDailyCollector();

  while (true) {
    try {
      const run = await getActiveDailyImportRun();

      if (!run) {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'created') {
        await startDailyImportRun(run.id);
      }

      console.log(`[TSETMC] Starting daily run ${run.id}`);

      try {
        const result = await collector.collect(run.id);

        const status = result.failedInstruments > 0 ? 'completed_with_errors' : 'completed';

        await completeDailyImportRun({
          runId: run.id,
          status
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

main().catch((error) => {
  console.error('[TSETMC] Daily worker crashed:', error);

  process.exitCode = 1;
});
