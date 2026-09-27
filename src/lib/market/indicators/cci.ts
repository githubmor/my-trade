import { DailyPriceRow } from '../daily-indicators.types';

export function calculateCci(prices: DailyPriceRow[], period: number): Array<number | null> {
  const result = Array<number | null>(prices.length).fill(null);

  /**
   * CCI should be calculated only from actual
   * trading sessions.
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

  const typicalPrices: Array<{
    index: number;
    value: number;
  }> = [];

  for (const { price, index } of tradingIndexes) {
    const high = price.high_price === null ? null : Number(price.high_price);

    const low = price.low_price === null ? null : Number(price.low_price);

    const close = price.close_price === null ? null : Number(price.close_price);

    if (
      high === null ||
      low === null ||
      close === null ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }

    const typicalPrice = (high + low + close) / 3;

    if (!Number.isFinite(typicalPrice)) {
      continue;
    }

    typicalPrices.push({
      index,
      value: typicalPrice
    });
  }

  for (let i = period - 1; i < typicalPrices.length; i++) {
    const window = typicalPrices.slice(i - period + 1, i + 1);

    const average = window.reduce((sum, item) => sum + item.value, 0) / period;

    const meanDeviation = window.reduce((sum, item) => sum + Math.abs(item.value - average), 0) / period;

    if (!Number.isFinite(average) || !Number.isFinite(meanDeviation)) {
      continue;
    }

    /**
     * When all Typical Prices in the window
     * are equal, CCI is undefined.
     */
    if (meanDeviation === 0) {
      continue;
    }

    const cci = (typicalPrices[i].value - average) / (0.015 * meanDeviation);

    if (Number.isFinite(cci)) {
      result[typicalPrices[i].index] = cci;
    }
  }

  return result;
}
