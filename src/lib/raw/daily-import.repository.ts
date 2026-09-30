import { db } from '@/lib/db';

export type DailyImportStatus = 'created' | 'running' | 'completed' | 'completed_with_errors' | 'failed';

export interface DailyImportRun {
  id: number;
  status: DailyImportStatus;
}

export async function createDailyImportRun(): Promise<number> {
  const result = await db.query<{ id: number }>(
    `
      INSERT INTO raw.import_runs (
        source,
        import_type,
        status
      )
      VALUES (
        'tsetmc',
        'daily_prices',
        'created'
      )
      RETURNING id;
    `
  );

  return result.rows[0].id;
}

export async function getActiveDailyImportRun(workerStartedAt: Date): Promise<DailyImportRun | null> {
  const result = await db.query<DailyImportRun>(
    `
      SELECT
        id,
        status
      FROM raw.import_runs
      WHERE source = 'tsetmc'
        AND import_type = 'daily_prices'
        AND status IN ('created', 'running')
        AND updated_at > $1
      ORDER BY id DESC
      LIMIT 1;
    `,
    [workerStartedAt]
  );

  return result.rows[0] ?? null;
}

export async function startDailyImportRun(runId: number) {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = 'running',
        started_at = now(),
        updated_at = now()
      WHERE id = $1
        AND status = 'created';
    `,
    [runId]
  );
}

export async function updateDailyImportProgress(params: {
  runId: number;
  totalInstruments: number;
  processedInstruments: number;
  failedInstruments: number;
  insertedRecords: number;
}) {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        total_records = $2,
        processed_records = $3,
        failed_records = $4,
        inserted_records = $5,
        updated_at = now()
      WHERE id = $1;
    `,
    [
      params.runId,
      params.totalInstruments,
      params.processedInstruments,
      params.failedInstruments,
      params.insertedRecords
    ]
  );
}

export async function completeDailyImportRun(params: {
  runId: number;
  status: Extract<DailyImportStatus, 'completed' | 'completed_with_errors'>;
}) {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = $2,
        finished_at = now(),
        updated_at = now()
      WHERE id = $1;
    `,
    [params.runId, params.status]
  );
}

export async function failDailyImportRun(runId: number, error: unknown) {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = 'failed',
        error_message = $2,
        finished_at = now(),
        updated_at = now()
      WHERE id = $1;
    `,
    [runId, error instanceof Error ? error.message : String(error)]
  );
}
