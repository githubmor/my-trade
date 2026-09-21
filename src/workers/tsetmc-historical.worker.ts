import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';
import { getActiveImportRun } from '@/lib/raw/import-runs.repository';

const POLL_INTERVAL = 3000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('[TSETMC] Historical worker started');

  const importer = new TsetmcHistoricalImporter();

  while (true) {
    try {
      const run = await getActiveImportRun();

      if (!run) {
        await sleep(POLL_INTERVAL);
        continue;
      }

      console.log(`[TSETMC] Found active run ${run.id} (${run.status})`);

      if (run.status === 'paused') {
        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'created') {
        console.log(`[TSETMC] Run ${run.id} is created, waiting for start`);

        await sleep(POLL_INTERVAL);
        continue;
      }

      if (run.status === 'running') {
        await importer.processRun(run.id);
      }
    } catch (error) {
      console.error('[TSETMC] Worker iteration failed', error);

      await sleep(POLL_INTERVAL);
    }
  }
}

main().catch((error) => {
  console.error('[TSETMC] Historical worker crashed', error);

  process.exitCode = 1;
});
