import { NextResponse } from 'next/server';

import { getImportRunStatus, setImportRunStatus } from '@/lib/raw/import-runs.repository';

type Action = 'start' | 'pause' | 'resume' | 'stop';

export async function POST(
  request: Request,
  context: {
    params: Promise<{ runId: string }>;
  }
) {
  const { runId } = await context.params;

  const id = Number(runId);

  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: 'Invalid runId' }, { status: 400 });
  }

  const body = (await request.json()) as {
    action?: Action;
  };

  const action = body.action;

  if (action !== 'start' && action !== 'pause' && action !== 'resume' && action !== 'stop') {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  const currentStatus = await getImportRunStatus(id);

  if (!currentStatus) {
    return NextResponse.json({ error: 'Import run not found' }, { status: 404 });
  }

  let nextStatus: 'running' | 'paused' | 'stopped';

  switch (action) {
    case 'start':
      if (currentStatus !== 'created') {
        return NextResponse.json(
          {
            error: `Cannot start run from status "${currentStatus}"`
          },
          { status: 409 }
        );
      }

      nextStatus = 'running';
      break;

    case 'pause':
      if (currentStatus !== 'running') {
        return NextResponse.json(
          {
            error: `Cannot pause run from status "${currentStatus}"`
          },
          { status: 409 }
        );
      }

      nextStatus = 'paused';
      break;

    case 'resume':
      if (currentStatus !== 'paused') {
        return NextResponse.json(
          {
            error: `Cannot resume run from status "${currentStatus}"`
          },
          { status: 409 }
        );
      }

      nextStatus = 'running';
      break;

    case 'stop':
      if (currentStatus !== 'created' && currentStatus !== 'running' && currentStatus !== 'paused') {
        return NextResponse.json(
          {
            error: `Cannot stop run from status "${currentStatus}"`
          },
          { status: 409 }
        );
      }

      nextStatus = 'stopped';
      break;
  }

  const status = await setImportRunStatus(id, nextStatus);

  return NextResponse.json({
    runId: id,
    status
  });
}
