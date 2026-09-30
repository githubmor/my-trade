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
  }>(
    `
      SELECT
        r.id,
        r.source,
        r.import_type,
        r.started_at,
        r.finished_at,
        r.status,

        CASE
          WHEN r.import_type = 'historical_daily_prices'
            THEN COUNT(i.id)::int
          ELSE r.total_records
        END AS total_instruments,

        CASE
          WHEN r.import_type = 'historical_daily_prices'
            THEN COUNT(i.id) FILTER (
              WHERE i.status = 'completed'
            )::int
          ELSE r.processed_records
        END AS completed_instruments,

        CASE
          WHEN r.import_type = 'historical_daily_prices'
            THEN COUNT(i.id) FILTER (
              WHERE i.status = 'failed'
            )::int
          ELSE r.failed_records
        END AS failed_instruments,

        CASE
          WHEN r.import_type = 'historical_daily_prices'
            THEN COUNT(i.id) FILTER (
              WHERE i.status = 'pending'
            )::int
          ELSE GREATEST(
            r.total_records
            - r.processed_records
            - r.failed_records,
            0
          )
        END AS pending_instruments,

        CASE
          WHEN r.import_type = 'historical_daily_prices'
            THEN COUNT(i.id) FILTER (
              WHERE i.status = 'running'
            )::int
          ELSE 0
        END AS running_instruments

      FROM raw.import_runs r

      LEFT JOIN raw.import_run_items i
        ON i.import_run_id = r.id
       AND r.import_type = 'historical_daily_prices'

      WHERE
        r.source = 'tsetmc'
        AND r.import_type IN (
          'historical_daily_prices',
          'daily_prices'
        )

      GROUP BY
        r.id,
        r.source,
        r.import_type,
        r.started_at,
        r.finished_at,
        r.status,
        r.total_records,
        r.processed_records,
        r.failed_records

      ORDER BY r.id DESC;
    `
  );

  return result.rows.map((row) => {
    const total = Number(row.total_instruments);
    const completed = Number(row.completed_instruments);

    const progress = total === 0 ? 0 : Math.round((completed / total) * 100);

    return {
      id: Number(row.id),
      source: row.source,
      importType: row.import_type,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      status: row.status,

      totalInstruments: total,
      completedInstruments: completed,
      failedInstruments: Number(row.failed_instruments),
      pendingInstruments: Number(row.pending_instruments),
      runningInstruments: Number(row.running_instruments),

      progress
    };
  });
}
