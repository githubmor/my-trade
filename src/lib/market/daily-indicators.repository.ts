import { db } from '@/lib/db';

export interface DailyIndicator {
  id: number;
  instrumentId: number;
  tradingDate: Date;

  rsi14: number | null;

  macd1226: number | null;
  macdSignal9: number | null;
  macdHistogram: number | null;

  bollingerMiddle20: number | null;
  bollingerUpper20: number | null;
  bollingerLower20: number | null;

  atr14: number | null;
  stochasticK14: number | null;
  stochasticD3: number | null;

  adx14: number | null;
  plusDi14: number | null;
  minusDi14: number | null;

  cci20: number | null;
  williamsR14: number | null;
  mfi14: number | null;

  aroonUp14: number | null;
  aroonDown14: number | null;

  obv: number | null;
  roc14: number | null;

  ichimokuTenkan9: number | null;
  ichimokuKijun26: number | null;
  ichimokuSenkouA: number | null;
  ichimokuSenkouB: number | null;
  ichimokuChikou26: number | null;

  parabolicSar: number | null;
  parabolicSarTrend: number | null;

  createdAt: Date;
  updatedAt: Date;
}

interface DailyIndicatorRow {
  id: number;
  instrument_id: number;
  trading_date: Date;

  rsi_14: number | null;

  macd_12_26: number | null;
  macd_signal_9: number | null;
  macd_histogram: number | null;

  bollinger_middle_20: number | null;
  bollinger_upper_20: number | null;
  bollinger_lower_20: number | null;

  atr_14: number | null;
  stochastic_k_14: number | null;
  stochastic_d_3: number | null;

  adx_14: number | null;
  plus_di_14: number | null;
  minus_di_14: number | null;

  cci_20: number | null;
  williams_r_14: number | null;
  mfi_14: number | null;

  aroon_up_14: number | null;
  aroon_down_14: number | null;

  obv: number | null;
  roc_14: number | null;

  ichimoku_tenkan_9: number | null;
  ichimoku_kijun_26: number | null;
  ichimoku_senkou_a: number | null;
  ichimoku_senkou_b: number | null;
  ichimoku_chikou_26: number | null;

  parabolic_sar: number | null;
  parabolic_sar_trend: number | null;

  created_at: Date;
  updated_at: Date;
}

