import { NextResponse } from 'next/server';
import { requestStrategyBatchStop } from '@/lib/market/strategy/batch-control';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const strategyId = Number(body.strategyId);

    if (!Number.isInteger(strategyId) || strategyId <= 0) {
      return NextResponse.json({ error: 'Invalid strategyId' }, { status: 400 });
    }

    await requestStrategyBatchStop(strategyId);

    return NextResponse.json({
      stopped: true,
      strategyId
    });
  } catch (error) {
    console.error('Failed to stop strategy batch:', error);

    return NextResponse.json({ error: 'Failed to stop strategy batch' }, { status: 500 });
  }
}
