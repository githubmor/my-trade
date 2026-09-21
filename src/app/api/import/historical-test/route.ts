import { NextResponse } from 'next/server';

import { TsetmcHistoricalImporter } from '@/lib/importers/historical-data.importer';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));

  const limit = typeof body.limit === 'number' ? body.limit : 10;

  if (limit < 1 || limit > 100) {
    return NextResponse.json(
      {
        error: 'limit must be between 1 and 100'
      },
      { status: 400 }
    );
  }

  const importer = new TsetmcHistoricalImporter();

  const result = await importer.run({ limit });

  return NextResponse.json(result);
}
