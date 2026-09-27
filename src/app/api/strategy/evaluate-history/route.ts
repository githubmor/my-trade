import { NextResponse } from 'next/server';
import { evaluateStrategyHistory } from '@/lib/market/strategy/historical-evaluator';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const strategyId = Number(body.strategyId);
    const instrumentId = Number(body.instrumentId);

    if (
      !Number.isInteger(strategyId) ||
      strategyId <= 0 ||
      !Number.isInteger(instrumentId) ||
      instrumentId <= 0
    ) {
      return NextResponse.json(
        {
          error: 'Invalid strategyId or instrumentId'
        },
        { status: 400 }
      );
    }

    const result = await evaluateStrategyHistory(strategyId, instrumentId);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to evaluate strategy history:', error);

    return NextResponse.json(
      {
        error: 'Failed to evaluate strategy history'
      },
      { status: 500 }
    );
  }
}
