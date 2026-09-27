import type { DailySignal } from './types';

interface TrendSignalInput {
  tradingDate: Date;
  adx: number | null;
  plusDi: number | null;
  minusDi: number | null;
  aroonUp: number | null;
  aroonDown: number | null;
}

const ADX_STRONG_TREND_THRESHOLD = 25;

export function calculateTrendSignals(instrumentId: number, current: TrendSignalInput): DailySignal[] {
  const adx = Number(current.adx);
  const plusDi = Number(current.plusDi);
  const minusDi = Number(current.minusDi);
  const aroonUp = Number(current.aroonUp);
  const aroonDown = Number(current.aroonDown);

  const signals: DailySignal[] = [];

  const hasAdx = current.adx !== null && Number.isFinite(adx);

  const hasDirectionalMovement =
    current.plusDi !== null &&
    current.minusDi !== null &&
    Number.isFinite(plusDi) &&
    Number.isFinite(minusDi);

  if (hasAdx && adx > ADX_STRONG_TREND_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate: current.tradingDate,
      signalCode: 'ADX_STRONG_TREND',
      signalType: 'CONDITION',
      signalDirection: 0,
      signalValue: adx,
      metadata: {
        period: 14,
        threshold: ADX_STRONG_TREND_THRESHOLD,
        adx
      }
    });

    if (hasDirectionalMovement && plusDi > minusDi) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'ADX_BULLISH_TREND',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: adx,
        metadata: {
          period: 14,
          adx,
          plusDi,
          minusDi
        }
      });
    }

    if (hasDirectionalMovement && minusDi > plusDi) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'ADX_BEARISH_TREND',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: adx,
        metadata: {
          period: 14,
          adx,
          plusDi,
          minusDi
        }
      });
    }
  }

  if (
    current.aroonUp !== null &&
    current.aroonDown !== null &&
    Number.isFinite(aroonUp) &&
    Number.isFinite(aroonDown)
  ) {
    if (aroonUp > aroonDown) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'AROON_BULLISH_TREND',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: aroonUp,
        metadata: {
          period: 14,
          aroonUp,
          aroonDown
        }
      });
    }

    if (aroonDown > aroonUp) {
      signals.push({
        instrumentId,
        tradingDate: current.tradingDate,
        signalCode: 'AROON_BEARISH_TREND',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: aroonDown,
        metadata: {
          period: 14,
          aroonUp,
          aroonDown
        }
      });
    }
  }

  return signals;
}
