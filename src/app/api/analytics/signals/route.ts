import { NextResponse } from 'next/server';
import { runDailySignals } from '@/lib/market/daily-signals.runner';

export async function POST() {
  try {
    const result = await runDailySignals();

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to run daily signals:', error);

    return NextResponse.json(
      {
        error: 'Failed to run daily signals'
      },
      { status: 500 }
    );
  }
}
