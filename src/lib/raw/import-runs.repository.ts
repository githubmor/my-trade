import { db } from '@/lib/db';

export type ImportRunStatus = 'running' | 'completed' | 'failed';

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

interface ImportRunRow {
  id: number;
  source: string;
  import_type: string;
  started_at: Date;
  finished_at: Date | null;
  status: ImportRunStatus;
  total_records: number;
  processed_records: number;
  failed_records: number;
  error_message: string | null;
  created_at: Date;
}

function mapImportRun(row: ImportRunRow): ImportRun {
  return {
    id: row.id,
    source: row.source,
    importType: row.import_type,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    status: row.status,
    totalRecords: row.total_records,
    processedRecords: row.processed_records,
    failedRecords: row.failed_records,
    errorMessage: row.error_message,
    createdAt: row.created_at
  };
}

export async function createImportRun(input: CreateImportRunInput): Promise<ImportRun> {
  const result = await db.query<ImportRunRow>(
    `
      INSERT INTO raw.import_runs (
        source,
        import_type,
        status
      )
      VALUES ($1, $2, 'running')
      RETURNING
        id,
        source,
        import_type,
        started_at,
        finished_at,
        status,
        total_records,
        processed_records,
        failed_records,
        error_message,
        created_at
    `,
    [input.source, input.importType]
  );

  return mapImportRun(result.rows[0]);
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
