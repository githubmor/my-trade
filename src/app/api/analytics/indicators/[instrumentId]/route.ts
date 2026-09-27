import { NextResponse } from 'next/server';
import { calculateDailyIndicators } from '@/lib/market/daily-indicators.service';

interface RouteContext {
  params: Promise<{
    instrumentId: string;
  }>;
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { instrumentId: instrumentIdParam } = await context.params;
    const instrumentId = Number(instrumentIdParam);

    if (!Number.isInteger(instrumentId) || instrumentId <= 0) {
      return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
    }

    const result = await calculateDailyIndicators(instrumentId);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to calculate daily indicators:', error);

    return NextResponse.json({ error: 'Failed to calculate daily indicators' }, { status: 500 });
  }
}
