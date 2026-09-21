import { NextResponse } from 'next/server';

import { createImportRun, getActiveImportRun, transitionImportRun } from '@/lib/raw/import-runs.repository';
import { createImportRunItems, getImportRunItemCount } from '@/lib/raw/import-run-items.repository';

export async function POST() {
  try {
    const activeRun = await getActiveImportRun();

    // Already running
    if (activeRun?.status === 'running') {
      return NextResponse.json({
        runId: activeRun.id,
        status: activeRun.status,
        action: 'already_running'
      });
    }

    // Resume paused run
    if (activeRun?.status === 'paused') {
      const status = await transitionImportRun(activeRun.id, 'resume');

      return NextResponse.json({
        runId: activeRun.id,
        status,
        action: 'resumed'
      });
    }

    // Start a newly created run
    if (activeRun?.status === 'created') {
      const status = await transitionImportRun(activeRun.id, 'start');

      return NextResponse.json({
        runId: activeRun.id,
        status,
        action: 'started'
      });
    }

    // No active run:
    // create a completely new run.
    const runId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    await createImportRunItems(runId);
    const itemCount = await getImportRunItemCount(runId);

    if (itemCount === 0) {
      await transitionImportRun(runId, 'stop');

      return NextResponse.json({
        runId,
        status: 'nothing_to_import',
        action: 'nothing_to_import'
      });
    }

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
        error: error instanceof Error ? error.message : 'Failed to start historical import'
      },
      { status: 500 }
    );
  }
}
