export function calculateRsi(prices: Array<number | null>, period: number): Array<number | null> {
  const result = Array<number | null>(prices.length).fill(null);

  let gainSum = 0;
  let lossSum = 0;
  let validChanges = 0;

  let avgGain: number | null = null;
  let avgLoss: number | null = null;

  for (let i = 1; i < prices.length; i++) {
    const current = prices[i];
    const previous = prices[i - 1];

    if (current === null || previous === null || !Number.isFinite(current) || !Number.isFinite(previous)) {
      continue;
    }

    const change = current - previous;
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    if (avgGain === null || avgLoss === null) {
      gainSum += gain;
      lossSum += loss;
      validChanges++;

      if (validChanges === period) {
        avgGain = gainSum / period;
        avgLoss = lossSum / period;

        if (avgLoss === 0) {
          result[i] = 100;
        } else {
          const rs = avgGain / avgLoss;
          result[i] = 100 - 100 / (1 + rs);
        }
      }

      continue;
    }

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i] = 100 - 100 / (1 + rs);
    }
  }

  return result;
}
