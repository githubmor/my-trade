import { DailyPriceRow } from '../daily-indicators.types';

export function calculateAdx(
  prices: DailyPriceRow[],
  period: number
): {
  adx: Array<number | null>;
  plusDi: Array<number | null>;
  minusDi: Array<number | null>;
} {
  const adx = Array<number | null>(prices.length).fill(null);
  const plusDi = Array<number | null>(prices.length).fill(null);
  const minusDi = Array<number | null>(prices.length).fill(null);

  /**
   * ADX should be calculated only from actual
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

  const directionalData: Array<{
    index: number;
    trueRange: number;
    plusDm: number;
    minusDm: number;
  }> = [];

  for (let i = 1; i < tradingIndexes.length; i++) {
    const previous = tradingIndexes[i - 1];
    const current = tradingIndexes[i];

    const previousHigh = Number(previous.price.high_price);
    const previousLow = Number(previous.price.low_price);
    const previousClose = Number(previous.price.close_price);

    const high = Number(current.price.high_price);
    const low = Number(current.price.low_price);
    const close = Number(current.price.close_price);

    if (
      !Number.isFinite(previousHigh) ||
      !Number.isFinite(previousLow) ||
      !Number.isFinite(previousClose) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      previousHigh <= 0 ||
      previousLow <= 0 ||
      previousClose <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0 ||
      high < low
    ) {
      continue;
    }

    const upMove = high - previousHigh;
    const downMove = previousLow - low;

    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;

    const minusDm = downMove > upMove && downMove > 0 ? downMove : 0;

    const trueRange = Math.max(high - low, Math.abs(high - previousClose), Math.abs(low - previousClose));

    if (!Number.isFinite(trueRange) || trueRange < 0) {
      continue;
    }

    directionalData.push({
      index: current.index,
      trueRange,
      plusDm,
      minusDm
    });
  }

  if (directionalData.length < period) {
    return {
      adx,
      plusDi,
      minusDi
    };
  }

  let smoothedTrueRange = directionalData.slice(0, period).reduce((sum, item) => sum + item.trueRange, 0);

  let smoothedPlusDm = directionalData.slice(0, period).reduce((sum, item) => sum + item.plusDm, 0);

  let smoothedMinusDm = directionalData.slice(0, period).reduce((sum, item) => sum + item.minusDm, 0);

  const dxValues: Array<{
    index: number;
    value: number;
  }> = [];

  const calculateDiAndDx = (index: number) => {
    if (smoothedTrueRange <= 0) {
      return;
    }

    const currentPlusDi = (smoothedPlusDm / smoothedTrueRange) * 100;

    const currentMinusDi = (smoothedMinusDm / smoothedTrueRange) * 100;

    plusDi[index] = currentPlusDi;
    minusDi[index] = currentMinusDi;

    const denominator = currentPlusDi + currentMinusDi;

    if (denominator <= 0) {
      return;
    }

    const dx = (Math.abs(currentPlusDi - currentMinusDi) / denominator) * 100;

    if (Number.isFinite(dx)) {
      dxValues.push({
        index,
        value: dx
      });
    }
  };

  calculateDiAndDx(directionalData[period - 1].index);

  for (let i = period; i < directionalData.length; i++) {
    const current = directionalData[i];

    smoothedTrueRange = smoothedTrueRange - smoothedTrueRange / period + current.trueRange;

    smoothedPlusDm = smoothedPlusDm - smoothedPlusDm / period + current.plusDm;

    smoothedMinusDm = smoothedMinusDm - smoothedMinusDm / period + current.minusDm;

    calculateDiAndDx(current.index);
  }

  if (dxValues.length < period) {
    return {
      adx,
      plusDi,
      minusDi
    };
  }

  let currentAdx = dxValues.slice(0, period).reduce((sum, item) => sum + item.value, 0) / period;

  adx[dxValues[period - 1].index] = currentAdx;

  for (let i = period; i < dxValues.length; i++) {
    currentAdx = (currentAdx * (period - 1) + dxValues[i].value) / period;

    adx[dxValues[i].index] = currentAdx;
  }

  return {
    adx,
    plusDi,
    minusDi
  };
}
