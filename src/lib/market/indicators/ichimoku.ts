import { DailyPriceRow } from '../daily-indicators.types';

export function calculateIchimoku(
  prices: DailyPriceRow[],
  conversionPeriod: number,
  basePeriod: number,
  spanPeriod: number
): {
  tenkan: Array<number | null>;
  kijun: Array<number | null>;
  senkouA: Array<number | null>;
  senkouB: Array<number | null>;
  chikou: Array<number | null>;
} {
  const tenkan = Array<number | null>(prices.length).fill(null);
  const kijun = Array<number | null>(prices.length).fill(null);
  const senkouA = Array<number | null>(prices.length).fill(null);
  const senkouB = Array<number | null>(prices.length).fill(null);
  const chikou = Array<number | null>(prices.length).fill(null);

  const tradingIndexes = prices
    .map((price, index) => ({
      price,
      index
    }))
    .filter(({ price }) => {
      const volume = Number(price.volume ?? 0);
      const tradeCount = Number(price.trade_count ?? 0);

      return volume > 0 || tradeCount > 0;
    });

  if (tradingIndexes.length === 0) {
    return {
      tenkan,
      kijun,
      senkouA,
      senkouB,
      chikou
    };
  }

  const midpoint = (window: typeof tradingIndexes): number | null => {
    if (window.length === 0) {
      return null;
    }

    const highs = window.map(({ price }) => (price.high_price === null ? null : Number(price.high_price)));

    const lows = window.map(({ price }) => (price.low_price === null ? null : Number(price.low_price)));

    if (
      highs.some((value) => value === null || !Number.isFinite(value) || value <= 0) ||
      lows.some((value) => value === null || !Number.isFinite(value) || value <= 0)
    ) {
      return null;
    }

    const highestHigh = Math.max(...(highs as number[]));

    const lowestLow = Math.min(...(lows as number[]));

    return (highestHigh + lowestLow) / 2;
  };

  for (let i = 0; i < tradingIndexes.length; i++) {
    const actualIndex = tradingIndexes[i].index;

    const close =
      tradingIndexes[i].price.close_price === null ? null : Number(tradingIndexes[i].price.close_price);

    if (close !== null && Number.isFinite(close) && close > 0) {
      chikou[actualIndex] = close;
    }

    if (i + 1 >= conversionPeriod) {
      const window = tradingIndexes.slice(i - conversionPeriod + 1, i + 1);

      tenkan[actualIndex] = midpoint(window);
    }

    if (i + 1 >= basePeriod) {
      const window = tradingIndexes.slice(i - basePeriod + 1, i + 1);

      kijun[actualIndex] = midpoint(window);
    }

    if (tenkan[actualIndex] !== null && kijun[actualIndex] !== null) {
      senkouA[actualIndex] = (tenkan[actualIndex]! + kijun[actualIndex]!) / 2;
    }

    if (i + 1 >= spanPeriod) {
      const window = tradingIndexes.slice(i - spanPeriod + 1, i + 1);

      senkouB[actualIndex] = midpoint(window);
    }
  }

  return {
    tenkan,
    kijun,
    senkouA,
    senkouB,
    chikou
  };
}
