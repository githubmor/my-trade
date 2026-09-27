import type { DailySignal } from './types';

const RSI_PERIOD = 14;
const RSI_OVERSOLD_THRESHOLD = 30;
const RSI_OVERBOUGHT_THRESHOLD = 70;

export function calculateRsiSignals(
  instrumentId: number,
  tradingDate: Date,
  rsi14: number | null
): DailySignal[] {
  const rsiValue = Number(rsi14);

  if (rsi14 === null || !Number.isFinite(rsiValue)) {
    return [];
  }

  const signals: DailySignal[] = [];

  if (rsiValue < RSI_OVERSOLD_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'RSI_OVERSOLD',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: rsiValue,
      metadata: {
        period: RSI_PERIOD,
        threshold: RSI_OVERSOLD_THRESHOLD
      }
    });
  }

  if (rsiValue > RSI_OVERBOUGHT_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'RSI_OVERBOUGHT',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: rsiValue,
      metadata: {
        period: RSI_PERIOD,
        threshold: RSI_OVERBOUGHT_THRESHOLD
      }
    });
  }

  return signals;
}
