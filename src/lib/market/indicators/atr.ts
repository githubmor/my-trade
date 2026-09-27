import { DailyPriceRow } from '../daily-indicators.types';

export function calculateAtr(prices: DailyPriceRow[], period: number): Array<number | null> {
  const result = Array<number | null>(prices.length).fill(null);

  /**
   * ATR should be calculated only from actual
   * trading sessions.
   *
   * A row is considered a trading session when
   * either volume or trade_count is greater than zero.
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

  const trueRanges: Array<{
    index: number;
    trueRange: number;
  }> = [];

  let previousClose: number | null = null;

  for (let i = 0; i < tradingIndexes.length; i++) {
    const { price, index } = tradingIndexes[i];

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
      high < low
    ) {
      continue;
    }

    if (previousClose === null || !Number.isFinite(previousClose) || previousClose <= 0) {
      previousClose = close;
      continue;
    }

    const trueRange = Math.max(high - low, Math.abs(high - previousClose), Math.abs(low - previousClose));

    if (!Number.isFinite(trueRange) || trueRange < 0) {
      previousClose = close;
      continue;
    }

    trueRanges.push({
      index,
      trueRange
    });

    previousClose = close;
  }

  if (trueRanges.length < period) {
    return result;
  }

  let atr = trueRanges.slice(0, period).reduce((sum, item) => sum + item.trueRange, 0) / period;

  result[trueRanges[period - 1].index] = atr;

  for (let i = period; i < trueRanges.length; i++) {
    const trueRange = trueRanges[i].trueRange;

    atr = (atr * (period - 1) + trueRange) / period;

    result[trueRanges[i].index] = atr;
  }

  return result;
}
