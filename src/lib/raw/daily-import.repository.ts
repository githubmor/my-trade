import { db } from '@/lib/db';

export type DailyImportStatus =
  | 'created'
  | 'running'
  | 'paused'
  | 'completed'
  | 'completed_with_errors'
  | 'stopped'
  | 'failed';

export type DailyImportAction = 'start' | 'pause' | 'resume' | 'stop';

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

/**
 * Used by API/UI.
 * Finds the current active Daily run regardless of when the worker started.
 */
export async function getActiveDailyImportRun(): Promise<DailyImportRun | null> {
  const result = await db.query<DailyImportRun>(
    `
      SELECT
        id,
        status
      FROM raw.import_runs
      WHERE source = 'tsetmc'
        AND import_type = 'daily_prices'
        AND status IN ('created', 'running', 'paused')
      ORDER BY id DESC
      LIMIT 1;
    `
  );

  return result.rows[0] ?? null;
}

/**
 * Used only by the Daily Worker.
 * The worker can only pick up runs that were created/updated
 * after this worker process started.
 */
export async function getWorkerDailyImportRun(workerStartedAt: Date): Promise<DailyImportRun | null> {
  const result = await db.query<DailyImportRun>(
    `
      SELECT
        id,
        status
      FROM raw.import_runs
      WHERE source = 'tsetmc'
        AND import_type = 'daily_prices'
        AND status IN ('created', 'running', 'paused')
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

export async function transitionDailyImportRun(
  runId: number,
  action: DailyImportAction
): Promise<DailyImportStatus> {
  const result = await db.query<{
    status: DailyImportStatus;
  }>(
    `
      SELECT status
      FROM raw.import_runs
      WHERE id = $1
        AND source = 'tsetmc'
        AND import_type = 'daily_prices';
    `,
    [runId]
  );

  const currentStatus = result.rows[0]?.status;

  if (!currentStatus) {
    throw new Error(`Daily import run ${runId} not found`);
  }

  const transitions: Record<
    'start' | 'pause' | 'resume' | 'stop',
    Partial<Record<DailyImportStatus, DailyImportStatus>>
  > = {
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
    throw new Error(`Cannot ${action} daily import run ${runId} from status ${currentStatus}`);
  }

  const updatedResult = await db.query<{
    status: DailyImportStatus;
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
      RETURNING status;
    `,
    [runId, nextStatus]
  );

  const updatedRun = updatedResult.rows[0];

  if (!updatedRun) {
    throw new Error(`Failed to update daily import run ${runId}`);
  }

  return updatedRun.status;
}

export async function getDailyImportRunStatus(runId: number): Promise<DailyImportStatus> {
  const result = await db.query<{ status: DailyImportStatus }>(
    `
      SELECT status
      FROM raw.import_runs
      WHERE id = $1
        AND source = 'tsetmc'
        AND import_type = 'daily_prices';
    `,
    [runId]
  );

  if (!result.rows[0]) {
    throw new Error(`Daily import run ${runId} not found`);
  }

  return result.rows[0].status;
}