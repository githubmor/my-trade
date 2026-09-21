import type { TsetmcRawDailyPrice } from '@/lib/raw/raw-daily-price.types';

interface TsetmcDailyPriceResponse {
  closingPriceDaily?: TsetmcRawDailyPrice[];
}

export function parseTsetmcDailyPrices(response: string): TsetmcRawDailyPrice[] {
  const data = JSON.parse(response) as TsetmcDailyPriceResponse;

  if (!Array.isArray(data.closingPriceDaily)) {
    throw new Error('Invalid TSETMC daily price response');
  }

  return data.closingPriceDaily;
}
