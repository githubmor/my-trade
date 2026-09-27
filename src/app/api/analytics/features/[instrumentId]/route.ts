import { NextResponse } from 'next/server';
import { calculateDailyFeatures } from '@/lib/market/daily-features.service';

interface RouteContext {
  params: Promise<{
    instrumentId: string;
  }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const { instrumentId: instrumentIdParam } = await context.params;

  const instrumentId = Number(instrumentIdParam);

  if (!Number.isInteger(instrumentId) || instrumentId <= 0) {
    return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
  }

  const result = await calculateDailyFeatures(instrumentId);

  return NextResponse.json(result);
}
