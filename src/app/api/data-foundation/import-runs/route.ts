import { NextResponse } from 'next/server';

import { getImportRuns } from '@/lib/data-foundation/import-runs.repository';

export async function GET() {
  try {
    const runs = await getImportRuns();

    return NextResponse.json(runs);
  } catch (error) {
    console.error('[Data Foundation] Failed to load import runs', error);

    return NextResponse.json(
      {
        error: 'Failed to load import runs'
      },
      { status: 500 }
    );
  }
}
