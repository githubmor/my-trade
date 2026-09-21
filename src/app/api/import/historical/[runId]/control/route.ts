import { NextRequest, NextResponse } from 'next/server';

import { transitionImportRun, type ImportRunAction } from '@/lib/raw/import-runs.repository';

const ACTIONS: ImportRunAction[] = ['start', 'pause', 'resume', 'stop'];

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

    const action = body.action as ImportRunAction;

    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const status = await transitionImportRun(Number(runId), action);

    return NextResponse.json({
      runId: Number(runId),
      status
    });
  } catch (error) {
    console.error('[TSETMC] Import control failed', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Import control failed'
      },
      { status: 400 }
    );
  }
}
