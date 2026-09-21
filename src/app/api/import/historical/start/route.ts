import { NextResponse } from 'next/server';
import { createImportRun, getActiveImportRun, setImportRunStatus } from '@/lib/raw/import-runs.repository';
import { createImportRunItems } from '@/lib/raw/import-run-items.repository';

export async function POST() {
  try {
    const activeRun = await getActiveImportRun();

    // Already running
    if (activeRun?.status === 'running') {
      return NextResponse.json({
        runId: activeRun.id,
        status: 'running',
        action: 'already_running'
      });
    }

    // Resume paused/created run
    if (activeRun?.status === 'paused' || activeRun?.status === 'created') {
      await setImportRunStatus(activeRun.id, 'running');

      return NextResponse.json({
        runId: activeRun.id,
        status: 'running',
        action: 'resumed'
      });
    }

    // Create a completely new run
    const runId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    await createImportRunItems(runId);

    await setImportRunStatus(runId, 'running');

    return NextResponse.json(
      {
        runId,
        status: 'running',
        action: 'started'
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
