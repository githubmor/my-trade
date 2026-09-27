import type { DailySignal } from './types';

const VOLUME_SPIKE_THRESHOLD = 1.5;
const VOLUME_DRY_UP_THRESHOLD = 0.5;

const TRADE_VALUE_SPIKE_THRESHOLD = 100;
const TRADE_VALUE_DROP_THRESHOLD = -50;

export function calculateVolumeSignals(
  instrumentId: number,
  tradingDate: Date,
  volumeRatio5: number | null,
  volumeRatio20: number | null,
  tradeValueChangePercent: number | null,
  obv: number | null,
  previousObv: number | null,
  previousPreviousObv: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const volumeRatio5Value = Number(volumeRatio5);
  const volumeRatio20Value = Number(volumeRatio20);
  const tradeValueChangePercentValue = Number(tradeValueChangePercent);
  const obvValue = Number(obv);
  const previousObvValue = Number(previousObv);
  const previousPreviousObvValue = Number(previousPreviousObv);

  // Volume Ratio 5
  if (
    volumeRatio5 !== null &&
    Number.isFinite(volumeRatio5Value) &&
    volumeRatio5Value > VOLUME_SPIKE_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLUME_SPIKE_5',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: volumeRatio5Value,
      metadata: {
        period: 5,
        threshold: VOLUME_SPIKE_THRESHOLD
      }
    });
  }

  if (
    volumeRatio5 !== null &&
    Number.isFinite(volumeRatio5Value) &&
    volumeRatio5Value < VOLUME_DRY_UP_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLUME_DRY_UP_5',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: volumeRatio5Value,
      metadata: {
        period: 5,
        threshold: VOLUME_DRY_UP_THRESHOLD
      }
    });
  }

  // Volume Ratio 20
  if (
    volumeRatio20 !== null &&
    Number.isFinite(volumeRatio20Value) &&
    volumeRatio20Value > VOLUME_SPIKE_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLUME_SPIKE_20',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: volumeRatio20Value,
      metadata: {
        period: 20,
        threshold: VOLUME_SPIKE_THRESHOLD
      }
    });
  }

  if (
    volumeRatio20 !== null &&
    Number.isFinite(volumeRatio20Value) &&
    volumeRatio20Value < VOLUME_DRY_UP_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'VOLUME_DRY_UP_20',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: volumeRatio20Value,
      metadata: {
        period: 20,
        threshold: VOLUME_DRY_UP_THRESHOLD
      }
    });
  }

  // Trade Value
  if (
    tradeValueChangePercent !== null &&
    Number.isFinite(tradeValueChangePercentValue) &&
    tradeValueChangePercentValue > TRADE_VALUE_SPIKE_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'TRADE_VALUE_SPIKE',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: tradeValueChangePercentValue,
      metadata: {
        threshold: TRADE_VALUE_SPIKE_THRESHOLD
      }
    });
  }

  if (
    tradeValueChangePercent !== null &&
    Number.isFinite(tradeValueChangePercentValue) &&
    tradeValueChangePercentValue < TRADE_VALUE_DROP_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'TRADE_VALUE_DROP',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: tradeValueChangePercentValue,
      metadata: {
        threshold: TRADE_VALUE_DROP_THRESHOLD
      }
    });
  }

  // OBV
  if (
    previousObv !== null &&
    obv !== null &&
    Number.isFinite(previousObvValue) &&
    Number.isFinite(obvValue)
  ) {
    if (obvValue > previousObvValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'OBV_BULLISH',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: obvValue,
        metadata: {}
      });
    }

    if (obvValue < previousObvValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'OBV_BEARISH',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: obvValue,
        metadata: {}
      });
    }
  }

  // OBV direction change
  if (
    previousPreviousObv !== null &&
    previousObv !== null &&
    obv !== null &&
    Number.isFinite(previousPreviousObvValue) &&
    Number.isFinite(previousObvValue) &&
    Number.isFinite(obvValue)
  ) {
    const previousDirection =
      previousObvValue > previousPreviousObvValue ? 1 : previousObvValue < previousPreviousObvValue ? -1 : 0;

    const currentDirection = obvValue > previousObvValue ? 1 : obvValue < previousObvValue ? -1 : 0;

    if (previousDirection <= 0 && currentDirection > 0) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'OBV_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: obvValue,
        metadata: {}
      });
    }

    if (previousDirection >= 0 && currentDirection < 0) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'OBV_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: obvValue,
        metadata: {}
      });
    }
  }

  return signals;
}
