import { db } from '@/lib/db';

export async function createImportRunItems(importRunId: number) {
  await db.query(
    `
      INSERT INTO raw.import_run_items (
        import_run_id,
        instrument_id
      )
      SELECT
        $1,
        i.id
      FROM market.instruments i
      LEFT JOIN market.instrument_latest_data ild
        ON ild.instrument_id = i.id
      WHERE i.source = 'tsetmc'
        AND ild.instrument_id IS NULL
      ON CONFLICT (import_run_id, instrument_id)
      DO NOTHING;
    `,
    [importRunId]
  );
}

export async function getPendingImportRunItems(importRunId: number, limit: number) {
  const result = await db.query<{
    id: number;
    instrument_id: number;
    source_id: string;
    symbol: string | null;
  }>(
    `
      SELECT
        iri.id,
        iri.instrument_id,
        i.source_id,
        i.symbol
      FROM raw.import_run_items iri
      JOIN market.instruments i
        ON i.id = iri.instrument_id
      WHERE iri.import_run_id = $1
  AND iri.status = 'pending'
      ORDER BY iri.id
      LIMIT $2;
    `,
    [importRunId, limit]
  );

  return result.rows;
}

export async function markImportItemRunning(itemId: number) {
  await db.query(
    `
      UPDATE raw.import_run_items
      SET
        status = 'running',
        attempts = attempts + 1,
        started_at = now(),
        updated_at = now(),
        error_message = NULL
      WHERE id = $1;
    `,
    [itemId]
  );
}

export async function markImportItemCompleted(
  itemId: number,
  totalRecords: number,
  processedRecords: number
) {
  await db.query(
    `
      UPDATE raw.import_run_items
      SET
        status = 'completed',
        total_records = $2,
        processed_records = $3,
        finished_at = now(),
        updated_at = now()
      WHERE id = $1;
    `,
    [itemId, totalRecords, processedRecords]
  );
}

export async function markImportItemFailed(itemId: number, error: unknown) {
  await db.query(
    `
      UPDATE raw.import_run_items
      SET
        status = 'failed',
        error_message = $2,
        updated_at = now()
      WHERE id = $1;
    `,
    [itemId, error instanceof Error ? error.message : String(error)]
  );
}

export async function resetRunningImportRunItems(importRunId: number) {
  await db.query(
    `
      UPDATE raw.import_run_items
      SET
        status = 'pending',
        started_at = NULL,
        updated_at = now()
      WHERE import_run_id = $1
        AND status = 'running';
    `,
    [importRunId]
  );
}

export async function createAllImportRunItems(importRunId: number) {
  await db.query(
    `
      INSERT INTO raw.import_run_items (
        import_run_id,
        instrument_id
      )
      SELECT
        $1,
        id
      FROM market.instruments
      WHERE source = 'tsetmc'
      ON CONFLICT (import_run_id, instrument_id)
      DO NOTHING;
    `,
    [importRunId]
  );
}

export async function getImportRunItemCount(importRunId: number): Promise<number> {
  const result = await db.query<{ count: string }>(
    `
      SELECT COUNT(*)::text AS count
      FROM raw.import_run_items
      WHERE import_run_id = $1;
    `,
    [importRunId]
  );

  return Number(result.rows[0]?.count ?? 0);
}

export async function createStockAndFundImportRunItems(importRunId: number) {
  await db.query(
    `
      INSERT INTO raw.import_run_items (
        import_run_id,
        instrument_id
      )
      SELECT
        $1,
        id
      FROM market.instruments
      WHERE source = 'tsetmc'
        AND instrument_type IN ('stock', 'fund')
      ON CONFLICT (import_run_id, instrument_id)
      DO NOTHING;
    `,
    [importRunId]
  );
}

export async function createMissingStockAndFundImportRunItems(importRunId: number) {
  await db.query(
    `
      INSERT INTO raw.import_run_items (
        import_run_id,
        instrument_id
      )
      SELECT
        $1,
        i.id
      FROM market.instruments i
      LEFT JOIN market.instrument_latest_data ild
        ON ild.instrument_id = i.id
      WHERE i.source = 'tsetmc'
        AND i.instrument_type IN ('stock', 'fund')
        AND ild.instrument_id IS NULL
      ON CONFLICT (import_run_id, instrument_id)
      DO NOTHING;
    `,
    [importRunId]
  );
}
