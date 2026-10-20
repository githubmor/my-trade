import type { PoolClient } from 'pg';

import { db } from '@/lib/db';

type PriceRow = {
  trading_date: string;
  open_price: string | null;
  high_price: string | null;
  low_price: string | null;
  close_price: string | null;
  last_price: string | null;
  previous_close: string | null;
};

type AdjustmentRow = {
  id: string;
  event_date: string;
  adjusted_close: string | null;
  unadjusted_close: string | null;
};

type AdjustmentIssue = {
  eventDate: string;
  code: 'INVALID_PRICE' | 'BROKEN_CHAIN' | 'NO_PRIOR_HISTORY';
  message: string;
  records: Array<{ adjustedClose: string | null; unadjustedClose: string | null }>;
  previousTradingDate: string | null;
  previousClose: string | null;
  eventDayClose: string | null;
};

type ApplicationResult = {
  instrumentId: number;
  status: 'SUCCESS' | 'WARNING' | 'ERROR' | 'NO_DATA' | 'NO_ADJUSTMENTS';
  adjustedRowCount: number;
  eventCount: number;
  issueCount: number;
  issues: AdjustmentIssue[];
};

type ValidEvent = { eventDate: string; factor: number };

function numeric(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function decimal(value: number | null): string | null {
  if (value === null) return null;
  if (!Number.isFinite(value)) throw new Error('قیمت تعدیل‌شده نامعتبر محاسبه شد.');
  return value.toFixed(12).replace(/\.?0+$/, '');
}

function buildInsertValues(rows: Array<Array<string | number | null>>, offset: number) {
  const values: string[] = [];
  const params: Array<string | number | null> = [];

  rows.forEach((row, rowIndex) => {
    const placeholders = row.map((value, columnIndex) => {
      params.push(value);
      return `$${offset + rowIndex * row.length + columnIndex + 1}`;
    });
    values.push(`(${placeholders.join(', ')})`);
  });

  return { values: values.join(', '), params };
}

async function saveApplication(
  client: PoolClient,
  result: ApplicationResult
): Promise<void> {
  await client.query(
    `
      INSERT INTO market.price_adjustment_applications (
        instrument_id, status, adjusted_row_count, event_count,
        issue_count, issues, applied_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, now(), now())
      ON CONFLICT (instrument_id) DO UPDATE SET
        status = EXCLUDED.status,
        adjusted_row_count = EXCLUDED.adjusted_row_count,
        event_count = EXCLUDED.event_count,
        issue_count = EXCLUDED.issue_count,
        issues = EXCLUDED.issues,
        applied_at = now(),
        updated_at = now()
    `,
    [result.instrumentId, result.status, result.adjustedRowCount, result.eventCount,
      result.issueCount, JSON.stringify(result.issues)]
  );
}

/** Rebuilds one instrument's derived series from raw daily prices and saved TSETMC events. */
export async function applyTsetmcPriceAdjustments(instrumentId: number): Promise<ApplicationResult> {
  const client = await db.connect();

  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
    const [priceResult, eventResult] = await Promise.all([
      client.query<PriceRow>(
        `SELECT trading_date::text, open_price::text, high_price::text, low_price::text,
                close_price::text, last_price::text, previous_close::text
         FROM market.daily_prices WHERE instrument_id = $1 ORDER BY trading_date`,
        [instrumentId]
      ),
      client.query<AdjustmentRow>(
        `SELECT id::text, event_date::text, adjusted_close::text, unadjusted_close::text
         FROM market.tsetmc_price_adjustments WHERE instrument_id = $1
         ORDER BY event_date, id`,
        [instrumentId]
      )
    ]);

    const prices = priceResult.rows;
    const rawEvents = eventResult.rows;

    if (prices.length === 0) {
      const result: ApplicationResult = {
        instrumentId, status: 'NO_DATA', adjustedRowCount: 0,
        eventCount: rawEvents.length, issueCount: 0, issues: []
      };
      await client.query('DELETE FROM market.daily_adjusted_prices WHERE instrument_id = $1', [instrumentId]);
      await saveApplication(client, result);
      await client.query('COMMIT');
      return result;
    }

    if (rawEvents.length === 0) {
      const result: ApplicationResult = {
        instrumentId, status: 'NO_ADJUSTMENTS', adjustedRowCount: 0,
        eventCount: 0, issueCount: 0, issues: []
      };
      await client.query('DELETE FROM market.daily_adjusted_prices WHERE instrument_id = $1', [instrumentId]);
      await saveApplication(client, result);
      await client.query('COMMIT');
      return result;
    }

    const pricesByDate = new Map(prices.map(price => [price.trading_date, price]));
    const groups = new Map<string, AdjustmentRow[]>();
    for (const event of rawEvents) {
      const group = groups.get(event.event_date) ?? [];
      group.push(event);
      groups.set(event.event_date, group);
    }

    const issues: AdjustmentIssue[] = [];
    const validEvents: ValidEvent[] = [];

    for (const [eventDate, records] of groups) {
      const mapped = records.map(record => ({
        adjusted: numeric(record.adjusted_close),
        unadjusted: numeric(record.unadjusted_close)
      }));
      const exactEventDay = pricesByDate.get(eventDate) ?? null;
      const prior = [...prices].reverse().find(price => price.trading_date < eventDate) ?? null;

      if (mapped.some(record => record.adjusted === null || record.unadjusted === null || record.adjusted <= 0 || record.unadjusted <= 0)) {
        issues.push({
          eventDate, code: 'INVALID_PRICE', message: 'مقادیر قیمت تعدیل یا قیمت بدون تعدیل خالی، صفر یا نامعتبر است؛ این تاریخ در محاسبه نادیده گرفته شد.',
          records: records.map(record => ({ adjustedClose: record.adjusted_close, unadjustedClose: record.unadjusted_close })),
          previousTradingDate: prior?.trading_date ?? null, previousClose: prior?.close_price ?? null,
          eventDayClose: exactEventDay?.close_price ?? null
        });
        continue;
      }

      const brokenLink = mapped.slice(0, -1).some((record, index) =>
        Math.abs((record.unadjusted as number) - (mapped[index + 1].adjusted as number)) > 0.000001
      );
      if (brokenLink) {
        issues.push({
          eventDate, code: 'BROKEN_CHAIN', message: 'زنجیرهٔ رویدادهای هم‌تاریخ به هم متصل نیست؛ برای جلوگیری از تعدیل حدسی، این تاریخ نادیده گرفته شد.',
          records: records.map(record => ({ adjustedClose: record.adjusted_close, unadjustedClose: record.unadjusted_close })),
          previousTradingDate: prior?.trading_date ?? null, previousClose: prior?.close_price ?? null,
          eventDayClose: exactEventDay?.close_price ?? null
        });
        continue;
      }

      if (!prior) {
        issues.push({
          eventDate, code: 'NO_PRIOR_HISTORY', message: 'پیش از تاریخ رویداد، قیمت تاریخی در دیتابیس نیست؛ این رویداد روی هیچ ردیفی اثر نمی‌گذارد.',
          records: records.map(record => ({ adjustedClose: record.adjusted_close, unadjustedClose: record.unadjusted_close })),
          previousTradingDate: null, previousClose: null, eventDayClose: exactEventDay?.close_price ?? null
        });
      }

      const factor = mapped.reduce((product, record) =>
        product * ((record.adjusted as number) / (record.unadjusted as number)), 1);
      if (!Number.isFinite(factor) || factor <= 0) {
        issues.push({
          eventDate, code: 'INVALID_PRICE', message: 'ضریب تعدیل معتبر محاسبه نشد؛ این تاریخ در محاسبه نادیده گرفته شد.',
          records: records.map(record => ({ adjustedClose: record.adjusted_close, unadjustedClose: record.unadjusted_close })),
          previousTradingDate: prior?.trading_date ?? null, previousClose: prior?.close_price ?? null,
          eventDayClose: exactEventDay?.close_price ?? null
        });
        continue;
      }
      if (prior) validEvents.push({ eventDate, factor });
    }

    validEvents.sort((left, right) => left.eventDate.localeCompare(right.eventDate));
    const derivedRows = prices.map(price => {
      const factor = validEvents.reduce((product, event) =>
        event.eventDate > price.trading_date ? product * event.factor : product, 1);
      const previousCloseFactor = validEvents.reduce((product, event) =>
        event.eventDate >= price.trading_date ? product * event.factor : product, 1);
      return [
        instrumentId, price.trading_date, decimal(factor),
        decimal(numeric(price.open_price) === null ? null : (numeric(price.open_price) as number) * factor),
        decimal(numeric(price.high_price) === null ? null : (numeric(price.high_price) as number) * factor),
        decimal(numeric(price.low_price) === null ? null : (numeric(price.low_price) as number) * factor),
        decimal(numeric(price.close_price) === null ? null : (numeric(price.close_price) as number) * factor),
        decimal(numeric(price.last_price) === null ? null : (numeric(price.last_price) as number) * factor),
        decimal(numeric(price.previous_close) === null ? null : (numeric(price.previous_close) as number) * previousCloseFactor)
      ];
    });

    const status = issues.length > 0 ? 'WARNING' : 'SUCCESS';
    const result: ApplicationResult = {
      instrumentId, status, adjustedRowCount: derivedRows.length,
      eventCount: rawEvents.length, issueCount: issues.length, issues
    };

    await client.query('DELETE FROM market.daily_adjusted_prices WHERE instrument_id = $1', [instrumentId]);
    for (let start = 0; start < derivedRows.length; start += 400) {
      const batch = derivedRows.slice(start, start + 400);
      const { values, params } = buildInsertValues(batch, 0);
      await client.query(
        `INSERT INTO market.daily_adjusted_prices (
          instrument_id, trading_date, adjustment_factor, open_price, high_price,
          low_price, close_price, last_price, previous_close
        ) VALUES ${values}
        ON CONFLICT (instrument_id, trading_date) DO UPDATE SET
          adjustment_factor = EXCLUDED.adjustment_factor,
          open_price = EXCLUDED.open_price,
          high_price = EXCLUDED.high_price,
          low_price = EXCLUDED.low_price,
          close_price = EXCLUDED.close_price,
          last_price = EXCLUDED.last_price,
          previous_close = EXCLUDED.previous_close,
          updated_at = now()`,
        params
      );
    }
    await saveApplication(client, result);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function listPriceAdjustmentApplicationInstruments(targetId: number | null): Promise<number[]> {
  const result = await db.query<{ id: string }>(
    `SELECT DISTINCT i.id::text AS id
     FROM market.instruments i
     INNER JOIN market.tsetmc_price_adjustments a ON a.instrument_id = i.id
     WHERE i.source = 'tsetmc'
       AND ($1::bigint IS NULL OR i.id = $1)
       AND ($1::bigint IS NOT NULL OR i.instrument_type IN ('stock', 'fund'))
     ORDER BY i.id`,
    [targetId]
  );
  if (targetId !== null && result.rows.length === 0) throw new Error(`TSETMC instrument has no saved price adjustments: ${targetId}`);
  return result.rows.map(row => Number(row.id));
}
