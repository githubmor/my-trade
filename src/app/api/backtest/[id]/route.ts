import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const backtestRunId = Number(id);

    if (!Number.isInteger(backtestRunId) || backtestRunId <= 0) {
      return NextResponse.json({ error: 'شناسه بک‌تست معتبر نیست.' }, { status: 400 });
    }

    const runResult = await db.query(
      `
        SELECT
          id,
          strategy_id,
          initial_capital,
          commission_rate,
          position_size_percent,
          start_date,
          end_date,
          status,
          initial_instrument_scope,
          initial_instrument_id,
          final_capital,
          total_return_percent,
          max_drawdown_percent,
          total_trades,
          winning_trades,
          losing_trades,
          error_message,
          created_at,
          completed_at
        FROM market.backtest_runs
        WHERE id = $1
      `,
      [backtestRunId]
    );

    if (runResult.rows.length === 0) {
      return NextResponse.json({ error: 'اجرای بک‌تست پیدا نشد.' }, { status: 404 });
    }

    const tradesResult = await db.query(
      `
    SELECT
      bt.id,
      bt.instrument_id,
      i.symbol AS instrument_symbol,
      i.name AS instrument_name,
      bt.entry_signal_date,
      bt.entry_date,
      bt.entry_price,
      bt.quantity,
      bt.entry_value,
      bt.entry_commission,
      bt.exit_signal_date,
      bt.exit_date,
      bt.exit_price,
      bt.exit_value,
      bt.exit_commission,
      bt.gross_pnl,
      bt.net_pnl,
      bt.return_percent,
      bt.status
    FROM market.backtest_trades bt
    LEFT JOIN market.instruments i
      ON i.id = bt.instrument_id
    WHERE bt.backtest_run_id = $1
    ORDER BY bt.entry_date DESC, bt.id DESC
  `,
      [backtestRunId]
    );

    return NextResponse.json({
      run: runResult.rows[0],
      trades: tradesResult.rows
    });
  } catch (error) {
    console.error('[Backtest] Failed to load details:', error);

    return NextResponse.json({ error: 'خطا در دریافت جزئیات بک‌تست.' }, { status: 500 });
  }
}
