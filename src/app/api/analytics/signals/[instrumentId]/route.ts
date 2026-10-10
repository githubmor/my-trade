import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { calculateDailySignals } from '@/lib/market/daily-signals.service';

interface RouteContext {
  params: Promise<{
    instrumentId: string;
  }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { instrumentId } = await context.params;
    const parsedInstrumentId = Number(instrumentId);

    if (!Number.isInteger(parsedInstrumentId) || parsedInstrumentId <= 0) {
      return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
    }

    const result = await db.query(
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
        ORDER BY trading_date DESC, signal_code ASC
      `,
      [parsedInstrumentId]
    );

    return NextResponse.json({
      instrumentId: parsedInstrumentId,
      rows: result.rows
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
