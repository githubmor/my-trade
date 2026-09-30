import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const strategyId = Number(id);

    if (!Number.isInteger(strategyId) || strategyId <= 0) {
      return NextResponse.json({ error: 'Invalid strategy id' }, { status: 400 });
    }

    const strategyResult = await db.query<{
      id: number;
      code: string;
      name: string;
      description: string | null;
      version: number;
      status: 'DRAFT' | 'ACTIVE' | 'DISABLED';
    }>(
      `
        SELECT
          id,
          code,
          name,
          description,
          version,
          status
        FROM market.strategies
        WHERE id = $1;
      `,
      [strategyId]
    );

    if (!strategyResult.rows.length) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    const rulesResult = await db.query<{
      id: number;
      strategy_id: number;
      phase: 'ENTRY' | 'EXIT';
      group_no: number;
      signal_code: string;
      operator: string;
      value: string | null;
    }>(
      `
        SELECT
          id,
          strategy_id,
          phase,
          group_no,
          signal_code,
          operator,
          value
        FROM market.strategy_rules
        WHERE strategy_id = $1
        ORDER BY
          phase,
          group_no,
          id;
      `,
      [strategyId]
    );

    const resultSummary = await db.query<{
      row_count: number;
      entry_count: number;
      exit_count: number;
      latest_date: string | null;
    }>(
      `
        SELECT
          COUNT(*)::integer AS row_count,
          COUNT(*) FILTER (WHERE entry = TRUE)::integer AS entry_count,
          COUNT(*) FILTER (WHERE exit = TRUE)::integer AS exit_count,
          MAX(trading_date)::text AS latest_date
        FROM market.daily_strategy_results
        WHERE strategy_id = $1;
      `,
      [strategyId]
    );

    return NextResponse.json({
      strategy: strategyResult.rows[0],
      rules: rulesResult.rows,
      summary: resultSummary.rows[0]
    });
  } catch (error) {
    console.error('Failed to load strategy details:', error);

    return NextResponse.json(
      {
        error: 'Failed to load strategy details'
      },
      { status: 500 }
    );
  }
}
