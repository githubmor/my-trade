import { NextResponse } from 'next/server';

import { getTsetmcInstrumentAdjustments } from '@/lib/market/tsetmc-adjustments.repository';

export async function GET(_request: Request, context: { params: Promise<{ instrumentId: string }> }) {
  const { instrumentId: value } = await context.params;
  const instrumentId = Number(value);
  if (!Number.isInteger(instrumentId) || instrumentId <= 0) {
    return NextResponse.json({ error: 'Invalid instrument ID' }, { status: 400 });
  }

  try {
    const details = await getTsetmcInstrumentAdjustments(instrumentId);
    return details
      ? NextResponse.json(details)
      : NextResponse.json({ error: 'Instrument not found' }, { status: 404 });
  } catch (error) {
    console.error('[MARKET API] Failed to load instrument adjustments:', error);
    return NextResponse.json({ error: 'Failed to load adjustments' }, { status: 500 });
  }
}
