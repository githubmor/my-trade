import { NextRequest, NextResponse } from 'next/server';

import { listTsetmcAdjustmentInstruments } from '@/lib/market/tsetmc-adjustments.repository';

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const query = params.get('q')?.trim() ?? '';
  const status = params.get('status') ?? 'ALL';
  const page = Number(params.get('page') ?? '1');
  if (query.length === 1 || !Number.isInteger(page) || page < 1 || !['ALL', 'NOT_CHECKED', 'HAS_ADJUSTMENTS', 'NO_ADJUSTMENTS', 'ERROR'].includes(status)) {
    return NextResponse.json({ error: 'Invalid filter' }, { status: 400 });
  }

  try {
    const instruments = await listTsetmcAdjustmentInstruments({ query, status, page });
    return NextResponse.json(instruments);
  } catch (error) {
    console.error('[MARKET API] Failed to search adjustment instruments:', error);
    return NextResponse.json({ error: 'Failed to search instruments' }, { status: 500 });
  }
}
