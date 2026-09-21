export type InstrumentType = 'stock' | 'fund' | 'bond' | 'right' | 'option' | 'index' | 'other';

export interface Instrument {
  id: number;

  source: string;
  sourceId: string;

  instrumentId: string | null;
  isin: string | null;

  symbol: string | null;
  name: string | null;

  latinSymbol: string | null;
  latinName: string | null;

  companyCode: string | null;

  instrumentType: InstrumentType;

  flow: number | null;
  marketCode: string | null;
  groupCode: string | null;
  boardCode: string | null;
  sectorCode: string | null;
  subSectorCode: string | null;

  yval: number | null;

  firstSeenAt: Date | null;
  lastSeenAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}
