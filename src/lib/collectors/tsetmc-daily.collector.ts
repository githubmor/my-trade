import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';
import { normalizeDailyPrice } from '@/lib/normalizers/daily-price.normalizer';

import { getInstrumentsWithHistory } from '@/lib/market/daily-prices.repository';

import { insertSourceRecord } from '@/lib/raw/source-records.repository';
import { updateDailyImportProgress } from '@/lib/raw/daily-import.repository';
import { upsertDailyPrice } from '@/lib/market/daily-prices.repository';
import { withRetry } from '../importers/historical-data.importer';
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export class TsetmcDailyCollector {
  private readonly source = new TsetmcSource();

  async collect(runId: number) {
    const instruments = await getInstrumentsWithHistory();

    const totalInstruments = instruments.length;

    let processedInstruments = 0;
    let failedInstruments = 0;
    let insertedRecords = 0;

    for (const instrument of instruments) {
      try {
        if (!instrument.lastAvailableDate) {
          continue;
        }

        const records = await withRetry(() => this.source.getDailyPrices(instrument.sourceId));

        const sourceRecordId = await insertSourceRecord({
          source: this.source.name,
          endpoint: 'ClosingPrice/GetClosingPriceDailyList',
          sourceId: instrument.sourceId,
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

        insertedRecords += instrumentRecords;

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
        console.error(`[TSETMC] Daily update failed ${instrument.symbol ?? instrument.sourceId}`, error);
      }
      await sleep(300);
    }

    return {
      totalInstruments,
      processedInstruments,
      failedInstruments,
      insertedRecords
    };
  }
}
