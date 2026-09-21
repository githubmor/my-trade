import { NextResponse } from 'next/server';

import { createImportRun } from '@/lib/raw/import-runs.repository';

import { createImportRunItems } from '@/lib/raw/import-run-items.repository';

export async function POST() {
  const importRunId = await createImportRun({
    source: 'tsetmc',
    importType: 'historical_daily_prices'
  });

  await createImportRunItems(importRunId);

  return NextResponse.json(
    {
      importRunId,
      status: 'created'
    },
    { status: 202 }
  );
}
