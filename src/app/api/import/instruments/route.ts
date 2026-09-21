import { NextResponse } from 'next/server';
import { TsetmcMarketDataImporter } from '@/lib/importers/market-data.importer';

export async function POST() {
  const importer = new TsetmcMarketDataImporter();

  const result = await importer.importInstruments();

  return NextResponse.json(result);
}
