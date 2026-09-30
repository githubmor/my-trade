import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';
import { getWorkerImportRun } from '@/lib/raw/import-runs.repository';
const POLL_INTERVAL = 3000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function startHistoricalWorker() {
  const workerStartedAt = new Date();
  // await recoverInterruptedHistoricalRuns();
  console.log(`[TSETMC] Historical worker started at ${workerStartedAt.toISOString()}`);

  const importer = new TsetmcHistoricalImporter();

  while (true) {
    try {
      const run = await getWorkerImportRun(workerStartedAt);

      if (!run) {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'paused' || run.status === 'created') {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'running') {
        console.log(`[TSETMC] Starting processing run ${run.id}`);

        const result = await importer.processRun(run.id);

        console.log(`[TSETMC] Run ${run.id} processing finished`, result);

        continue;
      }

      await sleep(POLL_INTERVAL);
    } catch (error) {
      console.error('[TSETMC] Worker error:', error);

      await sleep(POLL_INTERVAL);
    }
  }
}
