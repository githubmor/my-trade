import { NextResponse } from 'next/server';

import {
  createDailyImportRun,
  getActiveDailyImportRun,
  startDailyImportRun
} from '@/lib/raw/daily-import.repository';

export async function POST() {
  try {
    const activeRun = await getActiveDailyImportRun();

    if (activeRun) {
      return NextResponse.json(
        {
          runId: activeRun.id,
          status: activeRun.status,
          action: 'already_running'
        },
        { status: 409 }
      );
    }

    const runId = await createDailyImportRun();

    await startDailyImportRun(runId);

    return NextResponse.json(
      {
        runId,
        status: 'running',
        action: 'started'
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('[TSETMC] Failed to start daily import', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to start daily import'
      },
      { status: 500 }
    );
  }
}
