import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { calculateDailySignals } from '@/lib/market/daily-signals.service';

interface RouteContext {
  params: Promise<{
    instrumentId: string;
  }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { instrumentId } = await context.params;
    const parsedInstrumentId = Number(instrumentId);

    if (!Number.isInteger(parsedInstrumentId) || parsedInstrumentId <= 0) {
      return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
    }

    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1');
    const limit = Number(url.searchParams.get('limit') ?? '50');

    if (!Number.isInteger(page) || page < 1) {
      return NextResponse.json({ error: 'Invalid page' }, { status: 400 });
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      return NextResponse.json({ error: 'Invalid limit. Must be between 1 and 200.' }, { status: 400 });
    }

    const offset = (page - 1) * limit;

    const [result, countResult, statsResult, codesResult] = await Promise.all([
      db.query(
        `
      SELECT
        id,
        trading_date,
        signal_code,
        signal_type,
        signal_direction,
        signal_value,
        metadata
      FROM market.daily_signals
      WHERE instrument_id = $1
      ORDER BY trading_date DESC, signal_code ASC, id DESC
      LIMIT $2 OFFSET $3
    `,
        [parsedInstrumentId, limit, offset]
      ),
      db.query(
        `
      SELECT COUNT(*)::int AS total
      FROM market.daily_signals
      WHERE instrument_id = $1
    `,
        [parsedInstrumentId]
      ),
      db.query(
        `
      SELECT
        COUNT(*) FILTER (WHERE signal_direction > 0)::int AS bullish,
        COUNT(*) FILTER (WHERE signal_direction < 0)::int AS bearish
      FROM market.daily_signals
      WHERE instrument_id = $1
    `,
        [parsedInstrumentId]
      ),
      db.query(
        `
      SELECT DISTINCT signal_code
      FROM market.daily_signals
      WHERE instrument_id = $1
      ORDER BY signal_code ASC
    `,
        [parsedInstrumentId]
      )
    ]);

    const total = countResult.rows[0].total;
    const stats = statsResult.rows[0];

    return NextResponse.json({
      instrumentId: parsedInstrumentId,
      rows: result.rows,
      stats: {
        bullish: stats.bullish,
        bearish: stats.bearish
      },
      signalCodes: codesResult.rows.map((row) => row.signal_code),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Failed to fetch daily signals:', error);

    return NextResponse.json({ error: 'Failed to fetch daily signals' }, { status: 500 });
  }
}


export async function POST(_request: Request, context: RouteContext) {
  try {
    const { instrumentId } = await context.params;
    const parsedInstrumentId = Number(instrumentId);

    if (!Number.isInteger(parsedInstrumentId) || parsedInstrumentId <= 0) {
      return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
    }

    const result = await calculateDailySignals(parsedInstrumentId);

    return NextResponse.json({
      instrumentId: parsedInstrumentId,
      processed: result.processed,
      stopped: result.stopped
    });
  } catch (error) {
    console.error('Failed to calculate daily signals:', error);

    return NextResponse.json({ error: 'Failed to calculate daily signals' }, { status: 500 });
  }
}
