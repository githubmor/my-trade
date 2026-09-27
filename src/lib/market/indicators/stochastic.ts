import { DailyPriceRow } from '../daily-indicators.types';

export function calculateStochastic(
  prices: DailyPriceRow[],
  period: number,
  signalPeriod: number
): {
  k: Array<number | null>;
  d: Array<number | null>;
} {
  const k = Array<number | null>(prices.length).fill(null);
  const d = Array<number | null>(prices.length).fill(null);

  /**
   * Stochastic should be calculated only from
   * actual trading sessions.
   */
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

  const validKValues: Array<{
    index: number;
    value: number;
  }> = [];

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

    const stochasticK = ((close - lowestLow) / (highestHigh - lowestLow)) * 100;

    if (!Number.isFinite(stochasticK)) {
      continue;
    }

    const actualIndex = tradingIndexes[i].index;

    k[actualIndex] = stochasticK;

    validKValues.push({
      index: actualIndex,
      value: stochasticK
    });
  }

  /**
   * %D is a simple moving average of the last
   * 3 valid %K values.
   */
  for (let i = signalPeriod - 1; i < validKValues.length; i++) {
    const window = validKValues.slice(i - signalPeriod + 1, i + 1);

    const average = window.reduce((sum, item) => sum + item.value, 0) / signalPeriod;

    if (Number.isFinite(average)) {
      d[validKValues[i].index] = average;
    }
  }

  return {
    k,
    d
  };
}
