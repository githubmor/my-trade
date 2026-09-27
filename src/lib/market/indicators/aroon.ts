import { DailyPriceRow } from '../daily-indicators.types';

export function calculateAroon(
  prices: DailyPriceRow[],
  period: number
): {
  up: Array<number | null>;
  down: Array<number | null>;
} {
  const up = Array<number | null>(prices.length).fill(null);
  const down = Array<number | null>(prices.length).fill(null);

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

    if (
      highs.some((value) => value === null || !Number.isFinite(value) || value <= 0) ||
      lows.some((value) => value === null || !Number.isFinite(value) || value <= 0)
    ) {
      continue;
    }

    const numericHighs = highs as number[];
    const numericLows = lows as number[];

    let highestIndex = 0;
    let lowestIndex = 0;

    for (let j = 1; j < period; j++) {
      /*
       * In case of equal highs/lows, the most recent
       * occurrence is used.
       */
      if (numericHighs[j] >= numericHighs[highestIndex]) {
        highestIndex = j;
      }

      if (numericLows[j] <= numericLows[lowestIndex]) {
        lowestIndex = j;
      }
    }

    const periodsSinceHighestHigh = period - 1 - highestIndex;

    const periodsSinceLowestLow = period - 1 - lowestIndex;

    const aroonUp = ((period - periodsSinceHighestHigh) / period) * 100;

    const aroonDown = ((period - periodsSinceLowestLow) / period) * 100;

    if (Number.isFinite(aroonUp) && Number.isFinite(aroonDown)) {
      const actualIndex = tradingIndexes[i].index;

      up[actualIndex] = aroonUp;
      down[actualIndex] = aroonDown;
    }
  }

  return {
    up,
    down
  };
}
