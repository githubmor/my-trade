import { db } from '@/lib/db';
import type { Instrument, InstrumentType } from './instrument.types';
import { PoolClient } from 'pg';
import { NormalizedInstrument } from '../normalizers/instrument.normalizer';

interface InstrumentRow {
  id: number;

  source: string;
  source_id: string;

  instrument_id: string | null;
  isin: string | null;

  symbol: string | null;
  name: string | null;

  latin_symbol: string | null;
  latin_name: string | null;

  company_code: string | null;

  instrument_type: InstrumentType;

  flow: number | null;
  market_code: string | null;
  group_code: string | null;
  board_code: string | null;
  sector_code: string | null;
  sub_sector_code: string | null;

  yval: number | null;

  first_seen_at: Date | null;
  last_seen_at: Date | null;

  created_at: Date;
  updated_at: Date;
}

function mapInstrument(row: InstrumentRow): Instrument {
  return {
    id: row.id,

    source: row.source,
    sourceId: row.source_id,

    instrumentId: row.instrument_id,
    isin: row.isin,

    symbol: row.symbol,
    name: row.name,

    latinSymbol: row.latin_symbol,
    latinName: row.latin_name,

    companyCode: row.company_code,

    instrumentType: row.instrument_type,

    flow: row.flow,
    marketCode: row.market_code,
    groupCode: row.group_code,
    boardCode: row.board_code,
    sectorCode: row.sector_code,
    subSectorCode: row.sub_sector_code,

    yval: row.yval,

    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,

    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function getInstrumentBySourceId(source: string, sourceId: string): Promise<Instrument | null> {
  const result = await db.query<InstrumentRow>(
    `
      SELECT
        id,
        source,
        source_id,
        isin,
        symbol,
        name,
        instrument_type,
        market,
        first_seen_at,
        last_seen_at,
        created_at,
        updated_at
      FROM market.instruments
      WHERE source = $1
        AND source_id = $2
      LIMIT 1
    `,
    [source, sourceId]
  );

  const row = result.rows[0];

  return row ? mapInstrument(row) : null;
}

export interface UpsertInstrumentInput {
  source: string;
  sourceId: string;

  isin?: string | null;
  symbol?: string | null;
  name?: string | null;

  instrumentType?: InstrumentType;
  market?: string | null;

  firstSeenAt?: Date | null;
  lastSeenAt?: Date | null;
}

export async function upsertInstrument(
  instrument: NormalizedInstrument,
  client: PoolClient | typeof db = db
): Promise<Instrument> {
  const result = await client.query<Instrument>(
    `
      INSERT INTO market.instruments (
        source,
        source_id,
        instrument_id,
        isin,
        symbol,
        name,
        latin_symbol,
        latin_name,
        company_code,
        instrument_type,
        flow,
        market_code,
        group_code,
        board_code,
        sector_code,
        sub_sector_code,
        yval,
        first_seen_at,
        last_seen_at,
        created_at,
        updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15, $16, $17,
        now(), now(), now(), now()
      )
      ON CONFLICT (source, source_id)
      DO UPDATE SET
        instrument_id = EXCLUDED.instrument_id,
        isin = EXCLUDED.isin,
        symbol = EXCLUDED.symbol,
        name = EXCLUDED.name,
        latin_symbol = EXCLUDED.latin_symbol,
        latin_name = EXCLUDED.latin_name,
        company_code = EXCLUDED.company_code,
        instrument_type = EXCLUDED.instrument_type,
        flow = EXCLUDED.flow,
        market_code = EXCLUDED.market_code,
        group_code = EXCLUDED.group_code,
        board_code = EXCLUDED.board_code,
        sector_code = EXCLUDED.sector_code,
        sub_sector_code = EXCLUDED.sub_sector_code,
        yval = EXCLUDED.yval,
        last_seen_at = now(),
        updated_at = now()
      RETURNING *;
    `,
    [
      instrument.source,
      instrument.sourceId,
      instrument.instrumentId,
      instrument.isin,
      instrument.symbol,
      instrument.name,
      instrument.latinSymbol,
      instrument.latinName,
      instrument.companyCode,
      instrument.instrumentType,
      instrument.flow,
      instrument.marketCode,
      instrument.groupCode,
      instrument.boardCode,
      instrument.sectorCode,
      instrument.subSectorCode,
      instrument.yval
    ]
  );

  return result.rows[0];
}

export async function getLatestMarketDataDate(): Promise<Date | null> {
  const result = await db.query<{ last_available_date: Date | null }>(
    `
      SELECT last_available_date
      FROM market.latest_market_data
      LIMIT 1;
    `
  );

  return result.rows[0]?.last_available_date ?? null;
}