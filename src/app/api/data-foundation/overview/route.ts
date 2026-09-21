import { NextResponse } from 'next/server';

import { getDataFoundationOverview } from '@/lib/data-foundation/overview.repository';

export async function GET() {
  try {
    const overview = await getDataFoundationOverview();

    return NextResponse.json(overview);
  } catch (error) {
    console.error('[Data Foundation] Failed to load overview', error);

    return NextResponse.json(
      {
        error: 'Failed to load data foundation overview'
      },
      { status: 500 }
    );
  }
}
