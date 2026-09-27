import { DailyPriceRow } from '../daily-indicators.types';

export function calculateWilliamsR(prices: DailyPriceRow[], period: number): Array<number | null> {
  const result = Array<number | null>(prices.length).fill(null);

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

  for (let i = period - 1; i < tradingIndexes.length; i++) {
    const window = tradingIndexes.slice(i - period + 1, i + 1);

    const highs = window.map(({ price }) => (price.high_price === null ? null : Number(price.high_price)));

    const lows = window.map(({ price }) => (price.low_price === null ? null : Number(price.low_price)));

    const close =
      tradingIndexes[i].price.close_price === null ? null : Number(tradingIndexes[i].price.close_price);

    if (
      close === null ||
      !Number.isFinite(close) ||
      close <= 0 ||
      highs.some((value) => value === null || !Number.isFinite(value) || value <= 0) ||
      lows.some((value) => value === null || !Number.isFinite(value) || value <= 0)
    ) {
      continue;
    }

    const numericHighs = highs as number[];
    const numericLows = lows as number[];

    const highestHigh = Math.max(...numericHighs);
    const lowestLow = Math.min(...numericLows);

    if (
      !Number.isFinite(highestHigh) ||
      !Number.isFinite(lowestLow) ||
      highestHigh <= 0 ||
      lowestLow <= 0 ||
      highestHigh <= lowestLow
    ) {
      continue;
    }

    const williamsR = -100 * ((highestHigh - close) / (highestHigh - lowestLow));

    if (!Number.isFinite(williamsR)) {
      continue;
    }

    result[tradingIndexes[i].index] = williamsR;
  }

  return result;
}
