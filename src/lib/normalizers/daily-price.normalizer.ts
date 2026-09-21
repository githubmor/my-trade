import type { RawDailyPrice } from '@/lib/raw/raw-daily-price.types';

export interface NormalizedDailyPrice {
  sourceId: string;
  tradingDate: Date;

  openPrice: number | null;
  highPrice: number | null;
  lowPrice: number | null;
  closePrice: number | null;
  lastPrice: number | null;
  previousClose: number | null;

  volume: number | null;
  tradeCount: number | null;
  tradeValue: number | null;
}

export function normalizeDailyPrice(input: RawDailyPrice): NormalizedDailyPrice {
  return {
    sourceId: input.sourceId,
    tradingDate: input.tradingDate,

    openPrice: normalizeNumber(input.openPrice),
    highPrice: normalizeNumber(input.highPrice),
    lowPrice: normalizeNumber(input.lowPrice),
    closePrice: normalizeNumber(input.closePrice),
    lastPrice: normalizeNumber(input.lastPrice),
    previousClose: normalizeNumber(input.previousClose),

    volume: normalizeNumber(input.volume),
    tradeCount: normalizeNumber(input.tradeCount),
    tradeValue: normalizeNumber(input.tradeValue)
  };
}

function normalizeNumber(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (!Number.isFinite(value)) {
    return null;
  }

  return value;
}
