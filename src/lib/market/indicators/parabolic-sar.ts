import { DailyPriceRow } from '../daily-indicators.types';

const INITIAL_AF = 0.02;
const AF_STEP = 0.02;
const MAX_AF = 0.2;

export function calculateParabolicSar(prices: DailyPriceRow[]): {
  sar: Array<number | null>;
  trend: Array<number | null>;
} {
  const sar = Array<number | null>(prices.length).fill(null);
  const trend = Array<number | null>(prices.length).fill(null);

  const tradingIndexes = prices
    .map((price, index) => ({
      price,
      index
    }))
    .filter(({ price }) => {
      const volume = Number(price.volume ?? 0);
      const tradeCount = Number(price.trade_count ?? 0);

      return volume > 0 || tradeCount > 0;
    })
    .filter(({ price }) => {
      const high = price.high_price === null ? null : Number(price.high_price);

      const low = price.low_price === null ? null : Number(price.low_price);

      return (
        high !== null && low !== null && Number.isFinite(high) && Number.isFinite(low) && high > 0 && low > 0
      );
    });

  if (tradingIndexes.length === 0) {
    return {
      sar,
      trend
    };
  }

  if (tradingIndexes.length === 1) {
    const first = tradingIndexes[0];

    const high = Number(first.price.high_price);
    const low = Number(first.price.low_price);

    sar[first.index] = low;
    trend[first.index] = 1;

    return {
      sar,
      trend
    };
  }

  const first = tradingIndexes[0];
  const second = tradingIndexes[1];

  const firstHigh = Number(first.price.high_price);
  const firstLow = Number(first.price.low_price);

  const secondHigh = Number(second.price.high_price);
  const secondLow = Number(second.price.low_price);

  const firstClose = first.price.close_price === null ? null : Number(first.price.close_price);

  const secondClose = second.price.close_price === null ? null : Number(second.price.close_price);

  if (
    firstClose === null ||
    secondClose === null ||
    !Number.isFinite(firstClose) ||
    !Number.isFinite(secondClose)
  ) {
    return {
      sar,
      trend
    };
  }

  let isBullish = secondClose >= firstClose;

  let currentSar: number;
  let extremePoint: number;
  let accelerationFactor = INITIAL_AF;

  if (isBullish) {
    currentSar = Math.min(firstLow, secondLow);

    extremePoint = Math.max(firstHigh, secondHigh);
  } else {
    currentSar = Math.max(firstHigh, secondHigh);

    extremePoint = Math.min(firstLow, secondLow);
  }

  sar[first.index] = currentSar;
  trend[first.index] = isBullish ? 1 : -1;

  for (let i = 1; i < tradingIndexes.length; i++) {
    const current = tradingIndexes[i];

    const high = Number(current.price.high_price);
    const low = Number(current.price.low_price);

    const previous = tradingIndexes[i - 1];

    const previousSar = sar[previous.index];

    if (previousSar === null || !Number.isFinite(previousSar)) {
      continue;
    }

    let nextSar = previousSar + accelerationFactor * (extremePoint - previousSar);

    if (isBullish) {
      const previousLow = Number(previous.price.low_price);

      nextSar = Math.min(nextSar, previousLow);

      if (i >= 2) {
        const twoPeriodsAgo = tradingIndexes[i - 2];

        const twoPeriodsAgoLow = Number(twoPeriodsAgo.price.low_price);

        nextSar = Math.min(nextSar, twoPeriodsAgoLow);
      }

      if (low < nextSar) {
        isBullish = false;

        nextSar = extremePoint;
        extremePoint = low;
        accelerationFactor = INITIAL_AF;
      } else if (high > extremePoint) {
        extremePoint = high;

        accelerationFactor = Math.min(accelerationFactor + AF_STEP, MAX_AF);
      }
    } else {
      const previousHigh = Number(previous.price.high_price);

      nextSar = Math.max(nextSar, previousHigh);

      if (i >= 2) {
        const twoPeriodsAgo = tradingIndexes[i - 2];

        const twoPeriodsAgoHigh = Number(twoPeriodsAgo.price.high_price);

        nextSar = Math.max(nextSar, twoPeriodsAgoHigh);
      }

      if (high > nextSar) {
        isBullish = true;

        nextSar = extremePoint;
        extremePoint = high;
        accelerationFactor = INITIAL_AF;
      } else if (low < extremePoint) {
        extremePoint = low;

        accelerationFactor = Math.min(accelerationFactor + AF_STEP, MAX_AF);
      }
    }

    const actualIndex = current.index;

    sar[actualIndex] = nextSar;
    trend[actualIndex] = isBullish ? 1 : -1;

    currentSar = nextSar;
  }

  return {
    sar,
    trend
  };
}
