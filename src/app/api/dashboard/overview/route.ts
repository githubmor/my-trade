import { NextResponse } from 'next/server';

import { db } from '@/lib/db';

export async function GET() {
  try {
    const [summaryResult, signalsResult, backtestResult] = await Promise.all([
      db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM market.instruments WHERE source = 'tsetmc') AS total_instruments,
          (SELECT COUNT(DISTINCT instrument_id)::int FROM market.daily_prices) AS instruments_with_history,
          (SELECT COUNT(*)::int FROM market.daily_prices) AS price_rows,
          (SELECT MAX(trading_date)::text FROM market.daily_prices) AS latest_price_date,
          (SELECT COUNT(*)::int FROM market.daily_indicators) AS indicator_rows,
          (SELECT COUNT(DISTINCT instrument_id)::int FROM market.daily_indicators) AS instruments_with_indicators,
          (SELECT MAX(trading_date)::text FROM market.daily_indicators) AS latest_indicator_date,
          (SELECT COUNT(*)::int FROM market.daily_signals) AS signal_rows,
          (SELECT COUNT(*)::int FROM market.daily_signals WHERE signal_direction > 0) AS bullish_signals,
          (SELECT COUNT(*)::int FROM market.daily_signals WHERE signal_direction < 0) AS bearish_signals,
          (SELECT COUNT(DISTINCT instrument_id)::int FROM market.daily_signals) AS instruments_with_signals,
          (SELECT COUNT(*)::int FROM market.strategies WHERE status = 'ACTIVE') AS active_strategies,
          (SELECT COUNT(*)::int FROM market.daily_strategy_results WHERE entry) AS strategy_entries,
          (SELECT COUNT(*)::int FROM market.daily_strategy_results WHERE exit) AS strategy_exits,
          (SELECT COUNT(*)::int FROM market.backtest_runs) AS backtest_runs,
          (SELECT COUNT(*)::int FROM market.backtest_runs WHERE status = 'COMPLETED') AS completed_backtests,
          (SELECT COUNT(*)::int FROM market.tsetmc_price_adjustments) AS price_adjustments,
          (SELECT COUNT(DISTINCT instrument_id)::int FROM market.tsetmc_price_adjustments) AS adjusted_instruments,
          (SELECT MAX(event_date)::text FROM market.tsetmc_price_adjustments) AS latest_adjustment_date,
          (SELECT COUNT(*)::int FROM market.instrument_share_changes) AS share_changes,
          (SELECT COUNT(*)::int FROM market.processing_jobs WHERE status IN ('CREATED', 'RUNNING', 'STOP_REQUESTED')) AS active_jobs
      `),
      db.query(`
        SELECT
          s.id,
          s.trading_date::text AS trading_date,
          s.signal_code,
          s.signal_direction,
          i.symbol,
          i.name
        FROM market.daily_signals s
        LEFT JOIN market.instruments i ON i.id = s.instrument_id
        ORDER BY s.trading_date DESC, s.id DESC
        LIMIT 8
      `),
      db.query(`
        SELECT
          br.id,
          br.status,
          br.total_return_percent,
          br.total_trades,
          br.winning_trades,
          br.completed_at::text AS completed_at,
          s.name AS strategy_name
        FROM market.backtest_runs br
        LEFT JOIN market.strategies s ON s.id = br.strategy_id
        ORDER BY br.created_at DESC, br.id DESC
        LIMIT 1
      `)
    ]);

    return NextResponse.json({
      summary: summaryResult.rows[0],
      recentSignals: signalsResult.rows,
      latestBacktest: backtestResult.rows[0] ?? null
    });
  } catch (error) {
    console.error('[Dashboard] Failed to load overview:', error);
    return NextResponse.json({ error: 'Failed to load dashboard overview' }, { status: 500 });
  }
}
