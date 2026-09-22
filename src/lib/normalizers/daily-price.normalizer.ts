import type { TsetmcRawDailyPrice } from '@/lib/raw/raw-daily-price.types';

export interface NormalizedDailyPrice {
  tradingDate: string;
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

function toNumber(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function parseTsetmcDate(deven: number): Date {
  const value = String(deven);

  if (!/^\d{8}$/.test(value)) {
    throw new Error(`Invalid TSETMC date: ${deven}`);
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6));
  const day = Number(value.slice(6, 8));

  return new Date(Date.UTC(year, month - 1, day));
}
function normalizeTradingDate(value: number | string): string {
  const text = String(value);

  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
}

export function normalizeDailyPrice(raw: TsetmcRawDailyPrice): NormalizedDailyPrice {
  return {
    tradingDate: normalizeTradingDate(raw.dEven),

    openPrice: toNumber(raw.priceFirst),
    highPrice: toNumber(raw.priceMax),
    lowPrice: toNumber(raw.priceMin),

    closePrice: toNumber(raw.pClosing),
    lastPrice: toNumber(raw.pDrCotVal),
    previousClose: toNumber(raw.priceYesterday),

    volume: toNumber(raw.qTotTran5J),
    tradeCount: toNumber(raw.zTotTran),
    tradeValue: toNumber(raw.qTotCap)
  };
}
