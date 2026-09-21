import type { InstrumentType } from '@/lib/market/instrument.types';
import type { TsetmcRawInstrument } from '@/lib/raw/raw-instrument.types';

export interface NormalizedInstrument {
  source: 'tsetmc';
  sourceId: string;

  instrumentId: string;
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
}

const YVAL_INSTRUMENT_TYPE: Record<number, InstrumentType> = {
  67: 'index',
  68: 'index',
  69: 'index',
  70: 'index',

  300: 'stock',
  303: 'stock',
  309: 'stock',
  310: 'stock',
  313: 'stock',
  319: 'stock',

  305: 'fund',
  380: 'fund',

  306: 'bond',
  307: 'bond',
  333: 'bond',
  402: 'bond',
  706: 'bond',

  329: 'right',
  400: 'right',
  401: 'right',
  403: 'right',
  404: 'right',

  322: 'option',
  323: 'option',
  601: 'option',

  903: 'other'
};

export function normalizeInstrument(raw: TsetmcRawInstrument): NormalizedInstrument {
  return {
    source: 'tsetmc',
    sourceId: raw.insCode,

    instrumentId: raw.instrumentId,
    isin: raw.isin || null,

    symbol: raw.symbol || null,
    name: raw.name || null,

    latinSymbol: raw.latinSymbol || null,
    latinName: raw.latinName || null,

    companyCode: raw.companyCode || null,

    instrumentType: YVAL_INSTRUMENT_TYPE[raw.yval] ?? 'other',

    flow: Number.isFinite(raw.flow) ? raw.flow : null,

    marketCode: raw.marketCode || null,
    groupCode: raw.groupCode || null,
    boardCode: raw.boardCode || null,
    sectorCode: raw.sectorCode || null,
    subSectorCode: raw.subSectorCode || null,

    yval: Number.isFinite(raw.yval) ? raw.yval : null
  };
}
