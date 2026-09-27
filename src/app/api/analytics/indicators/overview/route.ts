import { NextResponse } from 'next/server';

import { db } from '@/lib/db';

export async function GET() {
  try {
    const result = await db.query<{
      instrument_count: string;
      row_count: string;
      latest_date: string | null;
      total_instruments: string;
    }>(`
      SELECT
        COUNT(DISTINCT di.instrument_id)::text AS instrument_count,
        COUNT(*)::text AS row_count,
        MAX(di.trading_date)::text AS latest_date,
        (
          SELECT COUNT(*)::text
          FROM market.instruments
        ) AS total_instruments
      FROM market.daily_indicators di
    `);

    const row = result.rows[0];

    return NextResponse.json({
      instrumentCount: Number(row?.instrument_count ?? 0),
      rowCount: Number(row?.row_count ?? 0),
      latestDate: row?.latest_date ?? null,
      totalInstruments: Number(row?.total_instruments ?? 0)
    });
  } catch (error) {
    console.error('Failed to load indicator overview:', error);

    return NextResponse.json({ error: 'Failed to load indicator overview' }, { status: 500 });
  }
}
