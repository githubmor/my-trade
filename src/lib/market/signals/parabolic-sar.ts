import type { DailySignal } from './types';

export function calculateParabolicSarSignals(
  instrumentId: number,
  tradingDate: Date,
  parabolicSar: number | null,
  parabolicSarTrend: number | null,
  previousParabolicSarTrend: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  if (parabolicSarTrend === null) {
    return signals;
  }

  const trend = Number(parabolicSarTrend);
  const sar = parabolicSar === null ? null : Number(parabolicSar);

  if (!Number.isFinite(trend)) {
    return signals;
  }

  if (trend === 1) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'PARABOLIC_SAR_BULLISH',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: Number.isFinite(sar ?? NaN) ? sar : null,
      metadata: {}
    });
  }

  if (trend === -1) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'PARABOLIC_SAR_BEARISH',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: Number.isFinite(sar ?? NaN) ? sar : null,
      metadata: {}
    });
  }

  if (previousParabolicSarTrend !== null) {
    const previousTrend = Number(previousParabolicSarTrend);

    if (Number.isFinite(previousTrend) && previousTrend !== trend) {
      if (trend === 1) {
        signals.push({
          instrumentId,
          tradingDate,
          signalCode: 'PARABOLIC_SAR_BULLISH_REVERSAL',
          signalType: 'EVENT',
          signalDirection: 1,
          signalValue: Number.isFinite(sar ?? NaN) ? sar : null,
          metadata: {}
        });
      }

      if (trend === -1) {
        signals.push({
          instrumentId,
          tradingDate,
          signalCode: 'PARABOLIC_SAR_BEARISH_REVERSAL',
          signalType: 'EVENT',
          signalDirection: -1,
          signalValue: Number.isFinite(sar ?? NaN) ? sar : null,
          metadata: {}
        });
      }
    }
  }

  return signals;
}
