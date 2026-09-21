import { NextResponse } from 'next/server';

import { getDataFoundationInstruments } from '@/lib/data-foundation/instruments.repository';

export async function GET() {
  try {
    const instruments = await getDataFoundationInstruments();

    return NextResponse.json(instruments);
  } catch (error) {
    console.error('[Data Foundation] Failed to load instruments', error);

    return NextResponse.json(
      {
        error: 'Failed to load instruments'
      },
      { status: 500 }
    );
  }
}
