import { NextResponse } from 'next/server';
import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';

export async function GET() {
  const source = new TsetmcSource();

  const instruments = await source.getInstruments();

  return NextResponse.json({
    count: instruments.length,
    first: instruments.slice(0, 3)
  });
}
