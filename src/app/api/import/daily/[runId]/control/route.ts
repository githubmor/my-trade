import { NextRequest, NextResponse } from 'next/server';

import { transitionDailyImportRun, type DailyImportAction } from '@/lib/raw/daily-import.repository';

const ACTIONS: DailyImportAction[] = ['start', 'pause', 'resume', 'stop'];

export async function POST(
  request: NextRequest,
  {
    params
  }: {
    params: Promise<{ runId: string }>;
  }
) {
  try {
    const { runId } = await params;

    const body = await request.json();

    const action = body.action as DailyImportAction;

    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const status = await transitionDailyImportRun(Number(runId), action);

    return NextResponse.json({
      runId: Number(runId),
      status
    });
  } catch (error) {
    console.error('Failed to control daily import:', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to control daily import'
      },
      { status: 500 }
    );
  }
}
