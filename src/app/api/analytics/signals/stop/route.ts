import { NextResponse } from 'next/server';
import { requestDailySignalsStop } from '@/lib/market/daily-signals.control';

export async function POST() {
  requestDailySignalsStop();

  return NextResponse.json({
    stopped: true
  });
}