function mapDailyIndicator(row: DailyIndicatorRow): DailyIndicator {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    tradingDate: row.trading_date,

    rsi14: row.rsi_14,

    macd1226: row.macd_12_26,
    macdSignal9: row.macd_signal_9,
    macdHistogram: row.macd_histogram,

    bollingerMiddle20: row.bollinger_middle_20,
    bollingerUpper20: row.bollinger_upper_20,
    bollingerLower20: row.bollinger_lower_20,

    atr14: row.atr_14,

    stochasticK14: row.stochastic_k_14,
    stochasticD3: row.stochastic_d_3,

    adx14: row.adx_14,
    plusDi14: row.plus_di_14,
    minusDi14: row.minus_di_14,

    cci20: row.cci_20,
    williamsR14: row.williams_r_14,
    mfi14: row.mfi_14,

    aroonUp14: row.aroon_up_14,
    aroonDown14: row.aroon_down_14,

    obv: row.obv,
    roc14: row.roc_14,

    ichimokuTenkan9: row.ichimoku_tenkan_9,

    ichimokuKijun26: row.ichimoku_kijun_26,

    ichimokuSenkouA: row.ichimoku_senkou_a,

    ichimokuSenkouB: row.ichimoku_senkou_b,

    ichimokuChikou26: row.ichimoku_chikou_26,

    parabolicSar: row.parabolic_sar,
    parabolicSarTrend: row.parabolic_sar_trend,

    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function upsertDailyIndicator(params: {
  instrumentId: number;
  tradingDate: Date;

  rsi14: number | null;

  macd1226: number | null;
  macdSignal9: number | null;
  macdHistogram: number | null;

  bollingerMiddle20: number | null;
  bollingerUpper20: number | null;
  bollingerLower20: number | null;

  atr14: number | null;
  stochasticK14: number | null;
  stochasticD3: number | null;

  adx14: number | null;
  plusDi14: number | null;
  minusDi14: number | null;

  cci20: number | null;
  williamsR14: number | null;
  mfi14: number | null;

  aroonUp14: number | null;
  aroonDown14: number | null;
  obv: number | null;
  roc14: number | null;
  ichimokuTenkan9: number | null;
  ichimokuKijun26: number | null;
  ichimokuSenkouA: number | null;
  ichimokuSenkouB: number | null;
  ichimokuChikou26: number | null;
  parabolicSar: number | null;
  parabolicSarTrend: number | null;
}): Promise<DailyIndicator> {
  const result = await db.query<DailyIndicatorRow>(
    `
      INSERT INTO market.daily_indicators (
        instrument_id,
        trading_date,

        rsi_14,

        macd_12_26,
        macd_signal_9,
        macd_histogram,

        bollinger_middle_20,
        bollinger_upper_20,
        bollinger_lower_20,

        atr_14,

        stochastic_k_14,
        stochastic_d_3,

        adx_14,
        plus_di_14,
        minus_di_14,

        cci_20,
        williams_r_14,
        mfi_14,
        aroon_up_14,
        aroon_down_14,

        obv,
        roc_14,

        ichimoku_tenkan_9,
        ichimoku_kijun_26,
        ichimoku_senkou_a,
        ichimoku_senkou_b,
        ichimoku_chikou_26,

        parabolic_sar,
        parabolic_sar_trend
      )
      VALUES (
        $1, $2,

        $3,

        $4, $5, $6,

        $7, $8, $9,

        $10,

        $11, $12,

        $13, $14, $15,

        $16, $17, $18,
        $19,
        $20,

        $21,
        $22,

        $23,
        $24,
        $25,
        $26,
        $27,

        $28,
        $29
      )
      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        rsi_14 = EXCLUDED.rsi_14,

        macd_12_26 =
          EXCLUDED.macd_12_26,
        macd_signal_9 =
          EXCLUDED.macd_signal_9,
        macd_histogram =
          EXCLUDED.macd_histogram,

        bollinger_middle_20 =
          EXCLUDED.bollinger_middle_20,
        bollinger_upper_20 =
          EXCLUDED.bollinger_upper_20,
        bollinger_lower_20 =
          EXCLUDED.bollinger_lower_20,

        atr_14 =
          EXCLUDED.atr_14,

        stochastic_k_14 =
          EXCLUDED.stochastic_k_14,
        stochastic_d_3 =
          EXCLUDED.stochastic_d_3,

        adx_14 =
          EXCLUDED.adx_14,
        plus_di_14 =
          EXCLUDED.plus_di_14,
        minus_di_14 =
          EXCLUDED.minus_di_14,

        cci_20 =
          EXCLUDED.cci_20,

        williams_r_14 =
          EXCLUDED.williams_r_14,

       mfi_14 =
        EXCLUDED.mfi_14,

      aroon_up_14 =
        EXCLUDED.aroon_up_14,

      aroon_down_14 =
        EXCLUDED.aroon_down_14,

      obv =
        EXCLUDED.obv,

      roc_14 =
        EXCLUDED.roc_14,

      ichimoku_tenkan_9 =
        EXCLUDED.ichimoku_tenkan_9,

      ichimoku_kijun_26 =
        EXCLUDED.ichimoku_kijun_26,

      ichimoku_senkou_a =
        EXCLUDED.ichimoku_senkou_a,

      ichimoku_senkou_b =
        EXCLUDED.ichimoku_senkou_b,

      ichimoku_chikou_26 =
        EXCLUDED.ichimoku_chikou_26,

        parabolic_sar =
  EXCLUDED.parabolic_sar,

parabolic_sar_trend =
  EXCLUDED.parabolic_sar_trend,

      updated_at = now()
      RETURNING *;
    `,
    [
      params.instrumentId,
      params.tradingDate,

      params.rsi14,

      params.macd1226,
      params.macdSignal9,
      params.macdHistogram,

      params.bollingerMiddle20,
      params.bollingerUpper20,
      params.bollingerLower20,

      params.atr14,

      params.stochasticK14,
      params.stochasticD3,

      params.adx14,
      params.plusDi14,
      params.minusDi14,

      params.cci20,
      params.williamsR14,
      params.mfi14,
      params.aroonUp14,
      params.aroonDown14,

      params.obv,
      params.roc14,

      params.ichimokuTenkan9,
      params.ichimokuKijun26,
      params.ichimokuSenkouA,
      params.ichimokuSenkouB,
      params.ichimokuChikou26,

      params.parabolicSar,
      params.parabolicSarTrend
    ]
  );

  return mapDailyIndicator(result.rows[0]);
}
