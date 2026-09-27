import type { DailySignal } from './types';

interface Candle {
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
}

function toFinite(value: number | null): number | null {
  if (value === null) {
    return null;
  }

  const numericValue = Number(value);

  return Number.isFinite(numericValue) ? numericValue : null;
}

function isValidCandle(candle: Candle): boolean {
  const open = toFinite(candle.open);
  const high = toFinite(candle.high);
  const low = toFinite(candle.low);
  const close = toFinite(candle.close);

  return open !== null && high !== null && low !== null && close !== null && high >= low;
}

function body(candle: Candle): number {
  return Math.abs(Number(candle.close) - Number(candle.open));
}

function range(candle: Candle): number {
  return Number(candle.high) - Number(candle.low);
}

function isBullish(candle: Candle): boolean {
  return Number(candle.close) > Number(candle.open);
}

function isBearish(candle: Candle): boolean {
  return Number(candle.close) < Number(candle.open);
}

function addSignal(
  signals: DailySignal[],
  instrumentId: number,
  tradingDate: Date,
  signalCode: string,
  direction: -1 | 0 | 1,
  value: number | null = null
): void {
  signals.push({
    instrumentId,
    tradingDate,
    signalCode,
    signalType: 'EVENT',
    signalDirection: direction,
    signalValue: value,
    metadata: {}
  });
}

export function calculateCandlestickSignals(
  instrumentId: number,
  tradingDate: Date,
  current: Candle,
  previous: Candle | null,
  previous2: Candle | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  if (!isValidCandle(current)) {
    return signals;
  }

  const currentOpen = Number(current.open);
  const currentHigh = Number(current.high);
  const currentLow = Number(current.low);
  const currentClose = Number(current.close);

  const currentBody = body(current);
  const currentRange = range(current);

  /*
   * Doji
   */
  if (currentRange > 0 && currentBody <= currentRange * 0.1) {
    addSignal(signals, instrumentId, tradingDate, 'DOJI', 0, currentClose);
  }

  /*
   * Hammer
   */
  if (currentRange > 0) {
    const upperShadow = currentHigh - Math.max(currentOpen, currentClose);

    const lowerShadow = Math.min(currentOpen, currentClose) - currentLow;

    if (
      lowerShadow >= currentBody * 2 &&
      upperShadow <= currentBody &&
      Math.max(currentOpen, currentClose) >= currentLow + currentRange * 0.5
    ) {
      addSignal(signals, instrumentId, tradingDate, 'HAMMER', 1, currentClose);
    }

    /*
     * Shooting Star
     */
    if (
      upperShadow >= currentBody * 2 &&
      lowerShadow <= currentBody &&
      Math.min(currentOpen, currentClose) <= currentLow + currentRange * 0.5
    ) {
      addSignal(signals, instrumentId, tradingDate, 'SHOOTING_STAR', -1, currentClose);
    }
  }

  if (previous && isValidCandle(previous)) {
    const previousOpen = Number(previous.open);
    const previousClose = Number(previous.close);

    /*
     * Bullish Engulfing
     */
    if (
      isBearish(previous) &&
      isBullish(current) &&
      currentOpen <= previousClose &&
      currentClose >= previousOpen &&
      currentBody >= body(previous)
    ) {
      addSignal(signals, instrumentId, tradingDate, 'BULLISH_ENGULFING', 1, currentClose);
    }

    /*
     * Bearish Engulfing
     */
    if (
      isBullish(previous) &&
      isBearish(current) &&
      currentOpen >= previousClose &&
      currentClose <= previousOpen &&
      currentBody >= body(previous)
    ) {
      addSignal(signals, instrumentId, tradingDate, 'BEARISH_ENGULFING', -1, currentClose);
    }

    /*
     * Inside Bar
     */
    if (currentHigh < Number(previous.high) && currentLow > Number(previous.low)) {
      addSignal(signals, instrumentId, tradingDate, 'INSIDE_BAR', 0, currentClose);
    }

    /*
     * Bullish Marubozu
     */
    if (isBullish(current) && currentRange > 0 && currentBody / currentRange >= 0.9) {
      addSignal(signals, instrumentId, tradingDate, 'BULLISH_MARUBOZU', 1, currentClose);
    }

    /*
     * Bearish Marubozu
     */
    if (isBearish(current) && currentRange > 0 && currentBody / currentRange >= 0.9) {
      addSignal(signals, instrumentId, tradingDate, 'BEARISH_MARUBOZU', -1, currentClose);
    }
  }

  /*
   * Three-candle patterns
   */
  if (previous2 && previous && isValidCandle(previous2) && isValidCandle(previous)) {
    const previous2Open = Number(previous2.open);
    const previous2Close = Number(previous2.close);

    const previousBody = body(previous);
    const previousRange = range(previous);

    const previous2Body = body(previous2);

    /*
     * Morning Star
     */
    if (
      isBearish(previous2) &&
      previous2Body > 0 &&
      previousBody <= previousRange * 0.3 &&
      isBullish(current) &&
      currentClose > (previous2Open + previous2Close) / 2
    ) {
      addSignal(signals, instrumentId, tradingDate, 'MORNING_STAR', 1, currentClose);
    }

    /*
     * Evening Star
     */
    if (
      isBullish(previous2) &&
      previous2Body > 0 &&
      previousBody <= previousRange * 0.3 &&
      isBearish(current) &&
      currentClose < (previous2Open + previous2Close) / 2
    ) {
      addSignal(signals, instrumentId, tradingDate, 'EVENING_STAR', -1, currentClose);
    }
  }

  return signals;
}
