import { db } from '@/lib/db';
import type { Instrument, InstrumentType } from './instrument.types';

interface InstrumentRow {
  id: number;
  source: string;
  source_id: string;
  isin: string | null;
  symbol: string | null;
  name: string | null;
  instrument_type: InstrumentType;
  market: string | null;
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
    isin: row.isin,
    symbol: row.symbol,
    name: row.name,
    instrumentType: row.instrument_type,
    market: row.market,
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

export async function upsertInstrument(input: UpsertInstrumentInput): Promise<Instrument> {
  const result = await db.query<InstrumentRow>(
    `
      INSERT INTO market.instruments (
        source,
        source_id,
        isin,
        symbol,
        name,
        instrument_type,
        market,
        first_seen_at,
        last_seen_at
      )
      VALUES (
        $1, $2, $3, $4, $5,
        COALESCE($6, 'other'),
        $7, $8, $9
      )
      ON CONFLICT (source, source_id)
      DO UPDATE SET
        isin = COALESCE(EXCLUDED.isin, market.instruments.isin),
        symbol = COALESCE(EXCLUDED.symbol, market.instruments.symbol),
        name = COALESCE(EXCLUDED.name, market.instruments.name),
        instrument_type = COALESCE(
          EXCLUDED.instrument_type,
          market.instruments.instrument_type
        ),
        market = COALESCE(EXCLUDED.market, market.instruments.market),
        first_seen_at = COALESCE(
          market.instruments.first_seen_at,
          EXCLUDED.first_seen_at
        ),
        last_seen_at = COALESCE(
          EXCLUDED.last_seen_at,
          market.instruments.last_seen_at
        ),
        updated_at = now()
      RETURNING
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
    `,
    [
      input.source,
      input.sourceId,
      input.isin ?? null,
      input.symbol ?? null,
      input.name ?? null,
      input.instrumentType ?? null,
      input.market ?? null,
      input.firstSeenAt ?? null,
      input.lastSeenAt ?? null
    ]
  );

  return mapInstrument(result.rows[0]);
}
