import { db } from '@/lib/db';

export interface DataFoundationInstrument {
  id: number;

  sourceId: string;
  instrumentId: string | null;

  symbol: string | null;
  name: string | null;

  instrumentType: string;
  marketCode: string | null;

  isin: string | null;

  historicalRows: number;
  firstDate: Date | null;
  lastDate: Date | null;
}

export async function getDataFoundationInstruments(): Promise<DataFoundationInstrument[]> {
  const result = await db.query<{
    id: number;

    source_id: string;
    instrument_id: string | null;

    symbol: string | null;
    name: string | null;

    instrument_type: string;
    market_code: string | null;

    isin: string | null;

    historical_rows: number;
    first_date: Date | null;
    last_date: Date | null;
  }>(`
    SELECT
      i.id,

      i.source_id,
      i.instrument_id,

      i.symbol,
      i.name,

      i.instrument_type,
      i.market_code,

      i.isin,

      COUNT(dp.id)::int AS historical_rows,

      MIN(dp.trading_date) AS first_date,
      MAX(dp.trading_date) AS last_date

    FROM market.instruments i

    LEFT JOIN market.daily_prices dp
      ON dp.instrument_id = i.id

    WHERE i.source = 'tsetmc'

    GROUP BY
      i.id,
      i.source_id,
      i.instrument_id,
      i.symbol,
      i.name,
      i.instrument_type,
      i.market_code,
      i.isin

    ORDER BY
      CASE
        WHEN COUNT(dp.id) = 0 THEN 0
        ELSE 1
      END,
      i.symbol NULLS LAST;
  `);

  return result.rows.map((row) => ({
    id: row.id,

    sourceId: row.source_id,
    instrumentId: row.instrument_id,

    symbol: row.symbol,
    name: row.name,

    instrumentType: row.instrument_type,
    marketCode: row.market_code,

    isin: row.isin,

    historicalRows: row.historical_rows,
    firstDate: row.first_date,
    lastDate: row.last_date
  }));
}
