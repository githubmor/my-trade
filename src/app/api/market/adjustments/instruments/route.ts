import { NextRequest, NextResponse } from 'next/server';

import { searchTsetmcAdjustmentInstruments } from '@/lib/market/tsetmc-adjustments.repository';

export async function GET(request: NextRequest) {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';

  if (query.length < 2) {
    return NextResponse.json([]);
  }

  try {
    const instruments = await searchTsetmcAdjustmentInstruments(query);
    return NextResponse.json(instruments);
  } catch (error) {
    console.error('[MARKET API] Failed to search adjustment instruments:', error);
    return NextResponse.json({ error: 'Failed to search instruments' }, { status: 500 });
  }
}
