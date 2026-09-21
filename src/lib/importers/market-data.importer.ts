import { db } from '@/lib/db';
import type { MarketDataImporter, ImportResult } from '@/lib/importer.types';
import { upsertInstrument } from '@/lib/market/instruments.repository';
import { normalizeInstrument } from '@/lib/normalizers/instrument.normalizer';
import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';

export class TsetmcMarketDataImporter implements MarketDataImporter {
  private readonly source = new TsetmcSource();

  async importInstruments(): Promise<ImportResult> {
    const startedAt = new Date();

    const runResult = await db.query<{ id: number }>(
      `
        INSERT INTO raw.import_runs (
          source,
          import_type,
          started_at,
          status
        )
        VALUES ($1, $2, $3, $4)
        RETURNING id;
      `,
      [this.source.name, 'instruments', startedAt, 'running']
    );

    const importRunId = runResult.rows[0].id;

    let processedRecords = 0;
    let failedRecords = 0;

    try {
      const rawInstruments = await this.source.getInstruments();

      for (const rawInstrument of rawInstruments) {
        try {
          const normalized = normalizeInstrument(rawInstrument);

          await upsertInstrument(normalized);

          processedRecords++;
        } catch (error) {
          failedRecords++;

          console.error('Failed to import instrument:', rawInstrument.insCode, error);
        }
      }

      await db.query(
        `
          UPDATE raw.import_runs
          SET
            finished_at = now(),
            status = $1,
            total_records = $2,
            processed_records = $3,
            failed_records = $4
          WHERE id = $5;
        `,
        [
          failedRecords === 0 ? 'completed' : 'completed_with_errors',
          rawInstruments.length,
          processedRecords,
          failedRecords,
          importRunId
        ]
      );

      return {
        importRunId,
        totalRecords: rawInstruments.length,
        processedRecords,
        failedRecords
      };
    } catch (error) {
      await db.query(
        `
          UPDATE raw.import_runs
          SET
            finished_at = now(),
            status = 'failed',
            error_message = $1,
            processed_records = $2,
            failed_records = $3
          WHERE id = $4;
        `,
        [error instanceof Error ? error.message : String(error), processedRecords, failedRecords, importRunId]
      );

      throw error;
    }
  }

  async importDailyPrices(): Promise<ImportResult> {
    throw new Error('Not implemented');
  }
}
