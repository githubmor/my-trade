import { NextResponse } from 'next/server';

import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';

export async function POST() {
  const importer = new TsetmcHistoricalImporter();

  const importRunId = await importer.createRun();

  void importer.processRun(importRunId, 10).catch(async (error) => {
    console.error(`[TSETMC] Historical import ${importRunId} failed`, error);
  });

  return NextResponse.json(
    {
      importRunId,
      status: 'running'
    },
    { status: 202 }
  );
}
