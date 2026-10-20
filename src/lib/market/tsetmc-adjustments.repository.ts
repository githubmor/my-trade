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
  syncStatus: 'NOT_CHECKED' | 'HAS_ADJUSTMENTS' | 'NO_ADJUSTMENTS' | 'ERROR';
  lastAttemptAt: string | null;
  lastError: string | null;
}

export async function listTsetmcAdjustmentInstruments(params: {
  query?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: TsetmcAdjustmentInstrumentOption[]; total: number; page: number; pageSize: number }> {
  const query = params.query?.trim() ?? '';
  const status = params.status ?? 'ALL';
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const result = await db.query<{
    id: string;
    source_id: string;
    symbol: string | null;
    name: string | null;
    instrument_type: string;
    price_adjustment_count: string;
    share_change_count: string;
    sync_status: string | null;
    last_attempt_at: Date | null;
    last_error: string | null;
    total_count: string;
  }>(
    `
      WITH instrument_state AS (
        SELECT
        i.id,
        i.source_id,
        i.symbol,
        i.name,
        i.instrument_type,
        s.status AS sync_status,
        s.last_attempt_at,
        s.last_error,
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
      LEFT JOIN market.instrument_adjustment_sync_status s ON s.instrument_id = i.id
      WHERE i.source = $1
        AND ($2 = '' OR (
          i.symbol ILIKE $2
          OR i.name ILIKE $2
          OR i.source_id = $3
        ))
      ), classified AS (
        SELECT *, CASE
          WHEN sync_status = 'ERROR' THEN 'ERROR'
          WHEN price_adjustment_count::int > 0 OR share_change_count::int > 0 THEN 'HAS_ADJUSTMENTS'
          WHEN sync_status = 'SUCCESS' THEN 'NO_ADJUSTMENTS'
          ELSE 'NOT_CHECKED'
        END AS display_status
        FROM instrument_state
      )
      SELECT *, count(*) OVER() AS total_count
      FROM classified
      WHERE $4 = 'ALL' OR display_status = $4
      ORDER BY
        CASE WHEN $2 <> '' AND symbol ILIKE $2 THEN 0 ELSE 1 END,
        symbol NULLS LAST, id
      LIMIT $5 OFFSET $6
    `,
    [SOURCE, query ? `%${query}%` : '', query, status, pageSize, offset]
  );

  const items = result.rows.map((row) => ({
    id: Number(row.id),
    sourceId: row.source_id,
    symbol: row.symbol,
    name: row.name,
    instrumentType: row.instrument_type,
    priceAdjustmentCount: Number(row.price_adjustment_count),
    shareChangeCount: Number(row.share_change_count),
    syncStatus: row.sync_status === 'ERROR' ? 'ERROR' as const
      : Number(row.price_adjustment_count) > 0 || Number(row.share_change_count) > 0 ? 'HAS_ADJUSTMENTS' as const
      : row.sync_status === 'SUCCESS' ? 'NO_ADJUSTMENTS' as const : 'NOT_CHECKED' as const,
    lastAttemptAt: row.last_attempt_at?.toISOString() ?? null,
    lastError: row.last_error
  }));
  return { items, total: result.rows[0] ? Number(result.rows[0].total_count) : 0, page, pageSize };
}

export async function getTsetmcInstrumentAdjustments(instrumentId: number) {
  const instrument = await db.query<{ id: string; source_id: string; symbol: string | null; name: string | null }>(
    `SELECT id, source_id, symbol, name FROM market.instruments WHERE id = $1 AND source = $2`, [instrumentId, SOURCE]
  );
  if (!instrument.rows[0]) return null;
  const [prices, shares, application] = await Promise.all([
    db.query(`SELECT id, event_date, adjusted_close, unadjusted_close, corporate_type_code, created_at FROM market.tsetmc_price_adjustments WHERE instrument_id = $1 ORDER BY event_date DESC, id DESC`, [instrumentId]),
    db.query(`SELECT id, event_date, number_of_shares_old, number_of_shares_new, created_at FROM market.instrument_share_changes WHERE instrument_id = $1 ORDER BY event_date DESC, id DESC`, [instrumentId]),
    db.query(`SELECT status, adjusted_row_count, event_count, issue_count, issues, applied_at FROM market.price_adjustment_applications WHERE instrument_id = $1`, [instrumentId])
  ]);
  return {
    instrument: { ...instrument.rows[0], id: Number(instrument.rows[0].id) },
    priceAdjustments: prices.rows,
    shareChanges: shares.rows,
    application: application.rows[0] ?? null
  };
}

export async function listPriceAdjustmentIssues(targetId: number | null, limit = 100) {
  const result = await db.query<{
    instrument_id: string;
    symbol: string | null;
    name: string | null;
    event_date: string;
    code: string;
    message: string;
    records: unknown;
    previous_trading_date: string | null;
    previous_close: string | null;
    event_day_close: string | null;
    applied_at: Date;
    total_count: string;
  }>(
    `SELECT i.id::text AS instrument_id, i.symbol, i.name,
            issue->>'eventDate' AS event_date, issue->>'code' AS code,
            issue->>'message' AS message, issue->'records' AS records,
            issue->>'previousTradingDate' AS previous_trading_date,
            issue->>'previousClose' AS previous_close,
            issue->>'eventDayClose' AS event_day_close,
            a.applied_at, count(*) OVER() AS total_count
     FROM market.price_adjustment_applications a
     INNER JOIN market.instruments i ON i.id = a.instrument_id
     CROSS JOIN LATERAL jsonb_array_elements(a.issues) issue
     WHERE a.issue_count > 0 AND ($1::bigint IS NULL OR a.instrument_id = $1)
     ORDER BY a.applied_at DESC, i.symbol NULLS LAST, event_date DESC
     LIMIT $2`,
    [targetId, Math.min(500, Math.max(1, limit))]
  );
  return {
    total: result.rows[0] ? Number(result.rows[0].total_count) : 0,
    items: result.rows.map(row => ({
      instrumentId: Number(row.instrument_id), symbol: row.symbol, name: row.name,
      eventDate: row.event_date, code: row.code, message: row.message,
      records: row.records, previousTradingDate: row.previous_trading_date,
      previousClose: row.previous_close, eventDayClose: row.event_day_close,
      appliedAt: row.applied_at.toISOString()
    }))
  };
}

export async function recordTsetmcAdjustmentSync(params: { instrumentId: number; status: 'SUCCESS' | 'ERROR'; error?: string | null }) {
  await db.query(`
    INSERT INTO market.instrument_adjustment_sync_status (instrument_id, status, last_attempt_at, last_success_at, last_error)
    VALUES ($1, $2, now(), CASE WHEN $2 = 'SUCCESS' THEN now() ELSE NULL END, $3)
    ON CONFLICT (instrument_id) DO UPDATE SET
      status = EXCLUDED.status,
      last_attempt_at = EXCLUDED.last_attempt_at,
      last_success_at = CASE WHEN EXCLUDED.status = 'SUCCESS' THEN now() ELSE market.instrument_adjustment_sync_status.last_success_at END,
      last_error = EXCLUDED.last_error,
      updated_at = now()
  `, [params.instrumentId, params.status, params.status === 'ERROR' ? params.error ?? 'دریافت ناموفق بود' : null]);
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
  const normalizedRecords = records.map(record => ({
    record,
    eventDate: parseEventDate(record.dEven),
    adjustedClose: toNumeric(record.pClosing),
    unadjustedClose: toNumeric(record.pClosingNotAdjusted),
    corporateTypeCode: record.corporateTypeCode == null ? null : String(record.corporateTypeCode)
  }));
  const client = await db.connect();

  try {
    await client.query('BEGIN');
    for (const item of normalizedRecords) {
      const result = await client.query(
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
        item.eventDate,
        item.adjustedClose,
        item.unadjustedClose,
        item.corporateTypeCode,
        rawSourceRecordId,
        JSON.stringify(item.record)
      ]
      );

      stored += result.rowCount ?? 0;
    }

    await client.query(
      `DELETE FROM market.tsetmc_price_adjustments current
       WHERE current.instrument_id = $1
         AND NOT EXISTS (
           SELECT 1
           FROM jsonb_to_recordset($2::jsonb) AS incoming(
             event_date date, adjusted_close numeric, unadjusted_close numeric
           )
           WHERE incoming.event_date = current.event_date
             AND incoming.adjusted_close IS NOT DISTINCT FROM current.adjusted_close
             AND incoming.unadjusted_close IS NOT DISTINCT FROM current.unadjusted_close
         )`,
      [instrumentId, JSON.stringify(normalizedRecords.map(item => ({
        event_date: item.eventDate,
        adjusted_close: item.adjustedClose,
        unadjusted_close: item.unadjustedClose
      })))]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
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
