import { db } from '@/lib/db';

export interface CreateImportRunInput {
  source: string;
  importType: string;
}

export interface ImportRun {
  id: number;
  source: string;
  importType: string;
  startedAt: Date;
  finishedAt: Date | null;
  status: ImportRunStatus;
  totalRecords: number;
  processedRecords: number;
  failedRecords: number;
  errorMessage: string | null;
  createdAt: Date;
}

export async function updateImportRunProgress(
  id: number,
  progress: {
    totalRecords?: number;
    processedRecords?: number;
    failedRecords?: number;
  }
): Promise<void> {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        total_records = COALESCE($2, total_records),
        processed_records = COALESCE($3, processed_records),
        failed_records = COALESCE($4, failed_records)
      WHERE id = $1
    `,
    [id, progress.totalRecords ?? null, progress.processedRecords ?? null, progress.failedRecords ?? null]
  );
}

export async function completeImportRun(id: number): Promise<void> {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = 'completed',
        finished_at = now()
      WHERE id = $1
    `,
    [id]
  );
}

export async function failImportRun(id: number, errorMessage: string): Promise<void> {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = 'failed',
        finished_at = now(),
        error_message = $2
      WHERE id = $1
    `,
    [id, errorMessage]
  );
}

export async function createImportRun(params: { source: string; importType: string }) {
  const result = await db.query<{ id: number }>(
    `
      INSERT INTO raw.import_runs (
        source,
        import_type,
        status
      )
      VALUES ($1, $2, 'created')
      RETURNING id;
    `,
    [params.source, params.importType]
  );

  return result.rows[0].id;
}

export async function updateImportRun(
  importRunId: number,
  params: {
    status: string;
    totalRecords?: number;
    processedRecords?: number;
    failedRecords?: number;
    errorMessage?: string | null;
  }
) {
  await db.query(
    `
      UPDATE raw.import_runs
      SET
        status = $2,
        total_records = COALESCE($3, total_records),
        processed_records = COALESCE($4, processed_records),
        failed_records = COALESCE($5, failed_records),
        error_message = $6,
        finished_at = CASE
          WHEN $2 IN (
            'completed',
            'completed_with_errors',
            'failed'
          )
          THEN now()
          ELSE finished_at
        END
      WHERE id = $1;
    `,
    [
      importRunId,
      params.status,
      params.totalRecords ?? null,
      params.processedRecords ?? null,
      params.failedRecords ?? null,
      params.errorMessage ?? null
    ]
  );
}

export async function getImportRunStatus(importRunId: number): Promise<string | null> {
  const result = await db.query<{ status: string }>(
    `
      SELECT status
      FROM raw.import_runs
      WHERE id = $1;
    `,
    [importRunId]
  );

  return result.rows[0]?.status ?? null;
}

export async function setImportRunStatus(importRunId: number, status: 'running' | 'paused' | 'stopped') {
  const result = await db.query<{
    status: string;
  }>(
    `
      UPDATE raw.import_runs
      SET
        status = $2,
        updated_at = now()
      WHERE id = $1
        AND status IN (
          'created',
          'running',
          'paused'
        )
      RETURNING status;
    `,
    [importRunId, status]
  );

  return result.rows[0]?.status ?? null;
}

export async function getActiveImportRun() {
  const result = await db.query<{
    id: number;
    status: string;
  }>(
    `
      SELECT
        id,
        status
      FROM raw.import_runs
      WHERE source = 'tsetmc'
        AND import_type = 'historical_daily_prices'
        AND status IN (
          'created',
          'running',
          'paused'
        )
      ORDER BY id DESC
      LIMIT 1;
    `
  );

  return result.rows[0] ?? null;
}

export async function getWorkerImportRun(workerStartedAt: Date) {
  const result = await db.query<{
    id: number;
    status: string;
  }>(
    `
      SELECT
        id,
        status
      FROM raw.import_runs
      WHERE source = 'tsetmc'
        AND import_type = 'historical_daily_prices'
        AND status IN (
          'created',
          'running',
          'paused'
        )
        AND updated_at > $1
      ORDER BY id DESC
      LIMIT 1;
    `,
    [workerStartedAt]
  );

  return result.rows[0] ?? null;
}

export type ImportRunStatus =
  | 'created'
  | 'running'
  | 'paused'
  | 'stopped'
  | 'completed'
  | 'completed_with_errors'
  | 'failed';

export type ImportRunAction = 'start' | 'pause' | 'resume' | 'stop';

export async function transitionImportRun(importRunId: number, action: ImportRunAction) {
  const result = await db.query<{
    status: ImportRunStatus;
  }>(
    `
      SELECT status
      FROM raw.import_runs
      WHERE id = $1;
    `,
    [importRunId]
  );

  const currentStatus = result.rows[0]?.status;

  if (!currentStatus) {
    throw new Error(`Import run ${importRunId} not found`);
  }

  const transitions: Record<ImportRunAction, Partial<Record<ImportRunStatus, ImportRunStatus>>> = {
    start: {
      created: 'running'
    },

    pause: {
      running: 'paused'
    },

    resume: {
      paused: 'running'
    },

    stop: {
      created: 'stopped',
      running: 'stopped',
      paused: 'stopped'
    }
  };

  const nextStatus = transitions[action][currentStatus];

  if (!nextStatus) {
    throw new Error(`Cannot ${action} import run ${importRunId} from status ${currentStatus}`);
  }

  const updatedResult = await db.query<{
    status: ImportRunStatus;
    updated_at: Date;
  }>(
    `
      UPDATE raw.import_runs
      SET
        status = $2,
        updated_at = now(),
        finished_at = CASE
          WHEN $2 = 'stopped'
          THEN now()
          ELSE finished_at
        END
      WHERE id = $1
      RETURNING status, updated_at;
    `,
    [importRunId, nextStatus]
  );

  const updatedRun = updatedResult.rows[0];

  if (!updatedRun) {
    throw new Error(`Failed to update import run ${importRunId}`);
  }

  return updatedRun.status;
}
