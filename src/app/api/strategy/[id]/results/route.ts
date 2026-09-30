import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const strategyId = Number(id);

    if (!Number.isInteger(strategyId) || strategyId <= 0) {
      return NextResponse.json({ error: 'Invalid strategy id' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);

    const instrumentIdParam = searchParams.get('instrumentId');
    const limitParam = searchParams.get('limit');

    const instrumentId = instrumentIdParam ? Number(instrumentIdParam) : null;

    const limit = Math.min(Math.max(Number(limitParam ?? 50), 1), 500);

    if (instrumentIdParam && (!Number.isInteger(instrumentId) || instrumentId! <= 0)) {
      return NextResponse.json({ error: 'Invalid instrument id' }, { status: 400 });
    }

    const result = await db.query<{
      trading_date: string;
      instrument_id: number;
      entry: boolean;
      exit: boolean;
    }>(
      `
        SELECT
          trading_date,
          instrument_id,
          entry,
          exit
        FROM market.daily_strategy_results
        WHERE strategy_id = $1
          AND ($2::bigint IS NULL OR instrument_id = $2)
        ORDER BY trading_date DESC
        LIMIT $3;
      `,
      [strategyId, instrumentId, limit]
    );

    return NextResponse.json({
      strategyId,
      instrumentId,
      rows: result.rows
    });
  } catch (error) {
    console.error('Failed to load strategy results:', error);

    return NextResponse.json(
      {
        error: 'Failed to load strategy results'
      },
      { status: 500 }
    );
  }
}
