import { NextResponse } from 'next/server';

import { getActiveImportRun, transitionImportRun } from '@/lib/raw/import-runs.repository';
import {
  createAllImportRunItems,
  createStockAndFundImportRunItems,
  createMissingStockAndFundImportRunItems
} from '@/lib/raw/import-run-items.repository';
import { createImportRun } from '@/lib/raw/import-runs.repository';

type InstrumentScope = 'all' | 'stocks_and_funds';

export async function POST(request: Request) {
  try {
    let scope: InstrumentScope = 'stocks_and_funds';

    try {
      const body = await request.json();

      if (body?.scope === 'all' || body?.scope === 'stocks_and_funds') {
        scope = body.scope;
      }
    } catch {
      // درخواست بدون بدنه نیز به‌صورت پیش‌فرض سهام و صندوق‌ها را انتخاب می‌کند.
    }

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

    const runId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    if (scope === 'all') {
      await createAllImportRunItems(runId);
    } else {
      await createMissingStockAndFundImportRunItems(runId);
    }

    await transitionImportRun(runId, 'start');

    return NextResponse.json(
      {
        status: 'running',
        runId,
        scope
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
