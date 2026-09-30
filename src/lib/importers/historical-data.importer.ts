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
import { createImportRun, getImportRunStatus, updateImportRun } from '../raw/import-runs.repository';

export async function withRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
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

  async createRun(): Promise<number> {
    const importRunId = await createImportRun({
      source: 'tsetmc',
      importType: 'historical_daily_prices'
    });

    await createImportRunItems(importRunId);

    return importRunId;
  }

  async processRun(importRunId: number) {
    await resetRunningImportRunItems(importRunId);

    let processed = 0;
    let failed = 0;

    while (true) {
      const status = await getImportRunStatus(importRunId);

      if (status === 'paused' || status === 'stopped') {
        console.log(`[TSETMC] Worker stopped because run ${importRunId} is ${status}`);

        break;
      }

      if (status !== 'running') {
        throw new Error(`Unexpected import run status: ${status}`);
      }
      const items = await getPendingImportRunItems(importRunId, 1);

      if (!items.length) {
        break;
      }

      const item = items[0];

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

        await markImportItemCompleted(item.id, records.length, processedRecords);

        processed++;

        // مهم: progress را حین اجرا آپدیت کن
        await updateRunProgress(importRunId);

        console.log(`[TSETMC] Completed ${item.symbol ?? item.source_id}: ${processedRecords} records`);

        const nextStatus = await getImportRunStatus(importRunId);

        if (nextStatus === 'paused' || nextStatus === 'stopped') {
          console.log(
            `[TSETMC] Worker paused/stopped after completing item ${item.id}; run ${importRunId} is ${nextStatus}`
          );

          break;
        }
      } catch (error) {
        await markImportItemFailed(item.id, error);

        failed++;

        await updateRunProgress(importRunId);

        console.error(`[TSETMC] Failed ${item.symbol ?? item.source_id}`, error);
      }
    }

    const finalStatus = await getImportRunStatus(importRunId);

    if (finalStatus === 'running') {
      await updateRunProgress(importRunId);
    }

    return {
      processed,
      failed
    };
  }
}

async function updateRunProgress(importRunId: number) {
  const result = await db.query<{
    total: number;
    completed: number;
    failed: number;
    pending: number;
    running: number;
  }>(
    `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
        COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COUNT(*) FILTER (WHERE status = 'running')::int AS running
      FROM raw.import_run_items
      WHERE import_run_id = $1;
    `,
    [importRunId]
  );

  const progress = result.rows[0];

  const finished = progress.pending === 0 && progress.running === 0;

  if (finished) {
    await updateImportRun(importRunId, {
      status: progress.failed > 0 ? 'completed_with_errors' : 'completed',
      totalRecords: progress.total,
      processedRecords: progress.completed,
      failedRecords: progress.failed
    });
  } else {
    await db.query(
      `
        UPDATE raw.import_runs
        SET
          total_records = $2,
          processed_records = $3,
          failed_records = $4,
          updated_at = now()
        WHERE id = $1;
      `,
      [importRunId, progress.total, progress.completed, progress.failed]
    );
  }

  return progress;
}