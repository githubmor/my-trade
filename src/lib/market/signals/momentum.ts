import type { DailySignal } from './types';

const STOCHASTIC_OVERSOLD_THRESHOLD = 20;
const STOCHASTIC_OVERBOUGHT_THRESHOLD = 80;

const CCI_OVERSOLD_THRESHOLD = -100;
const CCI_OVERBOUGHT_THRESHOLD = 100;

const WILLIAMS_R_OVERSOLD_THRESHOLD = -80;
const WILLIAMS_R_OVERBOUGHT_THRESHOLD = -20;

const MFI_OVERSOLD_THRESHOLD = 20;
const MFI_OVERBOUGHT_THRESHOLD = 80;

const ROC_ZERO_THRESHOLD = 0;

export function calculateMomentumSignals(
  instrumentId: number,
  tradingDate: Date,
  stochasticK14: number | null,
  stochasticD3: number | null,
  previousStochasticK14: number | null,
  previousStochasticD3: number | null,
  cci20: number | null,
  williamsR14: number | null,
  mfi14: number | null,
  roc14: number | null,
  previousRoc14: number | null
): DailySignal[] {
  const signals: DailySignal[] = [];

  const stochasticK = Number(stochasticK14);
  const stochasticD = Number(stochasticD3);
  const previousStochasticK = Number(previousStochasticK14);
  const previousStochasticD = Number(previousStochasticD3);

  const cci = Number(cci20);
  const williamsR = Number(williamsR14);
  const mfi = Number(mfi14);

  const roc = Number(roc14);
  const previousRoc = Number(previousRoc14);

  // Stochastic
  if (stochasticK14 !== null && Number.isFinite(stochasticK) && stochasticK < STOCHASTIC_OVERSOLD_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'STOCHASTIC_OVERSOLD',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: stochasticK,
      metadata: {
        kPeriod: 14,
        threshold: STOCHASTIC_OVERSOLD_THRESHOLD
      }
    });
  }

  if (
    stochasticK14 !== null &&
    Number.isFinite(stochasticK) &&
    stochasticK > STOCHASTIC_OVERBOUGHT_THRESHOLD
  ) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'STOCHASTIC_OVERBOUGHT',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: stochasticK,
      metadata: {
        kPeriod: 14,
        threshold: STOCHASTIC_OVERBOUGHT_THRESHOLD
      }
    });
  }

  if (
    previousStochasticK14 !== null &&
    previousStochasticD3 !== null &&
    stochasticK14 !== null &&
    stochasticD3 !== null &&
    Number.isFinite(previousStochasticK) &&
    Number.isFinite(previousStochasticD) &&
    Number.isFinite(stochasticK) &&
    Number.isFinite(stochasticD)
  ) {
    if (previousStochasticK <= previousStochasticD && stochasticK > stochasticD) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'STOCHASTIC_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: stochasticK,
        metadata: {
          kPeriod: 14,
          dPeriod: 3
        }
      });
    }

    if (previousStochasticK >= previousStochasticD && stochasticK < stochasticD) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'STOCHASTIC_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: stochasticK,
        metadata: {
          kPeriod: 14,
          dPeriod: 3
        }
      });
    }
  }

  // CCI
  if (cci20 !== null && Number.isFinite(cci) && cci < CCI_OVERSOLD_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'CCI_OVERSOLD',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: cci,
      metadata: {
        period: 20,
        threshold: CCI_OVERSOLD_THRESHOLD
      }
    });
  }

  if (cci20 !== null && Number.isFinite(cci) && cci > CCI_OVERBOUGHT_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'CCI_OVERBOUGHT',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: cci,
      metadata: {
        period: 20,
        threshold: CCI_OVERBOUGHT_THRESHOLD
      }
    });
  }

  // Williams %R
  if (williamsR14 !== null && Number.isFinite(williamsR) && williamsR < WILLIAMS_R_OVERSOLD_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'WILLIAMS_R_OVERSOLD',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: williamsR,
      metadata: {
        period: 14,
        threshold: WILLIAMS_R_OVERSOLD_THRESHOLD
      }
    });
  }

  if (williamsR14 !== null && Number.isFinite(williamsR) && williamsR > WILLIAMS_R_OVERBOUGHT_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'WILLIAMS_R_OVERBOUGHT',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: williamsR,
      metadata: {
        period: 14,
        threshold: WILLIAMS_R_OVERBOUGHT_THRESHOLD
      }
    });
  }

  // MFI
  if (mfi14 !== null && Number.isFinite(mfi) && mfi < MFI_OVERSOLD_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'MFI_OVERSOLD',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: mfi,
      metadata: {
        period: 14,
        threshold: MFI_OVERSOLD_THRESHOLD
      }
    });
  }

  if (mfi14 !== null && Number.isFinite(mfi) && mfi > MFI_OVERBOUGHT_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'MFI_OVERBOUGHT',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: mfi,
      metadata: {
        period: 14,
        threshold: MFI_OVERBOUGHT_THRESHOLD
      }
    });
  }

  // ROC
  if (roc14 !== null && Number.isFinite(roc) && roc > ROC_ZERO_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'ROC_BULLISH',
      signalType: 'CONDITION',
      signalDirection: 1,
      signalValue: roc,
      metadata: {
        period: 14,
        threshold: ROC_ZERO_THRESHOLD
      }
    });
  }

  if (roc14 !== null && Number.isFinite(roc) && roc < ROC_ZERO_THRESHOLD) {
    signals.push({
      instrumentId,
      tradingDate,
      signalCode: 'ROC_BEARISH',
      signalType: 'CONDITION',
      signalDirection: -1,
      signalValue: roc,
      metadata: {
        period: 14,
        threshold: ROC_ZERO_THRESHOLD
      }
    });
  }

  if (previousRoc14 !== null && roc14 !== null && Number.isFinite(previousRoc) && Number.isFinite(roc)) {
    if (previousRoc <= 0 && roc > 0) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ROC_BULLISH_CROSS',
        signalType: 'EVENT',
        signalDirection: 1,
        signalValue: roc,
        metadata: {
          period: 14,
          threshold: ROC_ZERO_THRESHOLD
        }
      });
    }

    if (previousRoc >= 0 && roc < 0) {
      signals.push({
        instrumentId,
        tradingDate,
        signalCode: 'ROC_BEARISH_CROSS',
        signalType: 'EVENT',
        signalDirection: -1,
        signalValue: roc,
        metadata: {
          period: 14,
          threshold: ROC_ZERO_THRESHOLD
        }
      });
    }
  }

  return signals;
}
