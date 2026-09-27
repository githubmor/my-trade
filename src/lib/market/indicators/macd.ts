export function calculateEma(values: Array<number | null>, period: number): Array<number | null> {
  const result = Array<number | null>(values.length).fill(null);

  let sum = 0;
  let validCount = 0;
  let previousEma: number | null = null;

  const multiplier = 2 / (period + 1);

  for (let i = 0; i < values.length; i++) {
    const value = values[i];

    if (value === null || !Number.isFinite(value)) {
      continue;
    }

    if (previousEma === null) {
      sum += value;
      validCount++;

      if (validCount === period) {
        previousEma = sum / period;
        result[i] = previousEma;
      }

      continue;
    }

    previousEma = (value - previousEma) * multiplier + previousEma;

    result[i] = previousEma;
  }

  return result;
}

export function calculateMacd(
  prices: Array<number | null>,
  fastPeriod: number,
  slowPeriod: number,
  signalPeriod: number
): {
  macd: Array<number | null>;
  signal: Array<number | null>;
  histogram: Array<number | null>;
} {
  const emaFast = calculateEma(prices, fastPeriod);
  const emaSlow = calculateEma(prices, slowPeriod);

  const macd = Array<number | null>(prices.length).fill(null);

  for (let i = 0; i < prices.length; i++) {
    if (emaFast[i] !== null && emaSlow[i] !== null) {
      macd[i] = emaFast[i]! - emaSlow[i]!;
    }
  }

  const signal = calculateEma(macd, signalPeriod);

  const histogram = Array<number | null>(prices.length).fill(null);

  for (let i = 0; i < prices.length; i++) {
    if (macd[i] !== null && signal[i] !== null) {
      histogram[i] = macd[i]! - signal[i]!;
    }
  }

  return {
    macd,
    signal,
    histogram
  };
}
