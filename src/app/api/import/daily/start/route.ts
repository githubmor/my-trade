import { NextResponse } from 'next/server';

import {
  createDailyImportRun,
  getActiveDailyImportRun,
  startDailyImportRun,
  transitionDailyImportRun
} from '@/lib/raw/daily-import.repository';

export async function POST() {
  try {
    const activeRun = await getActiveDailyImportRun();

    if (activeRun) {
      if (activeRun.status === 'running') {
        return NextResponse.json(
          {
            runId: activeRun.id,
            status: activeRun.status,
            action: 'already_running'
          },
          { status: 409 }
        );
      }

      if (activeRun.status === 'paused') {
        const status = await transitionDailyImportRun(activeRun.id, 'resume');

        return NextResponse.json({
          runId: activeRun.id,
          status,
          action: 'resumed'
        });
      }

      if (activeRun.status === 'created') {
        const status = await transitionDailyImportRun(activeRun.id, 'start');

        return NextResponse.json({
          runId: activeRun.id,
          status,
          action: 'started'
        });
      }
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
    console.error('Failed to start daily import:', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to start daily import'
      },
      { status: 500 }
    );
  }
}
