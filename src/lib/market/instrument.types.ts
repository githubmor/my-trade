export type InstrumentType = 'stock' | 'fund' | 'bond' | 'option' | 'future' | 'right' | 'other';

export interface Instrument {
  id: number;
  source: string;
  sourceId: string;

  isin: string | null;
  symbol: string | null;
  name: string | null;

  instrumentType: InstrumentType;
  market: string | null;

  firstSeenAt: Date | null;
  lastSeenAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}
