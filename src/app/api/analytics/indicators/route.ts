import { NextResponse } from 'next/server';
import { calculateAllDailyIndicators } from '@/lib/market/daily-indicators.runner';

export async function POST() {
  try {
    const result = await calculateAllDailyIndicators();

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to calculate all daily indicators:', error);

    return NextResponse.json(
      {
        error: 'Failed to calculate all daily indicators'
      },
      { status: 500 }
    );
  }
}
