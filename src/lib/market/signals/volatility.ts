import type { DailySignal } from './types';

export function calculateVolatilitySignals(
  instrumentId: number,
  tradingDate: Date,
  atr: number | null,
  previousAtr: number | null,
  previousAtr20Average: number | null,
  volatility20: number | null,
  previousVolatility20: number | null,
  previousVolatility20Average: number | null,
  intradayRangePercent: number | null,
  previousIntradayRange20Average: number | null,
  previousVolatilityHigh: boolean,
  previousVolatilityLow: boolean
): DailySignal[] {
  const signals: DailySignal[] = [];

  const atrValue = atr === null ? null : Number(atr);
  const previousAtrValue = previousAtr === null ? null : Number(previousAtr);
  const atrAverage = previousAtr20Average === null ? null : Number(previousAtr20Average);

  const volatilityValue = volatility20 === null ? null : Number(volatility20);
  const previousVolatilityValue = previousVolatility20 === null ? null : Number(previousVolatility20);
  const volatilityAverage = previousVolatility20Average === null ? null : Number(previousVolatility20Average);

  const rangeValue = intradayRangePercent === null ? null : Number(intradayRangePercent);

  const rangeAverage =
    previousIntradayRange20Average === null ? null : Number(previousIntradayRange20Average);

  const isFiniteValue = (value: number | null): value is number => value !== null && Number.isFinite(value);

  /*
   * ATR
   */
  if (isFiniteValue(atrValue) && isFiniteValue(previousAtrValue)) {
    if (atrValue > previousAtrValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ATR_RISING',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: atrValue,
        metadata: {}
      });
    }

    if (atrValue < previousAtrValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ATR_FALLING',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: atrValue,
        metadata: {}
      });
    }
  }

  if (isFiniteValue(atrValue) && isFiniteValue(atrAverage)) {
    if (atrValue > atrAverage * 1.2) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ATR_HIGH',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: atrValue / atrAverage,
        metadata: {
          threshold: 1.2
        }
      });
    }

    if (atrValue < atrAverage * 0.8) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ATR_LOW',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: atrValue / atrAverage,
        metadata: {
          threshold: 0.8
        }
      });
    }
  }

  /*
   * Historical volatility
   */
  let volatilityHigh = false;
  let volatilityLow = false;

  if (isFiniteValue(volatilityValue) && isFiniteValue(volatilityAverage)) {
    volatilityHigh = volatilityValue > volatilityAverage * 1.2;

    volatilityLow = volatilityValue < volatilityAverage * 0.8;

    if (volatilityHigh) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'VOLATILITY_HIGH',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: volatilityValue / volatilityAverage,
        metadata: {
          threshold: 1.2
        }
      });
    }

    if (volatilityLow) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'VOLATILITY_LOW',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: volatilityValue / volatilityAverage,
        metadata: {
          threshold: 0.8
        }
      });
    }
  }

  if (isFiniteValue(volatilityValue) && isFiniteValue(previousVolatilityValue)) {
    if (volatilityValue > previousVolatilityValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'VOLATILITY_RISING',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: volatilityValue,
        metadata: {}
      });
    }

    if (volatilityValue < previousVolatilityValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'VOLATILITY_FALLING',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: volatilityValue,
        metadata: {}
      });
    }
  }

  /*
   * Volatility expansion / contraction events
   */
  if (volatilityHigh && !previousVolatilityHigh) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLATILITY_EXPANSION',
      signalType: 'EVENT',
      signalDirection: 1,
      signalValue: volatilityValue,
      metadata: {
        threshold: 1.2
      }
    });
  }

  if (volatilityLow && !previousVolatilityLow) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLATILITY_CONTRACTION',
      signalType: 'EVENT',
      signalDirection: -1,
      signalValue: volatilityValue,
      metadata: {
        threshold: 0.8
      }
    });
  }

  /*
   * Intraday range
   */
  if (isFiniteValue(rangeValue) && isFiniteValue(rangeAverage)) {
    if (rangeValue > rangeAverage * 1.5) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'WIDE_RANGE_DAY',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: rangeValue / rangeAverage,
        metadata: {
          threshold: 1.5
        }
      });
    }

    if (rangeValue < rangeAverage * 0.5) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'NARROW_RANGE_DAY',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: rangeValue / rangeAverage,
        metadata: {
          threshold: 0.5
        }
      });
    }
  }

  return signals;
}
