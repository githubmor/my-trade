import { NextRequest, NextResponse } from 'next/server';

import { listPriceAdjustmentIssues } from '@/lib/market/tsetmc-adjustments.repository';

export async function GET(request: NextRequest) {
  const targetValue = request.nextUrl.searchParams.get('targetId');
  const targetId = targetValue === null ? null : Number(targetValue);
  if (targetId !== null && (!Number.isInteger(targetId) || targetId <= 0)) {
    return NextResponse.json({ error: 'Invalid targetId' }, { status: 400 });
  }

  try {
    return NextResponse.json(await listPriceAdjustmentIssues(targetId));
  } catch (error) {
    console.error('[MARKET API] Failed to load price adjustment issues:', error);
    return NextResponse.json({ error: 'Failed to load price adjustment issues' }, { status: 500 });
  }
}
