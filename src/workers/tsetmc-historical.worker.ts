import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';
import { createImportRun } from '@/lib/raw/import-runs.repository';
import { createImportRunItems } from '@/lib/raw/import-run-items.repository';

async function main() {
  const runIdArg = process.argv[2];

  const importer = new TsetmcHistoricalImporter();

  let importRunId: number;

  if (runIdArg) {
    importRunId = Number(runIdArg);

    if (!Number.isInteger(importRunId)) {
      throw new Error('Invalid import run id');
    }

    console.log(`[TSETMC] Resuming import run ${importRunId}`);
  } else {
    importRunId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    await createImportRunItems(importRunId);

    console.log(`[TSETMC] New import run ${importRunId}`);
  }

  await importer.processRun(importRunId);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
