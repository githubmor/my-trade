import type { DailySignal } from './types';

function finite(value: number | null): number | null {
  if (value === null) {
    return null;
  }

  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? numericValue : null;
}

function pushSignal(
  signals: DailySignal[],
  instrumentId: number,
  tradingDate: Date,
  signalCode: string,
  direction: 1 | -1,
  signalValue: number | null,
  indicator: string,
  period: number
): void {
  signals.push({
    instrumentId,
    tradingDate,
    signalCode,
    signalType: 'EVENT',
    signalDirection: direction,
    signalValue,
    metadata: {
      indicator,
      period
    }
  });
}

export function calculateDivergenceSignals(
  instrumentId: number,
  tradingDate: Date,
  low: number | null,
  high: number | null,
  rsi: number | null,
  previousRsiMin20: number | null,
  previousRsiMax20: number | null,
  macdHistogram: number | null,
  previousMacdHistogramMin20: number | null,
  previousMacdHistogramMax20: number | null,
  obv: number | null,
  previousObvMin20: number | null,
  previousObvMax20: number | null,
  previousLow20: number | null,
  previousHigh20: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const lowValue = finite(low);
  const highValue = finite(high);

  const rsiValue = finite(rsi);
  const rsiMin = finite(previousRsiMin20);
  const rsiMax = finite(previousRsiMax20);

  const macdValue = finite(macdHistogram);
  const macdMin = finite(previousMacdHistogramMin20);
  const macdMax = finite(previousMacdHistogramMax20);

  const obvValue = finite(obv);
  const obvMin = finite(previousObvMin20);
  const obvMax = finite(previousObvMax20);

  const previousLow = finite(previousLow20);
  const previousHigh = finite(previousHigh20);

  /*
   * RSI bullish divergence
   *
   * Price makes a new 20-session low,
   * while RSI does not make a new 20-session low.
   */
  if (
    lowValue !== null &&
    previousLow !== null &&
    rsiValue !== null &&
    rsiMin !== null &&
    lowValue < previousLow &&
    rsiValue > rsiMin
  ) {
    pushSignal(signals, instrumentId, tradingDate, 'RSI_BULLISH_DIVERGENCE', 1, rsiValue, 'RSI', 20);
  }

  /*
   * RSI bearish divergence
   */
  if (
    highValue !== null &&
    previousHigh !== null &&
    rsiValue !== null &&
    rsiMax !== null &&
    highValue > previousHigh &&
    rsiValue < rsiMax
  ) {
    pushSignal(signals, instrumentId, tradingDate, 'RSI_BEARISH_DIVERGENCE', -1, rsiValue, 'RSI', 20);
  }

  /*
   * MACD histogram bullish divergence
   */
  if (
    lowValue !== null &&
    previousLow !== null &&
    macdValue !== null &&
    macdMin !== null &&
    lowValue < previousLow &&
    macdValue > macdMin
  ) {
    pushSignal(
      signals,
      instrumentId,
      tradingDate,
      'MACD_BULLISH_DIVERGENCE',
      1,
      macdValue,
      'MACD_HISTOGRAM',
      20
    );
  }

  /*
   * MACD histogram bearish divergence
   */
  if (
    highValue !== null &&
    previousHigh !== null &&
    macdValue !== null &&
    macdMax !== null &&
    highValue > previousHigh &&
    macdValue < macdMax
  ) {
    pushSignal(
      signals,
      instrumentId,
      tradingDate,
      'MACD_BEARISH_DIVERGENCE',
      -1,
      macdValue,
      'MACD_HISTOGRAM',
      20
    );
  }

  /*
   * OBV bullish divergence
   */
  if (
    lowValue !== null &&
    previousLow !== null &&
    obvValue !== null &&
    obvMin !== null &&
    lowValue < previousLow &&
    obvValue > obvMin
  ) {
    pushSignal(signals, instrumentId, tradingDate, 'OBV_BULLISH_DIVERGENCE', 1, obvValue, 'OBV', 20);
  }

  /*
   * OBV bearish divergence
   */
  if (
    highValue !== null &&
    previousHigh !== null &&
    obvValue !== null &&
    obvMax !== null &&
    highValue > previousHigh &&
    obvValue < obvMax
  ) {
    pushSignal(signals, instrumentId, tradingDate, 'OBV_BEARISH_DIVERGENCE', -1, obvValue, 'OBV', 20);
  }

  return signals;
}
