import { NextResponse } from 'next/server';
import { runStrategyBatch } from '@/lib/market/strategy/batch-runner';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const strategyId = Number(body.strategyId);

    if (!Number.isInteger(strategyId) || strategyId <= 0) {
      return NextResponse.json({ error: 'Invalid strategyId' }, { status: 400 });
    }

    const result = await runStrategyBatch(strategyId);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to run strategy batch:', error);

    return NextResponse.json({ error: 'Failed to run strategy batch' }, { status: 500 });
  }
}
