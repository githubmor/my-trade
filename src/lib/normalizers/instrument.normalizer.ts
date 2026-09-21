import type { InstrumentType } from '@/lib/market/instrument.types';
import type { RawInstrument } from '@/lib/raw/raw-instrument.types';

export interface NormalizedInstrument {
  sourceId: string;
  isin: string | null;
  symbol: string | null;
  name: string | null;
  instrumentType: InstrumentType;
  market: string | null;
  firstSeenAt: Date | null;
  lastSeenAt: Date | null;
}

export function normalizeInstrument(input: RawInstrument): NormalizedInstrument {
  return {
    sourceId: input.sourceId,
    isin: input.isin ?? null,
    symbol: input.symbol ?? null,
    name: input.name ?? null,
    instrumentType: normalizeInstrumentType(input.instrumentType),
    market: input.market ?? null,
    firstSeenAt: input.firstSeenAt ?? null,
    lastSeenAt: input.lastSeenAt ?? null
  };
}

function normalizeInstrumentType(value: string | null | undefined): InstrumentType {
  if (!value) {
    return 'other';
  }

  const normalized = value.trim().toLowerCase();

  switch (normalized) {
    case 'stock':
    case 'share':
    case 'equity':
      return 'stock';

    case 'fund':
    case 'etf':
      return 'fund';

    case 'bond':
      return 'bond';

    case 'option':
      return 'option';

    case 'future':
      return 'future';

    case 'right':
    case 'rights':
      return 'right';

    default:
      return 'other';
  }
}
