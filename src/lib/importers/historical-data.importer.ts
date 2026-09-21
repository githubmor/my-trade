import { db } from '@/lib/db';

import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';
import { normalizeDailyPrice } from '@/lib/normalizers/daily-price.normalizer';

import { insertSourceRecord } from '@/lib/raw/source-records.repository';
import { upsertDailyPrice } from '@/lib/market/daily-prices.repository';

import {
  createImportRunItems,
  getPendingImportRunItems,
  markImportItemCompleted,
  markImportItemFailed,
  markImportItemRunning,
  resetRunningImportRunItems
} from '@/lib/raw/import-run-items.repository';

async function withRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt === attempts) {
        throw error;
      }

      const delay = 1000 * 2 ** (attempt - 1);

      console.warn(`[TSETMC] Retry ${attempt}/${attempts - 1} after ${delay}ms`);

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

export class TsetmcHistoricalImporter {
  private readonly source = new TsetmcSource();

  async run(options?: { limit?: number }) {
    const runResult = await db.query<{ id: number }>(
      `
        INSERT INTO raw.import_runs (
          source,
          import_type,
          status
        )
        VALUES (
          'tsetmc',
          'historical_daily_prices',
          'running'
        )
        RETURNING id;
      `
    );

    const importRunId = runResult.rows[0].id;

    await createImportRunItems(importRunId);

    await resetRunningImportRunItems(importRunId);

    let failedInstruments = 0;
    const limit = options?.limit ?? 10;
    let remaining = limit;

    while (remaining > 0) {
      const items = await getPendingImportRunItems(importRunId, 1);

      if (!items.length) {
        break;
      }

      const item = items[0];
      remaining--;

      await markImportItemRunning(item.id);

      try {
        const records = await withRetry(() => this.source.getDailyPrices(item.source_id));

        const sourceRecordId = await insertSourceRecord({
          source: this.source.name,

          endpoint: 'ClosingPrice/GetClosingPriceDailyList',

          sourceId: item.source_id,

          instrumentId: item.instrument_id,

          observedAt: new Date(),

          payload: records
        });

        let processedRecords = 0;

        for (const raw of records) {
          const normalized = normalizeDailyPrice(raw);

          await upsertDailyPrice({
            instrumentId: item.instrument_id,

            tradingDate: normalized.tradingDate,

            openPrice: normalized.openPrice,

            highPrice: normalized.highPrice,

            lowPrice: normalized.lowPrice,

            closePrice: normalized.closePrice,

            lastPrice: normalized.lastPrice,

            previousClose: normalized.previousClose,

            volume: normalized.volume,

            tradeCount: normalized.tradeCount,

            tradeValue: normalized.tradeValue,

            sourceRecordId
          });

          processedRecords++;
        }
        console.log(`[TSETMC] Completed ${item.symbol ?? item.source_id}: ${processedRecords} records`);
      } catch (error) {
        failedInstruments++;

        await markImportItemFailed(item.id, error);

        console.error(`[TSETMC] Failed ${item.symbol ?? item.source_id}`, error);
      }
    }

    const summary = await db.query<{
      total: number;
      completed: number;
      failed: number;
      pending: number;
    }>(
      `
        SELECT
          COUNT(*)::int AS total,

          COUNT(*) FILTER (
            WHERE status = 'completed'
          )::int AS completed,

          COUNT(*) FILTER (
            WHERE status = 'failed'
          )::int AS failed,

          COUNT(*) FILTER (
            WHERE status = 'pending'
          )::int AS pending

        FROM raw.import_run_items
        WHERE import_run_id = $1;
      `,
      [importRunId]
    );

    const result = summary.rows[0];

    await db.query(
      `
        UPDATE raw.import_runs
        SET
          finished_at = now(),
          status = CASE
            WHEN $2 = 0 AND $3 = 0
              THEN 'completed'
            ELSE 'completed_with_errors'
          END,
          total_records = $1,
          processed_records = $2,
          failed_records = $3
        WHERE id = $4;
      `,
      [result.total, result.completed, result.failed, importRunId]
    );

    return {
      importRunId,

      totalInstruments: result.total,

      processedInstruments: result.completed,

      failedInstruments: result.failed,

      pendingInstruments: result.pending
    };
  }
}
