import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';

async function main() {
  const runIdArg = process.argv[2];

  if (!runIdArg) {
    throw new Error('Usage: npm run worker:historical -- <runId>');
  }

  const importRunId = Number(runIdArg);

  if (!Number.isInteger(importRunId)) {
    throw new Error(`Invalid runId: ${runIdArg}`);
  }

  console.log(`[TSETMC] Starting historical worker for run ${importRunId}`);

  const importer = new TsetmcHistoricalImporter();

  const result = await importer.processRun(importRunId);

  console.log(`[TSETMC] Historical worker finished`, result);
}

main().catch((error) => {
  console.error('[TSETMC] Historical worker failed', error);

  process.exitCode = 1;
});
