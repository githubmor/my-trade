import type { DailySignal } from './types';

interface BollingerSignalInput {
  tradingDate: Date;
  low: number | null;
  high: number | null;
  close: number | null;
  lower: number | null;
  upper: number | null;
}

export function calculateBollingerSignals(
  instrumentId: number,
  current: BollingerSignalInput,
  previous: BollingerSignalInput | null
): DailySignal[] {
  if (
    current.low === null ||
    current.high === null ||
    current.close === null ||
    current.lower === null ||
    current.upper === null
  ) {
    return [];
  }

  const low = Number(current.low);
  const high = Number(current.high);
  const close = Number(current.close);
  const lower = Number(current.lower);
  const upper = Number(current.upper);

  if (
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    !Number.isFinite(close) ||
    !Number.isFinite(lower) ||
    !Number.isFinite(upper)
  ) {
    return [];
  }

  const signals: DailySignal[] = [];

  if (low <= lower) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_TOUCH_BOLLINGER_LOWER',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: close,
      metadata: {
        period: 20,
        band: 'LOWER',
        low,
        close,
        lower
      }
    });
  }

  if (high >= upper) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_TOUCH_BOLLINGER_UPPER',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: close,
      metadata: {
        period: 20,
        band: 'UPPER',
        high,
        close,
        upper
      }
    });
  }

  if (previous === null) {
    return signals;
  }

  const previousClose = Number(previous.close);
  const previousLower = Number(previous.lower);
  const previousUpper = Number(previous.upper);

  if (
    previous.close === null ||
    previous.lower === null ||
    previous.upper === null ||
    !Number.isFinite(previousClose) ||
    !Number.isFinite(previousLower) ||
    !Number.isFinite(previousUpper)
  ) {
    return signals;
  }

  if (previousClose >= previousLower && close < lower) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_BOLLINGER_LOWER_CROSS',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: close,
      metadata: {
        period: 20,
        band: 'LOWER',
        previousClose,
        previousLower,
        close,
        lower
      }
    });
  }

  if (previousClose <= previousUpper && close > upper) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_BOLLINGER_UPPER_CROSS',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: close,
      metadata: {
        period: 20,
        band: 'UPPER',
        previousClose,
        previousUpper,
        close,
        upper
      }
    });
  }

  return signals;
}
