import { DailyPriceRow } from '../daily-indicators.types';

export function calculateMfi(prices: DailyPriceRow[], period: number): Array<number | null> {
  const result = Array<number | null>(prices.length).fill(null);

  const tradingIndexes = prices
    .map((price, index) => ({
      price,
      index
    }))
    .filter(({ price }) => {
      const volume = Number(price.volume ?? 0);
      const tradeCount = Number(price.trade_count ?? 0);

      return volume > 0 || tradeCount > 0;
    });

  const moneyFlowData: Array<{
    index: number;
    typicalPrice: number;
    rawMoneyFlow: number;
  }> = [];

  for (const { price, index } of tradingIndexes) {
    const high = price.high_price === null ? null : Number(price.high_price);

    const low = price.low_price === null ? null : Number(price.low_price);

    const close = price.close_price === null ? null : Number(price.close_price);

    const volume = Number(price.volume ?? 0);

    if (
      high === null ||
      low === null ||
      close === null ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      !Number.isFinite(volume) ||
      high <= 0 ||
      low <= 0 ||
      close <= 0 ||
      volume < 0
    ) {
      continue;
    }

    const typicalPrice = (high + low + close) / 3;

    const rawMoneyFlow = typicalPrice * volume;

    if (!Number.isFinite(typicalPrice) || !Number.isFinite(rawMoneyFlow)) {
      continue;
    }

    moneyFlowData.push({
      index,
      typicalPrice,
      rawMoneyFlow
    });
  }

  /**
   * MFI needs the direction of money flow.
   *
   * Positive money flow:
   * current Typical Price > previous Typical Price
   *
   * Negative money flow:
   * current Typical Price < previous Typical Price
   *
   * Equal Typical Prices contribute to neither side.
   */
  const directionalMoneyFlow = moneyFlowData
    .map((current, index) => {
      if (index === 0) {
        return null;
      }

      const previous = moneyFlowData[index - 1];

      let positiveMoneyFlow = 0;
      let negativeMoneyFlow = 0;

      if (current.typicalPrice > previous.typicalPrice) {
        positiveMoneyFlow = current.rawMoneyFlow;
      } else if (current.typicalPrice < previous.typicalPrice) {
        negativeMoneyFlow = current.rawMoneyFlow;
      }

      return {
        index: current.index,
        positiveMoneyFlow,
        negativeMoneyFlow
      };
    })
    .filter(
      (
        value
      ): value is {
        index: number;
        positiveMoneyFlow: number;
        negativeMoneyFlow: number;
      } => value !== null
    );

  if (directionalMoneyFlow.length < period) {
    return result;
  }

  for (let i = period - 1; i < directionalMoneyFlow.length; i++) {
    const window = directionalMoneyFlow.slice(i - period + 1, i + 1);

    const positiveMoneyFlow = window.reduce((sum, item) => sum + item.positiveMoneyFlow, 0);

    const negativeMoneyFlow = window.reduce((sum, item) => sum + item.negativeMoneyFlow, 0);

    let mfi: number;

    if (negativeMoneyFlow === 0) {
      mfi = positiveMoneyFlow > 0 ? 100 : 50;
    } else {
      const moneyRatio = positiveMoneyFlow / negativeMoneyFlow;

      mfi = 100 - 100 / (1 + moneyRatio);
    }

    if (Number.isFinite(mfi)) {
      result[directionalMoneyFlow[i].index] = mfi;
    }
  }

  return result;
}
