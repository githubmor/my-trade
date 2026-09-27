import { NextResponse } from 'next/server';
import { calculateAllDailyFeatures } from '@/lib/market/daily-features.runner';

export async function POST() {
  try {
    const result = await calculateAllDailyFeatures();

    return NextResponse.json(result);
  } catch (error) {
    console.error('Failed to calculate daily features:', error);

    return NextResponse.json(
      {
        error: 'Failed to calculate daily features'
      },
      { status: 500 }
    );
  }
}
