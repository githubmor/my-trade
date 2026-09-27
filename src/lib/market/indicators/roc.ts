import { DailyPriceRow } from '../daily-indicators.types';

export function calculateRoc(prices: DailyPriceRow[], period: number): Array<number | null> {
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

  if (tradingIndexes.length <= period) {
    return result;
  }

  for (let i = period; i < tradingIndexes.length; i++) {
    const current = tradingIndexes[i];
    const previous = tradingIndexes[i - period];

    const currentClose = current.price.close_price === null ? null : Number(current.price.close_price);

    const previousClose = previous.price.close_price === null ? null : Number(previous.price.close_price);

    if (
      currentClose === null ||
      previousClose === null ||
      !Number.isFinite(currentClose) ||
      !Number.isFinite(previousClose) ||
      previousClose === 0
    ) {
      continue;
    }

    const roc = ((currentClose - previousClose) / previousClose) * 100;

    if (Number.isFinite(roc)) {
      result[current.index] = roc;
    }
  }

  return result;
}
