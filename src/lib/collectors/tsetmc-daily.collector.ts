import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';
import { normalizeDailyPrice } from '@/lib/normalizers/daily-price.normalizer';

import { getInstrumentsWithHistory } from '@/lib/market/daily-prices.repository';

import { insertSourceRecord } from '@/lib/raw/source-records.repository';
import { getDailyImportRunStatus, updateDailyImportProgress } from '@/lib/raw/daily-import.repository';
import { upsertDailyPrice } from '@/lib/market/daily-prices.repository';
import { withRetry } from '../importers/historical-data.importer';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface DailyCollectResult {
  totalInstruments: number;
  processedInstruments: number;
  failedInstruments: number;
  insertedRecords: number;
  status: 'completed' | 'completed_with_errors' | 'paused' | 'stopped';
}

export class TsetmcDailyCollector {
  private readonly source = new TsetmcSource();

  async collect(runId: number): Promise<DailyCollectResult> {
    const instruments = await getInstrumentsWithHistory();

    const totalInstruments = instruments.length;

    let processedInstruments = 0;
    let failedInstruments = 0;
    let insertedRecords = 0;

    for (const instrument of instruments) {
      const runStatus = await getDailyImportRunStatus(runId);

      if (runStatus === 'paused' || runStatus === 'stopped') {
        console.log(
          `[TSETMC] Daily run ${runId} stopped before instrument ${instrument.sourceId}; status=${runStatus}`
        );

        return {
          totalInstruments,
          processedInstruments,
          failedInstruments,
          insertedRecords,
          status: runStatus
        };
      }

      try {
        if (!instrument.lastAvailableDate) {
          processedInstruments++;

          await updateDailyImportProgress({
            runId,
            totalInstruments,
            processedInstruments,
            failedInstruments,
            insertedRecords
          });

          continue;
        }

        const records = await withRetry(() => this.source.getDailyPrices(instrument.sourceId));

        const sourceRecordId = await insertSourceRecord({
          source: 'tsetmc',
          endpoint: 'ClosingPrice/GetClosingPriceHistory',
          sourceId: String(instrument.sourceId),
          instrumentId: instrument.dbInstrumentId,
          observedAt: new Date(),
          payload: records
        });

        let instrumentRecords = 0;

        for (const raw of records) {
          const normalized = normalizeDailyPrice(raw);

          if (normalized.tradingDate <= instrument.lastAvailableDate) {
            continue;
          }

          await upsertDailyPrice({
            instrumentId: instrument.dbInstrumentId,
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

          instrumentRecords++;
          insertedRecords++;
        }

        processedInstruments++;

        await updateDailyImportProgress({
          runId,
          totalInstruments,
          processedInstruments,
          failedInstruments,
          insertedRecords
        });

        console.log(
          `[TSETMC] Daily updated ${instrument.symbol ?? instrument.sourceId}: ${instrumentRecords} records`
        );
      } catch (error) {
        failedInstruments++;

        await updateDailyImportProgress({
          runId,
          totalInstruments,
          processedInstruments,
          failedInstruments,
          insertedRecords
        });

        console.error(`[TSETMC] Daily update failed for ${instrument.symbol ?? instrument.sourceId}:`, error);
      }

      const nextStatus = await getDailyImportRunStatus(runId);

      if (nextStatus === 'paused' || nextStatus === 'stopped') {
        console.log(
          `[TSETMC] Daily run ${runId} ${nextStatus} after instrument ${
            instrument.symbol ?? instrument.sourceId
          }`
        );

        return {
          totalInstruments,
          processedInstruments,
          failedInstruments,
          insertedRecords,
          status: nextStatus
        };
      }

      await sleep(300);
    }

    return {
      totalInstruments,
      processedInstruments,
      failedInstruments,
      insertedRecords,
      status: failedInstruments > 0 ? 'completed_with_errors' : 'completed'
    };
  }
}
