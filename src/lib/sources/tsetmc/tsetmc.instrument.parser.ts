import type { TsetmcRawInstrument } from '@/lib/raw/raw-instrument.types';

function cleanFa(value: string): string {
  return value
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseTsetmcInstrumentRow(row: string): TsetmcRawInstrument {
  const columns = row.split(',');

  if (columns.length !== 18 && columns.length !== 19) {
    throw new Error(`Invalid TSETMC instrument row. Expected 18 or 19 columns, got ${columns.length}`);
  }

  return {
    insCode: columns[0],
    instrumentId: columns[1],
    latinSymbol: columns[2],
    latinName: columns[3],
    companyCode: columns[4],
    symbol: cleanFa(columns[5]),
    name: cleanFa(columns[6]),
    isin: columns[7],
    deven: columns[8],
    flow: Number(columns[9]),
    companyName: cleanFa(columns[10]),
    groupDescription: columns[11],
    groupCode: columns[12],
    marketCode: columns[13],
    boardCode: columns[14],
    sectorCode: columns[15],
    subSectorCode: columns[16],
    yval: Number(columns[17]),
    symbolOriginal: columns.length === 19 ? cleanFa(columns[18]) : null
  };
}

export function parseTsetmcInstruments(response: string): TsetmcRawInstrument[] {
  return response
    .split(';')
    .map((row) => row.trim())
    .filter(Boolean)
    .map(parseTsetmcInstrumentRow);
}
