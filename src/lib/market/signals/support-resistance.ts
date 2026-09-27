import type { DailySignal } from './types';

const LEVEL_TOLERANCE = 0.01;

export function calculateSupportResistanceSignals(
  instrumentId: number,
  tradingDate: Date,
  close: number | null,
  low: number | null,
  high: number | null,
  previousClose: number | null,
  previousLow20: number | null,
  previousHigh20: number | null,
  previousPreviousLow20: number | null,
  previousPreviousHigh20: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const closeValue = close === null ? null : Number(close);
  const lowValue = low === null ? null : Number(low);
  const highValue = high === null ? null : Number(high);
  const previousCloseValue = previousClose === null ? null : Number(previousClose);

  const support = previousLow20 === null ? null : Number(previousLow20);
  const resistance = previousHigh20 === null ? null : Number(previousHigh20);

  const previousSupport = previousPreviousLow20 === null ? null : Number(previousPreviousLow20);

  const previousResistance = previousPreviousHigh20 === null ? null : Number(previousPreviousHigh20);

  const isFiniteValue = (value: number | null): value is number => value !== null && Number.isFinite(value);

  /*
   * Support / Resistance test
   *
   * A test means price reaches the historical level
   * but closes on the opposite side of the level.
   */
  if (isFiniteValue(lowValue) && isFiniteValue(closeValue) && isFiniteValue(support) && support > 0) {
    const supportTest = lowValue <= support * (1 + LEVEL_TOLERANCE) && closeValue > support;

    if (supportTest) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'SUPPORT_TEST',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: support,
        metadata: {
          period: 20,
          tolerance: LEVEL_TOLERANCE
        }
      });
    }
  }

  if (isFiniteValue(highValue) && isFiniteValue(closeValue) && isFiniteValue(resistance) && resistance > 0) {
    const resistanceTest = highValue >= resistance * (1 - LEVEL_TOLERANCE) && closeValue < resistance;

    if (resistanceTest) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'RESISTANCE_TEST',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: resistance,
        metadata: {
          period: 20,
          tolerance: LEVEL_TOLERANCE
        }
      });
    }
  }

  /*
   * Breakouts
   */
  if (isFiniteValue(closeValue) && isFiniteValue(resistance) && closeValue > resistance) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'RESISTANCE_BREAK',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: closeValue,
      metadata: {
        period: 20,
        level: resistance
      }
    });
  }

  if (isFiniteValue(closeValue) && isFiniteValue(support) && closeValue < support) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'SUPPORT_BREAK',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: closeValue,
      metadata: {
        period: 20,
        level: support
      }
    });
  }

  /*
   * Reclaims
   *
   * Previous session must have closed beyond the level,
   * while current session closes back across it.
   */
  if (
    isFiniteValue(previousCloseValue) &&
    isFiniteValue(closeValue) &&
    isFiniteValue(support) &&
    isFiniteValue(previousSupport) &&
    previousCloseValue < previousSupport &&
    closeValue >= support
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'SUPPORT_RECLAIM',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: closeValue,
      metadata: {
        period: 20,
        level: support
      }
    });
  }

  if (
    isFiniteValue(previousCloseValue) &&
    isFiniteValue(closeValue) &&
    isFiniteValue(resistance) &&
    isFiniteValue(previousResistance) &&
    previousCloseValue > previousResistance &&
    closeValue <= resistance
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'RESISTANCE_RECLAIM',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: closeValue,
      metadata: {
        period: 20,
        level: resistance
      }
    });
  }

  return signals;
}
