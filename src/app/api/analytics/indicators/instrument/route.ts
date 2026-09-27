import { NextResponse } from 'next/server';

import { db } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const instrumentId = Number(searchParams.get('instrumentId'));
    const limit = Math.min(Math.max(Number(searchParams.get('limit') ?? 20), 1), 100);

    if (!Number.isInteger(instrumentId) || instrumentId <= 0) {
      return NextResponse.json({ error: 'Invalid instrumentId' }, { status: 400 });
    }

    const result = await db.query(
      `
        SELECT
          di.trading_date,
          dp.close_price AS close,
          di.rsi_14,
          di.macd_12_26,
          di.macd_signal_9,
          di.macd_histogram,
          di.bollinger_middle_20,
          di.bollinger_upper_20,
          di.bollinger_lower_20,
          di.atr_14,
          di.stochastic_k_14,
          di.stochastic_d_3,
          di.adx_14,
          di.plus_di_14,
          di.minus_di_14,
          di.cci_20,
          di.williams_r_14,
          di.mfi_14,
          di.aroon_up_14,
          di.aroon_down_14,
          di.obv,
          di.roc_14,
          di.ichimoku_tenkan_9,
          di.ichimoku_kijun_26,
          di.ichimoku_senkou_a,
          di.ichimoku_senkou_b,
          di.ichimoku_chikou_26,
          di.parabolic_sar,
          di.parabolic_sar_trend
        FROM market.daily_indicators di
        INNER JOIN market.daily_prices dp
          ON dp.instrument_id = di.instrument_id
         AND dp.trading_date = di.trading_date
        WHERE di.instrument_id = $1
        ORDER BY di.trading_date DESC
        LIMIT $2
      `,
      [instrumentId, limit]
    );

    return NextResponse.json({
      instrumentId,
      rows: result.rows
    });
  } catch (error) {
    console.error('Failed to load instrument indicators:', error);

    return NextResponse.json({ error: 'Failed to load instrument indicators' }, { status: 500 });
  }
}
