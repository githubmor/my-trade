import { db } from '@/lib/db';
import type { DailyPrice } from './daily-price.types';

interface DailyPriceRow {
  id: number;
  instrument_id: number;
  trading_date: Date;

  open_price: number | null;
  high_price: number | null;
  low_price: number | null;
  close_price: number | null;
  last_price: number | null;
  previous_close: number | null;

  volume: number | null;
  trade_count: number | null;
  trade_value: number | null;

  source_record_id: number | null;

  created_at: Date;
  updated_at: Date;
}

function mapDailyPrice(row: DailyPriceRow): DailyPrice {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    tradingDate: row.trading_date,

    openPrice: row.open_price,
    highPrice: row.high_price,
    lowPrice: row.low_price,
    closePrice: row.close_price,
    lastPrice: row.last_price,
    previousClose: row.previous_close,

    volume: row.volume,
    tradeCount: row.trade_count,
    tradeValue: row.trade_value,

    sourceRecordId: row.source_record_id,

    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function getLatestDailyPrice(instrumentId: number): Promise<DailyPrice | null> {
  const result = await db.query<DailyPriceRow>(
    `
      SELECT
        id,
        instrument_id,
        trading_date,
        open_price,
        high_price,
        low_price,
        close_price,
        last_price,
        previous_close,
        volume,
        trade_count,
        trade_value,
        source_record_id,
        created_at,
        updated_at
      FROM market.daily_prices
      WHERE instrument_id = $1
      ORDER BY trading_date DESC
      LIMIT 1
    `,
    [instrumentId]
  );

  const row = result.rows[0];

  return row ? mapDailyPrice(row) : null;
}

export interface UpsertDailyPriceInput {
  instrumentId: number;
  tradingDate: Date;

  openPrice?: number | null;
  highPrice?: number | null;
  lowPrice?: number | null;
  closePrice?: number | null;
  lastPrice?: number | null;
  previousClose?: number | null;

  volume?: number | null;
  tradeCount?: number | null;
  tradeValue?: number | null;

  sourceRecordId?: number | null;
}

export async function upsertDailyPrice(input: UpsertDailyPriceInput): Promise<DailyPrice> {
  const result = await db.query<DailyPriceRow>(
    `
      INSERT INTO market.daily_prices (
        instrument_id,
        trading_date,
        open_price,
        high_price,
        low_price,
        close_price,
        last_price,
        previous_close,
        volume,
        trade_count,
        trade_value,
        source_record_id
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12
      )
      ON CONFLICT (instrument_id, trading_date)
      DO UPDATE SET
        open_price = EXCLUDED.open_price,
        high_price = EXCLUDED.high_price,
        low_price = EXCLUDED.low_price,
        close_price = EXCLUDED.close_price,
        last_price = EXCLUDED.last_price,
        previous_close = EXCLUDED.previous_close,
        volume = EXCLUDED.volume,
        trade_count = EXCLUDED.trade_count,
        trade_value = EXCLUDED.trade_value,
        source_record_id = EXCLUDED.source_record_id,
        updated_at = now()
      RETURNING
        id,
        instrument_id,
        trading_date,
        open_price,
        high_price,
        low_price,
        close_price,
        last_price,
        previous_close,
        volume,
        trade_count,
        trade_value,
        source_record_id,
        created_at,
        updated_at
    `,
    [
      input.instrumentId,
      input.tradingDate,
      input.openPrice ?? null,
      input.highPrice ?? null,
      input.lowPrice ?? null,
      input.closePrice ?? null,
      input.lastPrice ?? null,
      input.previousClose ?? null,
      input.volume ?? null,
      input.tradeCount ?? null,
      input.tradeValue ?? null,
      input.sourceRecordId ?? null
    ]
  );

  return mapDailyPrice(result.rows[0]);
}
