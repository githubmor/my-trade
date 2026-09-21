import { NextResponse } from 'next/server';
import { getLatestMarketDataDate } from '@/lib/market/instruments.repository';

export async function GET() {
  const lastAvailableDate = await getLatestMarketDataDate();

  return NextResponse.json({
    lastAvailableDate
  });
}
