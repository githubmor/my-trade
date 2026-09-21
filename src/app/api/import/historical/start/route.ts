import { NextResponse } from 'next/server';

import { createImportRun, getActiveImportRun, transitionImportRun } from '@/lib/raw/import-runs.repository';

import { createImportRunItems } from '@/lib/raw/import-run-items.repository';

export async function POST() {
  try {
    const activeRun = await getActiveImportRun();

    if (activeRun?.status === 'running') {
      return NextResponse.json({
        runId: activeRun.id,
        status: 'running',
        action: 'already_running'
      });
    }

    if (activeRun?.status === 'paused') {
      const status = await transitionImportRun(activeRun.id, 'resume');

      return NextResponse.json({
        runId: activeRun.id,
        status,
        action: 'resumed'
      });
    }

    if (activeRun?.status === 'created') {
      const status = await transitionImportRun(activeRun.id, 'start');

      return NextResponse.json({
        runId: activeRun.id,
        status,
        action: 'started'
      });
    }

    const runId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    await createImportRunItems(runId);

    const status = await transitionImportRun(runId, 'start');

    return NextResponse.json(
      {
        runId,
        status,
        action: 'created_and_started'
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('[TSETMC] Failed to start historical import', error);

    return NextResponse.json(
      {
        error: 'Failed to start historical import'
      },
      { status: 500 }
    );
  }
}
