import { NextResponse } from 'next/server';
import { evaluateStrategy } from '@/lib/market/strategy/evaluator';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const strategyId = Number(body.strategyId);
    const instrumentId = Number(body.instrumentId);
    const tradingDate = new Date(body.tradingDate);

    if (
      !Number.isInteger(strategyId) ||
      strategyId <= 0 ||
      !Number.isInteger(instrumentId) ||
      instrumentId <= 0 ||
      Number.isNaN(tradingDate.getTime())
    ) {
      return NextResponse.json({ error: 'Invalid strategyId, instrumentId or tradingDate' }, { status: 400 });
    }

    const result = await evaluateStrategy(strategyId, instrumentId, tradingDate);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to evaluate strategy:', error);

    return NextResponse.json({ error: 'Failed to evaluate strategy' }, { status: 500 });
  }
}
