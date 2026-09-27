import { DailyPriceRow } from '../daily-indicators.types';

export function calculateObv(prices: DailyPriceRow[]): Array<number | null> {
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

  if (tradingIndexes.length === 0) {
    return result;
  }

  let obv = 0;

  for (let i = 0; i < tradingIndexes.length; i++) {
    const { price, index } = tradingIndexes[i];

    const close = price.close_price === null ? null : Number(price.close_price);

    const volume = Number(price.volume ?? 0);

    if (close === null || !Number.isFinite(close) || !Number.isFinite(volume) || volume < 0) {
      continue;
    }

    if (i > 0) {
      const previousPrice = tradingIndexes[i - 1].price;

      const previousClose = previousPrice.close_price === null ? null : Number(previousPrice.close_price);

      if (previousClose === null || !Number.isFinite(previousClose)) {
        continue;
      }

      if (close > previousClose) {
        obv += volume;
      } else if (close < previousClose) {
        obv -= volume;
      }
    }

    result[index] = obv;
  }

  return result;
}
