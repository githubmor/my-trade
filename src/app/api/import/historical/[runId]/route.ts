import { NextResponse } from 'next/server';

import { db } from '@/lib/db';

export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      runId: string;
    }>;
  }
) {
  const { runId } = await context.params;

  const id = Number(runId);

  if (!Number.isInteger(id)) {
    return NextResponse.json(
      {
        error: 'Invalid runId'
      },
      { status: 400 }
    );
  }

  const result = await db.query(
    `
      SELECT
        id,
        source,
        import_type,
        started_at,
        finished_at,
        status,
        total_records,
        processed_records,
        failed_records,
        error_message
      FROM raw.import_runs
      WHERE id = $1;
    `,
    [id]
  );

  if (!result.rows.length) {
    return NextResponse.json(
      {
        error: 'Import run not found'
      },
      { status: 404 }
    );
  }

  return NextResponse.json(result.rows[0]);
}
