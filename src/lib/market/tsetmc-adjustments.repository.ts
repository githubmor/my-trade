import { db } from '@/lib/db';
import { insertSourceRecord } from '@/lib/raw/source-records.repository';
import type { TsetmcRawPriceAdjustment, TsetmcRawShareChange } from '@/lib/sources/tsetmc/tsetmc.source';

const SOURCE = 'tsetmc';

export interface TsetmcAdjustmentInstrumentOption {
  id: number;
  sourceId: string;
  symbol: string | null;
  name: string | null;
  instrumentType: string;
  priceAdjustmentCount: number;
  shareChangeCount: number;
}

export async function searchTsetmcAdjustmentInstruments(query: string): Promise<TsetmcAdjustmentInstrumentOption[]> {
  const result = await db.query<{
    id: string;
    source_id: string;
    symbol: string | null;
    name: string | null;
    instrument_type: string;
    price_adjustment_count: string;
    share_change_count: string;
  }>(
    `
      SELECT
        i.id,
        i.source_id,
        i.symbol,
        i.name,
        i.instrument_type,
        (
          SELECT count(*)
          FROM market.tsetmc_price_adjustments pa
          WHERE pa.instrument_id = i.id
        ) AS price_adjustment_count,
        (
          SELECT count(*)
          FROM market.instrument_share_changes sc
          WHERE sc.instrument_id = i.id
        ) AS share_change_count
      FROM market.instruments i
      WHERE i.source = $1
        AND (
          i.symbol ILIKE $2
          OR i.name ILIKE $2
          OR i.source_id = $3
        )
      ORDER BY
        CASE WHEN i.symbol ILIKE $2 THEN 0 ELSE 1 END,
        i.symbol NULLS LAST,
        i.id
      LIMIT 30
    `,
    [SOURCE, `%${query}%`, query]
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    sourceId: row.source_id,
    symbol: row.symbol,
    name: row.name,
    instrumentType: row.instrument_type,
    priceAdjustmentCount: Number(row.price_adjustment_count),
    shareChangeCount: Number(row.share_change_count)
  }));
}

export interface StoreResult {
  received: number;
  stored: number;
  rawSourceRecordId: number | null;
}

function parseEventDate(value: number | string): string {
  const digits = String(value);

  if (!/^\d{8}$/.test(digits)) {
    throw new Error(`Invalid TSETMC event date: ${digits}`);
  }

  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));

  const date = new Date(Date.UTC(year, month - 1, day));

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Invalid calendar date from TSETMC: ${digits}`);
  }

  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function toNumeric(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error(`Invalid numeric value: ${String(value)}`);
  }

  return number;
}

export async function storeTsetmcPriceAdjustments(params: {
  instrumentId: number;
  sourceId: string;
  records: TsetmcRawPriceAdjustment[];
}): Promise<StoreResult> {
  const { instrumentId, sourceId, records } = params;

  const rawSourceRecordId = await insertSourceRecord({
    source: SOURCE,
    endpoint: 'ClosingPrice/GetPriceAdjustList',
    sourceId,
    instrumentId,
    observedAt: new Date(),
    payload: records
  });

  let stored = 0;

  for (const record of records) {
    const eventDate = parseEventDate(record.dEven);
    const adjustedClose = toNumeric(record.pClosing);
    const unadjustedClose = toNumeric(record.pClosingNotAdjusted);

    const result = await db.query(
      `
        INSERT INTO market.tsetmc_price_adjustments AS current (
          instrument_id,
          event_date,
          adjusted_close,
          unadjusted_close,
          corporate_type_code,
          source_record_id,
          raw_payload
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
        ON CONFLICT (
          instrument_id,
          event_date,
          adjusted_close,
          unadjusted_close
        )
        DO UPDATE SET
          corporate_type_code = EXCLUDED.corporate_type_code,
          source_record_id = EXCLUDED.source_record_id,
          raw_payload = EXCLUDED.raw_payload,
          updated_at = now()
        WHERE (current.corporate_type_code, current.raw_payload)
          IS DISTINCT FROM (EXCLUDED.corporate_type_code, EXCLUDED.raw_payload)
      `,
      [
        instrumentId,
        eventDate,
        adjustedClose,
        unadjustedClose,
        record.corporateTypeCode == null ? null : String(record.corporateTypeCode),
        rawSourceRecordId,
        JSON.stringify(record)
      ]
    );

    stored += result.rowCount ?? 0;
  }

  return {
    received: records.length,
    stored,
    rawSourceRecordId
  };
}

export async function storeTsetmcShareChanges(params: {
  instrumentId: number;
  sourceId: string;
  records: TsetmcRawShareChange[];
}): Promise<StoreResult> {
  const { instrumentId, sourceId, records } = params;

  const rawSourceRecordId = await insertSourceRecord({
    source: SOURCE,
    endpoint: 'Instrument/GetInstrumentShareChange',
    sourceId,
    instrumentId,
    observedAt: new Date(),
    payload: records
  });

  let stored = 0;

  for (const record of records) {
    const eventDate = parseEventDate(record.dEven);
    const oldShares = toNumeric(record.numberOfShareOld);
    const newShares = toNumeric(record.numberOfShareNew);

    const result = await db.query(
      `
        INSERT INTO market.instrument_share_changes AS current (
          instrument_id,
          event_date,
          number_of_shares_old,
          number_of_shares_new,
          source_record_id,
          raw_payload
        )
        VALUES ($1, $2, $3, $4, $5, $6::jsonb)
        ON CONFLICT (
          instrument_id,
          event_date,
          number_of_shares_old,
          number_of_shares_new
        )
        DO UPDATE SET
          source_record_id = EXCLUDED.source_record_id,
          raw_payload = EXCLUDED.raw_payload,
          updated_at = now()
        WHERE current.raw_payload IS DISTINCT FROM EXCLUDED.raw_payload
      `,
      [instrumentId, eventDate, oldShares, newShares, rawSourceRecordId, JSON.stringify(record)]
    );

    stored += result.rowCount ?? 0;
  }

  return {
    received: records.length,
    stored,
    rawSourceRecordId
  };
}
