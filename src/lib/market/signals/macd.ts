import type { DailySignal } from './types';

interface MacdSignalInput {
  tradingDate: Date;
  macd: number | null;
  signal: number | null;
}

const MACD_FAST_PERIOD = 12;
const MACD_SLOW_PERIOD = 26;
const MACD_SIGNAL_PERIOD = 9;

export function calculateMacdSignals(
  instrumentId: number,
  current: MacdSignalInput,
  previous: MacdSignalInput | null
): DailySignal[] {
  if (
    current.macd === null ||
    current.signal === null ||
    !Number.isFinite(Number(current.macd)) ||
    !Number.isFinite(Number(current.signal))
  ) {
    return [];
  }

  if (
    previous === null ||
    previous.macd === null ||
    previous.signal === null ||
    !Number.isFinite(Number(previous.macd)) ||
    !Number.isFinite(Number(previous.signal))
  ) {
    return [];
  }

  const currentMacd = Number(current.macd);
  const currentSignal = Number(current.signal);
  const previousMacd = Number(previous.macd);
  const previousSignal = Number(previous.signal);

  const signals: DailySignal[] = [];

  if (previousMacd <= previousSignal && currentMacd > currentSignal) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'MACD_BULLISH_CROSS',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: currentMacd,
      metadata: {
        fastPeriod: MACD_FAST_PERIOD,
        slowPeriod: MACD_SLOW_PERIOD,
        signalPeriod: MACD_SIGNAL_PERIOD,
        macd: currentMacd,
        signal: currentSignal
      }
    });
  }

  if (previousMacd >= previousSignal && currentMacd < currentSignal) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'MACD_BEARISH_CROSS',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: currentMacd,
      metadata: {
        fastPeriod: MACD_FAST_PERIOD,
        slowPeriod: MACD_SLOW_PERIOD,
        signalPeriod: MACD_SIGNAL_PERIOD,
        macd: currentMacd,
        signal: currentSignal
      }
    });
  }

  return signals;
}
