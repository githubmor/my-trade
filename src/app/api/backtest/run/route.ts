import { NextResponse } from 'next/server';
import { runBacktest } from '@/lib/market/backtest/engine';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const strategyId = Number(body.strategyId);
    const initialCapital = Number(body.initialCapital);

    const commissionRate = body.commissionRate === undefined ? 0 : Number(body.commissionRate);

    const positionSizePercent =
      body.positionSizePercent === undefined ? 10 : Number(body.positionSizePercent);

    const instrumentScope = body.instrumentScope ?? 'SINGLE';

    const instrumentId =
      body.instrumentId === undefined || body.instrumentId === null ? null : Number(body.instrumentId);

    const startDate =
      body.startDate === undefined || body.startDate === null || body.startDate === ''
        ? null
        : String(body.startDate);

    const endDate =
      body.endDate === undefined || body.endDate === null || body.endDate === ''
        ? null
        : String(body.endDate);

    if (!Number.isInteger(strategyId) || strategyId <= 0) {
      return NextResponse.json({ error: 'strategyId must be a positive integer' }, { status: 400 });
    }

    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      return NextResponse.json({ error: 'initialCapital must be greater than zero' }, { status: 400 });
    }

    if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate >= 1) {
      return NextResponse.json(
        { error: 'commissionRate must be between 0 and less than 1' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(positionSizePercent) || positionSizePercent <= 0 || positionSizePercent > 100) {
      return NextResponse.json(
        { error: 'positionSizePercent must be greater than 0 and at most 100' },
        { status: 400 }
      );
    }

    if (instrumentScope !== 'SINGLE' && instrumentScope !== 'ALL') {
      return NextResponse.json({ error: 'instrumentScope must be SINGLE or ALL' }, { status: 400 });
    }

    if (instrumentScope === 'SINGLE' && (!Number.isInteger(instrumentId) || Number(instrumentId) <= 0)) {
      return NextResponse.json({ error: 'instrumentId is required for SINGLE scope' }, { status: 400 });
    }

    const isValidDate = (value: string | null) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value);

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return NextResponse.json({ error: 'Dates must use YYYY-MM-DD format' }, { status: 400 });
    }

    if (startDate && endDate && startDate > endDate) {
      return NextResponse.json({ error: 'startDate must not be after endDate' }, { status: 400 });
    }

    const result = await runBacktest({
      strategyId,
      initialCapital,
      commissionRate,
      positionSizePercent,
      instrumentScope,
      instrumentId,
      startDate,
      endDate
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to run backtest:', error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to run backtest'
      },
      { status: 500 }
    );
  }
}
