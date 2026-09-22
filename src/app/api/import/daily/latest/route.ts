// src/app/api/import/daily/latest/route.ts

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const result = await db.query(
      `
        SELECT
          id,
          status,
          started_at,
          finished_at,
          total_records,
          processed_records,
          failed_records,
          inserted_records,
          error_message,
          updated_at
        FROM raw.import_runs
        WHERE source = 'tsetmc'
          AND import_type = 'daily_prices'
        ORDER BY id DESC
        LIMIT 1;
      `
    );

    return NextResponse.json(result.rows[0] ?? null);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to get daily import'
      },
      { status: 500 }
    );
  }
}
