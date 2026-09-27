import { db } from '@/lib/db';

export interface DailyFeature {
  id: number;
  instrumentId: number;
  tradingDate: Date;

  priceChange: number | null;
  priceChangePercent: number | null;
  dailyReturn: number | null;
  logReturn: number | null;

  createdAt: Date;
  updatedAt: Date;
}

interface DailyFeatureRow {
  id: number;
  instrument_id: number;
  trading_date: Date;

  price_change: number | null;
  price_change_percent: number | null;
  daily_return: number | null;
  log_return: number | null;

  created_at: Date;
  updated_at: Date;
}

function mapDailyFeature(row: DailyFeatureRow): DailyFeature {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    tradingDate: row.trading_date,

    priceChange: row.price_change,
    priceChangePercent: row.price_change_percent,
    dailyReturn: row.daily_return,
    logReturn: row.log_return,

    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function upsertDailyFeature(params: {
  instrumentId: number;
  tradingDate: Date;

  priceChange: number | null;
  priceChangePercent: number | null;
  dailyReturn: number | null;
  logReturn: number | null;
}): Promise<DailyFeature> {
  const result = await db.query<DailyFeatureRow>(
    `
      INSERT INTO market.daily_features (
        instrument_id,
        trading_date,
        price_change,
        price_change_percent,
        daily_return,
        log_return
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        price_change = EXCLUDED.price_change,
        price_change_percent = EXCLUDED.price_change_percent,
        daily_return = EXCLUDED.daily_return,
        log_return = EXCLUDED.log_return,
        updated_at = now()
      RETURNING *;
    `,
    [
      params.instrumentId,
      params.tradingDate,
      params.priceChange,
      params.priceChangePercent,
      params.dailyReturn,
      params.logReturn
    ]
  );

  return mapDailyFeature(result.rows[0]);
}
