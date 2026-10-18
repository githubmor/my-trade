import { NextResponse } from 'next/server';

import { createImportRun, getActiveImportRun, transitionImportRun } from '@/lib/raw/import-runs.repository';

import {
  createAllImportRunItems,
  createStockAndFundImportRunItems,
  getImportRunItemCount
} from '@/lib/raw/import-run-items.repository';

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
      // درخواست بدون بدنه به‌صورت پیش‌فرض سهام و صندوق‌ها را انتخاب می‌کند.
    }

    const activeRun = await getActiveImportRun();

    if (activeRun) {
      return NextResponse.json(
        {
          error: 'An historical import is already active.',
          runId: activeRun.id,
          status: activeRun.status
        },
        { status: 409 }
      );
    }

    const runId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    if (scope === 'all') {
      await createAllImportRunItems(runId);
    } else {
      await createStockAndFundImportRunItems(runId);
    }

    const itemCount = await getImportRunItemCount(runId);

    if (itemCount === 0) {
      await transitionImportRun(runId, 'stop');

      return NextResponse.json({
        runId,
        status: 'nothing_to_import',
        action: 'nothing_to_import',
        scope,
        totalInstruments: 0
      });
    }

    const status = await transitionImportRun(runId, 'start');

    return NextResponse.json(
      {
        runId,
        status,
        action: 'reimport_started',
        scope,
        totalInstruments: itemCount
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('[TSETMC] Failed to start historical re-import', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to start historical re-import'
      },
      { status: 500 }
    );
  }
}
