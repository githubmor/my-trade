import type { DailySignal } from './types';

export function calculatePriceActionSignals(
  instrumentId: number,
  tradingDate: Date,
  high: number | null,
  low: number | null,
  previousHigh20: number | null,
  previousLow20: number | null,
  previousHigh50: number | null,
  previousLow50: number | null,
  gapPercent: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const highValue = Number(high);
  const lowValue = Number(low);
  const high20 = Number(previousHigh20);
  const low20 = Number(previousLow20);
  const high50 = Number(previousHigh50);
  const low50 = Number(previousLow50);
  const gap = Number(gapPercent);

  if (
    high !== null &&
    previousHigh20 !== null &&
    Number.isFinite(highValue) &&
    Number.isFinite(high20) &&
    highValue > high20
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'NEW_HIGH_20',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: highValue,
      metadata: {
        period: 20
      }
    });
  }

  if (
    low !== null &&
    previousLow20 !== null &&
    Number.isFinite(lowValue) &&
    Number.isFinite(low20) &&
    lowValue < low20
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'NEW_LOW_20',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: lowValue,
      metadata: {
        period: 20
      }
    });
  }

  if (
    high !== null &&
    previousHigh50 !== null &&
    Number.isFinite(highValue) &&
    Number.isFinite(high50) &&
    highValue > high50
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'NEW_HIGH_50',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: highValue,
      metadata: {
        period: 50
      }
    });
  }

  if (
    low !== null &&
    previousLow50 !== null &&
    Number.isFinite(lowValue) &&
    Number.isFinite(low50) &&
    lowValue < low50
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'NEW_LOW_50',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: lowValue,
      metadata: {
        period: 50
      }
    });
  }

  if (gapPercent !== null && Number.isFinite(gap) && gap > 2) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'PRICE_GAP_UP',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: gap,
      metadata: {
        threshold: 2
      }
    });
  }

  if (gapPercent !== null && Number.isFinite(gap) && gap < -2) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'PRICE_GAP_DOWN',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: gap,
      metadata: {
        threshold: -2
      }
    });
  }

  return signals;
}
