import { db } from '@/lib/db';

interface DailyPriceRow {
  trading_date: Date;

  open_price: number | null;
  high_price: number | null;
  low_price: number | null;
  close_price: number | null;
  previous_close: number | null;

  volume: number | null;
  trade_count: number | null;
}

function calculateRsi(prices: Array<number | null>, period: number): Array<number | null> {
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

function calculateEma(values: Array<number | null>, period: number): Array<number | null> {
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

function calculateBollingerBands(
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

function calculateAtr(prices: DailyPriceRow[], period: number): Array<number | null> {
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

    /**
     * The first valid trading session has no
     * previous trading close, so it cannot produce
     * a True Range based on previous close.
     */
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

  /**
   * Wilder ATR seed:
   *
   * ATR(14) = average of the first 14
   * valid True Range values.
   */
  let atr = trueRanges.slice(0, period).reduce((sum, item) => sum + item.trueRange, 0) / period;

  result[trueRanges[period - 1].index] = atr;

  /**
   * Wilder smoothing:
   *
   * ATR_t =
   * ((ATR_(t-1) * 13) + TR_t) / 14
   */
  for (let i = period; i < trueRanges.length; i++) {
    const trueRange = trueRanges[i].trueRange;

    atr = (atr * (period - 1) + trueRange) / period;

    result[trueRanges[i].index] = atr;
  }

  return result;
}

function calculateStochastic(
  prices: DailyPriceRow[],
  period: number,
  signalPeriod: number
): {
  k: Array<number | null>;
  d: Array<number | null>;
} {
  const k = Array<number | null>(prices.length).fill(null);
  const d = Array<number | null>(prices.length).fill(null);

  /**
   * Stochastic should be calculated only from
   * actual trading sessions.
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

  const validKValues: Array<{
    index: number;
    value: number;
  }> = [];

  for (let i = period - 1; i < tradingIndexes.length; i++) {
    const window = tradingIndexes.slice(i - period + 1, i + 1);

    const highs = window.map(({ price }) => (price.high_price === null ? null : Number(price.high_price)));

    const lows = window.map(({ price }) => (price.low_price === null ? null : Number(price.low_price)));

    const close =
      tradingIndexes[i].price.close_price === null ? null : Number(tradingIndexes[i].price.close_price);

    if (
      close === null ||
      !Number.isFinite(close) ||
      close <= 0 ||
      highs.some((value) => value === null || !Number.isFinite(value) || value <= 0) ||
      lows.some((value) => value === null || !Number.isFinite(value) || value <= 0)
    ) {
      continue;
    }

    const numericHighs = highs as number[];
    const numericLows = lows as number[];

    const highestHigh = Math.max(...numericHighs);
    const lowestLow = Math.min(...numericLows);

    if (
      !Number.isFinite(highestHigh) ||
      !Number.isFinite(lowestLow) ||
      highestHigh <= 0 ||
      lowestLow <= 0 ||
      highestHigh <= lowestLow
    ) {
      continue;
    }

    const stochasticK = ((close - lowestLow) / (highestHigh - lowestLow)) * 100;

    if (!Number.isFinite(stochasticK)) {
      continue;
    }

    const actualIndex = tradingIndexes[i].index;

    k[actualIndex] = stochasticK;

    validKValues.push({
      index: actualIndex,
      value: stochasticK
    });
  }

  /**
   * %D is a simple moving average of the last
   * 3 valid %K values.
   */
  for (let i = signalPeriod - 1; i < validKValues.length; i++) {
    const window = validKValues.slice(i - signalPeriod + 1, i + 1);

    const average = window.reduce((sum, item) => sum + item.value, 0) / signalPeriod;

    if (Number.isFinite(average)) {
      d[validKValues[i].index] = average;
    }
  }

  return {
    k,
    d
  };
}

function calculateAdx(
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

  const directionalData: Array<{
    index: number;
    trueRange: number;
    plusDm: number;
    minusDm: number;
  }> = [];

  /**
   * Calculate True Range and Directional Movement
   * between consecutive trading sessions.
   */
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

    /**
     * +DM is positive only when upward movement
     * is greater than downward movement.
     */
    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;

    /**
     * -DM is positive only when downward movement
     * is greater than upward movement.
     */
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

  /**
   * Wilder initial smoothing.
   *
   * The first smoothed values are the sum of
   * the first 14 TR / +DM / -DM values.
   */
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

  /**
   * First DI / DX value.
   */
  calculateDiAndDx(directionalData[period - 1].index);

  /**
   * Wilder smoothing for subsequent TR / DM values.
   */
  for (let i = period; i < directionalData.length; i++) {
    const current = directionalData[i];

    smoothedTrueRange = smoothedTrueRange - smoothedTrueRange / period + current.trueRange;

    smoothedPlusDm = smoothedPlusDm - smoothedPlusDm / period + current.plusDm;

    smoothedMinusDm = smoothedMinusDm - smoothedMinusDm / period + current.minusDm;

    calculateDiAndDx(current.index);
  }

  /**
   * ADX requires an initial average of the
   * first 14 DX values.
   */
  if (dxValues.length < period) {
    return {
      adx,
      plusDi,
      minusDi
    };
  }

  let currentAdx = dxValues.slice(0, period).reduce((sum, item) => sum + item.value, 0) / period;

  adx[dxValues[period - 1].index] = currentAdx;

  /**
   * Wilder smoothing for ADX.
   */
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

export async function calculateDailyIndicators(instrumentId: number) {
  const pricesResult = await db.query<DailyPriceRow>(
    `
        SELECT
          trading_date,
          open_price,
          high_price,
          low_price,
          close_price,
          previous_close,
          volume,
          trade_count
        FROM market.daily_prices
        WHERE instrument_id = $1
        ORDER BY trading_date;
      `,
    [instrumentId]
  );

  const prices = pricesResult.rows;

  if (prices.length === 0) {
    return {
      instrumentId,
      processed: 0
    };
  }

  const closePrices = prices.map((price) => (price.close_price === null ? null : Number(price.close_price)));

  /*
   * RSI 14
   */
  const rsi14 = calculateRsi(closePrices, 14);

  /*
   * MACD 12 / 26
   */
  const ema12 = calculateEma(closePrices, 12);

  const ema26 = calculateEma(closePrices, 26);

  const macd1226 = Array<number | null>(prices.length).fill(null);

  for (let i = 0; i < prices.length; i++) {
    if (ema12[i] !== null && ema26[i] !== null) {
      macd1226[i] = ema12[i]! - ema26[i]!;
    }
  }

  /*
   * MACD Signal 9
   */
  const macdSignal9 = calculateEma(macd1226, 9);

  /*
   * MACD Histogram
   */
  const macdHistogram = Array<number | null>(prices.length).fill(null);

  for (let i = 0; i < prices.length; i++) {
    if (macd1226[i] !== null && macdSignal9[i] !== null) {
      macdHistogram[i] = macd1226[i]! - macdSignal9[i]!;
    }
  }

  /*
   * Bollinger Bands 20
   */
  const bollinger = calculateBollingerBands(closePrices, 20);

  /*
   * ATR 14
   *
   * Only actual trading sessions are used.
   */
  const atr14 = calculateAtr(prices, 14);

  /*
   * Stochastic 14 / 3
   *
   * Only actual trading sessions are used.
   */
  const stochastic = calculateStochastic(prices, 14, 3);

  /*
   * ADX 14
   *
   * Only actual trading sessions are used.
   */
  const adxResult = calculateAdx(prices, 14);

  /*
   * Persist indicators
   */
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `
        DELETE FROM market.daily_indicators
        WHERE instrument_id = $1;
      `,
      [instrumentId]
    );

    for (let i = 0; i < prices.length; i++) {
      await client.query(
        `
          INSERT INTO market.daily_indicators (
            instrument_id,
            trading_date,

            rsi_14,

            macd_12_26,
            macd_signal_9,
            macd_histogram,

            bollinger_middle_20,
            bollinger_upper_20,
            bollinger_lower_20,

            atr_14,

            stochastic_k_14,
            stochastic_d_3,

            adx_14,
            plus_di_14,
            minus_di_14
          )
          VALUES (
            $1, $2,

            $3,

            $4, $5, $6,

            $7, $8, $9,

            $10,

            $11, $12,

            $13, $14, $15
          );
        `,
        [
          instrumentId,
          prices[i].trading_date,

          rsi14[i],

          macd1226[i],
          macdSignal9[i],
          macdHistogram[i],

          bollinger.middle[i],
          bollinger.upper[i],
          bollinger.lower[i],

          atr14[i],

          stochastic.k[i],
          stochastic.d[i],

          adxResult.adx[i],
          adxResult.plusDi[i],
          adxResult.minusDi[i]
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return {
    instrumentId,
    processed: prices.length
  };
}
