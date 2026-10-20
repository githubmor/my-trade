import { db } from '@/lib/db';


export type ProcessingJobType =
  | 'FEATURES'
  | 'INDICATORS'
  | 'SIGNALS'
  | 'STRATEGY'
  | 'TSETMC_ADJUSTMENTS'
  | 'PRICE_ADJUSTMENTS_APPLY'
  | 'CODAL_NOTICES';

export type ProcessingJobStatus =
  | 'CREATED'
  | 'RUNNING'
  | 'STOP_REQUESTED'
  | 'COMPLETED'
  | 'FAILED'
  | 'STOPPED';

export interface ProcessingJob {
  id: number;
  jobType: ProcessingJobType;
  targetId: number | null;
  status: ProcessingJobStatus;
  stopRequested: boolean;
  startedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  errorMessage: string | null;
  processed: number;
  skipped: number;
  failed: number;
  total: number;
  createdAt: Date;
  updatedAt: Date;
}

interface ProcessingJobRow {
  id: string;
  job_type: ProcessingJobType;
  target_id: string | null;
  status: ProcessingJobStatus;
  stop_requested: boolean;
  started_at: Date | null;
  completed_at: Date | null;
  failed_at: Date | null;
  error_message: string | null;
  processed: string;
  skipped: string;
  failed: string;
  total: string;
  created_at: Date;
  updated_at: Date;
}

function mapJob(row: ProcessingJobRow): ProcessingJob {
  return {
    id: Number(row.id),
    jobType: row.job_type,
    targetId: row.target_id === null ? null : Number(row.target_id),
    status: row.status,
    stopRequested: row.stop_requested,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    failedAt: row.failed_at,
    errorMessage: row.error_message,
    processed: Number(row.processed),
    skipped: Number(row.skipped),
    failed: Number(row.failed),
    total: Number(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function createProcessingJob(
  jobType: ProcessingJobType,
  targetId: number | null = null
): Promise<ProcessingJob> {
  const result = await db.query<ProcessingJobRow>(
    `
      INSERT INTO market.processing_jobs (
        job_type,
        target_id
      )
      VALUES ($1, $2)
      RETURNING *
    `,
    [jobType, targetId]
  );

  return mapJob(result.rows[0]);
}

export async function getActiveProcessingJob(
  jobType: ProcessingJobType,
  targetId: number | null = null
): Promise<ProcessingJob | null> {
  const result = await db.query<ProcessingJobRow>(
    `
      SELECT *
      FROM market.processing_jobs
      WHERE job_type = $1
        AND COALESCE(target_id, 0) = COALESCE($2, 0)
        AND status IN (
          'CREATED',
          'RUNNING',
          'STOP_REQUESTED'
        )
      ORDER BY created_at ASC
      LIMIT 1
    `,
    [jobType, targetId]
  );

  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function getLatestProcessingJob(
  jobType: ProcessingJobType,
  targetId: number | null = null
): Promise<ProcessingJob | null> {
  const result = await db.query<ProcessingJobRow>(
    `
      SELECT *
      FROM market.processing_jobs
      WHERE job_type = $1
        AND COALESCE(target_id, 0) = COALESCE($2, 0)
      ORDER BY created_at DESC
      LIMIT 1
    `,
    [jobType, targetId]
  );

  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function getProcessingJobById(jobId: number): Promise<ProcessingJob | null> {
  const result = await db.query<ProcessingJobRow>(
    `
      SELECT *
      FROM market.processing_jobs
      WHERE id = $1
      LIMIT 1
    `,
    [jobId]
  );

  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function claimNextProcessingJob(): Promise<ProcessingJob | null> {
  const result = await db.query<ProcessingJobRow>(
    `
      UPDATE market.processing_jobs
      SET
        status = 'RUNNING',
        started_at = NOW(),
        updated_at = NOW()
      WHERE id = (
        SELECT id
        FROM market.processing_jobs
        WHERE status = 'CREATED'
        ORDER BY created_at ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *
    `
  );

  return result.rows[0] ? mapJob(result.rows[0]) : null;
}

export async function startProcessingJob(jobId: number): Promise<void> {
  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = 'RUNNING',
        started_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
        AND status = 'CREATED'
    `,
    [jobId]
  );
}

export async function requestProcessingJobStop(jobId: number): Promise<void> {
  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = CASE
          WHEN status = 'CREATED'
            THEN 'STOPPED'
          ELSE 'STOP_REQUESTED'
        END,
        stop_requested = TRUE,
        updated_at = NOW()
      WHERE id = $1
        AND status IN (
          'CREATED',
          'RUNNING',
          'STOP_REQUESTED'
        )
    `,
    [jobId]
  );
}

export async function isProcessingJobStopRequested(jobId: number): Promise<boolean> {
  const result = await db.query<{ stop_requested: boolean }>(
    `
      SELECT stop_requested
      FROM market.processing_jobs
      WHERE id = $1
    `,
    [jobId]
  );

  return result.rows[0]?.stop_requested ?? false;
}

export async function updateProcessingJobProgress(
  jobId: number,
  result: {
    processed: number;
    skipped: number;
    failed: number;
    total: number;
  }
): Promise<void> {
  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        processed = $2,
        skipped = $3,
        failed = $4,
        total = $5,
        updated_at = NOW()
      WHERE id = $1
        AND status IN ('RUNNING', 'STOP_REQUESTED')
    `,
    [jobId, result.processed, result.skipped, result.failed, result.total]
  );
}

export async function completeProcessingJob(
  jobId: number,
  result: {
    processed: number;
    skipped: number;
    failed: number;
    total: number;
  }
): Promise<void> {
  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = 'COMPLETED',
        processed = $2,
        skipped = $3,
        failed = $4,
        total = $5,
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
    `,
    [jobId, result.processed, result.skipped, result.failed, result.total]
  );
}

export async function stopProcessingJob(
  jobId: number,
  result: {
    processed: number;
    skipped: number;
    failed: number;
    total: number;
  }
): Promise<void> {
  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = 'STOPPED',
        processed = $2,
        skipped = $3,
        failed = $4,
        total = $5,
        completed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
    `,
    [jobId, result.processed, result.skipped, result.failed, result.total]
  );
}

export async function failProcessingJob(jobId: number, error: unknown): Promise<void> {
  const errorMessage = error instanceof Error ? error.message : String(error);

  await db.query(
    `
      UPDATE market.processing_jobs
      SET
        status = 'FAILED',
        error_message = $2,
        failed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
    `,
    [jobId, errorMessage]
  );
}
