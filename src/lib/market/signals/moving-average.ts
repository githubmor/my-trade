import type { DailySignal } from './types';

interface MovingAverageSignalInput {
  tradingDate: Date;
  close: number | null;
  sma5: number | null;
  sma20: number | null;
}

export function calculateMovingAverageSignals(
  instrumentId: number,
  current: MovingAverageSignalInput,
  previous: MovingAverageSignalInput | null
): DailySignal[] {
  const close = Number(current.close);
  const sma5 = Number(current.sma5);
  const sma20 = Number(current.sma20);

  if (
    current.close === null ||
    current.sma20 === null ||
    !Number.isFinite(close) ||
    !Number.isFinite(sma20)
  ) {
    return [];
  }

  const signals: DailySignal[] = [];

  // Persistent price/SMA20 conditions
  if (close > sma20) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_ABOVE_SMA20',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: close,
      metadata: {
        movingAverage: 'SMA20',
        close,
        sma20
      }
    });
  }

  if (close < sma20) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'PRICE_BELOW_SMA20',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: close,
      metadata: {
        movingAverage: 'SMA20',
        close,
        sma20
      }
    });
  }

  if (previous === null) {
    return signals;
  }

  const previousClose = Number(previous.close);
  const previousSma20 = Number(previous.sma20);

  // Price/SMA20 cross requires both days to have valid values.
  if (
    previous.close !== null &&
    previous.sma20 !== null &&
    Number.isFinite(previousClose) &&
    Number.isFinite(previousSma20)
  ) {
    if (previousClose <= previousSma20 && close > sma20) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'PRICE_SMA20_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: close,
        metadata: {
          movingAverage: 'SMA20',
          previousClose,
          previousSma20,
          close,
          sma20
        }
      });
    }

    if (previousClose >= previousSma20 && close < sma20) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'PRICE_SMA20_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: close,
        metadata: {
          movingAverage: 'SMA20',
          previousClose,
          previousSma20,
          close,
          sma20
        }
      });
    }
  }

  // SMA5/SMA20 cross
  if (
    current.sma5 !== null &&
    previous.sma5 !== null &&
    previous.sma20 !== null &&
    Number.isFinite(sma5) &&
    Number.isFinite(previousClose) &&
    Number.isFinite(previousSma20)
  ) {
    const previousSma5 = Number(previous.sma5);

    if (Number.isFinite(previousSma5) && previousSma5 <= previousSma20 && sma5 > sma20) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'SMA5_SMA20_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: sma5,
        metadata: {
          fastMovingAverage: 'SMA5',
          slowMovingAverage: 'SMA20',
          previousSma5,
          previousSma20,
          sma5,
          sma20
        }
      });
    }

    if (previousSma5 >= previousSma20 && sma5 < sma20) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'SMA5_SMA20_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: sma5,
        metadata: {
          fastMovingAverage: 'SMA5',
          slowMovingAverage: 'SMA20',
          previousSma5,
          previousSma20,
          sma5,
          sma20
        }
      });
    }
  }

  return signals;
}
