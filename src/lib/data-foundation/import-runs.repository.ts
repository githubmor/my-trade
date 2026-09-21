import { db } from '@/lib/db';

export interface DataFoundationImportRun {
  id: number;
  source: string;
  importType: string;
  startedAt: Date;
  finishedAt: Date | null;
  status: string;

  totalInstruments: number;
  completedInstruments: number;
  failedInstruments: number;
  pendingInstruments: number;
  runningInstruments: number;

  progress: number;
}

export async function getImportRuns(): Promise<DataFoundationImportRun[]> {
  const result = await db.query<{
    id: number;
    source: string;
    import_type: string;
    started_at: Date;
    finished_at: Date | null;
    status: string;

    total_instruments: number;
    completed_instruments: number;
    failed_instruments: number;
    pending_instruments: number;
    running_instruments: number;
  }>(`
    SELECT
      r.id,
      r.source,
      r.import_type,
      r.started_at,
      r.finished_at,
      r.status,

      COUNT(i.id)::int AS total_instruments,

      COUNT(i.id) FILTER (
        WHERE i.status = 'completed'
      )::int AS completed_instruments,

      COUNT(i.id) FILTER (
        WHERE i.status = 'failed'
      )::int AS failed_instruments,

      COUNT(i.id) FILTER (
        WHERE i.status = 'pending'
      )::int AS pending_instruments,

      COUNT(i.id) FILTER (
        WHERE i.status = 'running'
      )::int AS running_instruments

    FROM raw.import_runs r

    LEFT JOIN raw.import_run_items i
      ON i.import_run_id = r.id

    GROUP BY
      r.id,
      r.source,
      r.import_type,
      r.started_at,
      r.finished_at,
      r.status

    ORDER BY r.id DESC;
  `);

  return result.rows.map((row) => {
    const total = row.total_instruments;

    const progress = total === 0 ? 0 : Math.round((row.completed_instruments / total) * 100);

    return {
      id: row.id,
      source: row.source,
      importType: row.import_type,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      status: row.status,

      totalInstruments: total,
      completedInstruments: row.completed_instruments,
      failedInstruments: row.failed_instruments,
      pendingInstruments: row.pending_instruments,
      runningInstruments: row.running_instruments,

      progress
    };
  });
}
