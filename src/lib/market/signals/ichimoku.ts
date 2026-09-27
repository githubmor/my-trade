import type { DailySignal } from './types';

export function calculateIchimokuSignals(
  instrumentId: number,
  tradingDate: Date,
  close: number | null,
  tenkan: number | null,
  kijun: number | null,
  senkouA: number | null,
  senkouB: number | null,
  previousTenkan: number | null,
  previousKijun: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const closeValue = Number(close);
  const tenkanValue = Number(tenkan);
  const kijunValue = Number(kijun);
  const senkouAValue = Number(senkouA);
  const senkouBValue = Number(senkouB);

  const previousTenkanValue = Number(previousTenkan);
  const previousKijunValue = Number(previousKijun);

  if (
    close !== null &&
    senkouA !== null &&
    senkouB !== null &&
    Number.isFinite(closeValue) &&
    Number.isFinite(senkouAValue) &&
    Number.isFinite(senkouBValue)
  ) {
    if (closeValue > Math.max(senkouAValue, senkouBValue)) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_PRICE_ABOVE_CLOUD',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: closeValue,
        metadata: {}
      });
    }

    if (closeValue < Math.min(senkouAValue, senkouBValue)) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_PRICE_BELOW_CLOUD',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: closeValue,
        metadata: {}
      });
    }
  }

  if (tenkan !== null && kijun !== null && Number.isFinite(tenkanValue) && Number.isFinite(kijunValue)) {
    if (tenkanValue > kijunValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_TENKAN_ABOVE_KIJUN',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: tenkanValue,
        metadata: {}
      });
    }

    if (tenkanValue < kijunValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_TENKAN_BELOW_KIJUN',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: tenkanValue,
        metadata: {}
      });
    }
  }

  if (
    previousTenkan !== null &&
    previousKijun !== null &&
    tenkan !== null &&
    kijun !== null &&
    Number.isFinite(previousTenkanValue) &&
    Number.isFinite(previousKijunValue) &&
    Number.isFinite(tenkanValue) &&
    Number.isFinite(kijunValue)
  ) {
    if (previousTenkanValue <= previousKijunValue && tenkanValue > kijunValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_TENKAN_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: tenkanValue,
        metadata: {}
      });
    }

    if (previousTenkanValue >= previousKijunValue && tenkanValue < kijunValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_TENKAN_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: tenkanValue,
        metadata: {}
      });
    }
  }

  if (
    senkouA !== null &&
    senkouB !== null &&
    Number.isFinite(senkouAValue) &&
    Number.isFinite(senkouBValue)
  ) {
    if (senkouAValue > senkouBValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_BULLISH_CLOUD',
        signalType: 'CONDITION',
        signalDirection: 1,
        signalValue: senkouAValue - senkouBValue,
        metadata: {}
      });
    }

    if (senkouAValue < senkouBValue) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ICHIMOKU_BEARISH_CLOUD',
        signalType: 'CONDITION',
        signalDirection: -1,
        signalValue: senkouAValue - senkouBValue,
        metadata: {}
      });
    }
  }

  return signals;
}
