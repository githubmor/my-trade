import { NextResponse } from 'next/server';
import { calculateDailySignals } from '@/lib/market/daily-signals.service';

interface RouteContext {
  params: Promise<{
    instrumentId: string;
  }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { instrumentId } = await context.params;
    const parsedInstrumentId = Number(instrumentId);

    if (!Number.isInteger(parsedInstrumentId) || parsedInstrumentId <= 0) {
      return NextResponse.json(
        {
          error: 'Invalid instrumentId'
        },
        { status: 400 }
      );
    }

    const processed = await calculateDailySignals(parsedInstrumentId);

    return NextResponse.json({
      instrumentId: parsedInstrumentId,
      processed
    });
  } catch (error) {
    console.error('Failed to calculate daily signals:', error);

    return NextResponse.json(
      {
        error: 'Failed to calculate daily signals'
      },
      { status: 500 }
    );
  }
}
