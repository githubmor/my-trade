export function calculateBollingerBands(
  prices: Array<number | null>,
  period: number
): {
  middle: Array<number | null>;
  upper: Array<number | null>;
  lower: Array<number | null>;
} {
  const middle = Array<number | null>(prices.length).fill(null);
  const upper = Array<number | null>(prices.length).fill(null);
  const lower = Array<number | null>(prices.length).fill(null);

  for (let i = period - 1; i < prices.length; i++) {
    const window = prices.slice(i - period + 1, i + 1);

    if (window.some((value) => value === null || !Number.isFinite(value))) {
      continue;
    }

    const numericWindow = window as number[];

    const average = numericWindow.reduce((sum, value) => sum + value, 0) / period;

    const variance = numericWindow.reduce((sum, value) => sum + Math.pow(value - average, 2), 0) / period;

    const standardDeviation = Math.sqrt(variance);

    middle[i] = average;
    upper[i] = average + 2 * standardDeviation;
    lower[i] = average - 2 * standardDeviation;
  }

  return {
    middle,
    upper,
    lower
  };
}
