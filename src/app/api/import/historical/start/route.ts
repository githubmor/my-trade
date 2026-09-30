import { NextResponse } from 'next/server';

import { getActiveImportRun, transitionImportRun } from '@/lib/raw/import-runs.repository';

import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';

export async function POST() {
  try {
    const activeRun = await getActiveImportRun();

    if (activeRun) {
      if (activeRun.status === 'running') {
        return NextResponse.json(
          {
            status: 'already_running',
            runId: activeRun.id
          },
          { status: 200 }
        );
      }

      if (activeRun.status === 'paused') {
        const status = await transitionImportRun(activeRun.id, 'resume');

        return NextResponse.json(
          {
            status,
            runId: activeRun.id
          },
          { status: 202 }
        );
      }

      if (activeRun.status === 'created') {
        const status = await transitionImportRun(activeRun.id, 'start');

        return NextResponse.json(
          {
            status,
            runId: activeRun.id
          },
          { status: 202 }
        );
      }
    }

    const importer = new TsetmcHistoricalImporter();

    const runId = await importer.createRun();

    await transitionImportRun(runId, 'start');

    return NextResponse.json(
      {
        status: 'running',
        runId
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('[TSETMC] Failed to start historical import', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to start historical import'
      },
      { status: 500 }
    );
  }
}
