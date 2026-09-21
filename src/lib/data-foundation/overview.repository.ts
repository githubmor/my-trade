import { db } from '@/lib/db';

export interface DataFoundationOverview {
  instruments: {
    total: number;
    withHistoricalData: number;
  };

  dailyPrices: {
    totalRows: number;
    firstDate: Date | null;
    lastDate: Date | null;
  };

  imports: {
    running: number;
    completed: number;
    failed: number;
    completedWithErrors: number;
  };
}

export async function getDataFoundationOverview(): Promise<DataFoundationOverview> {
  const result = await db.query<{
    total_instruments: number;
    instruments_with_history: number;

    daily_price_rows: number;
    first_date: Date | null;
    last_date: Date | null;

    running_imports: number;
    completed_imports: number;
    failed_imports: number;
    completed_with_errors_imports: number;
  }>(`
    SELECT
      (
        SELECT COUNT(*)::int
        FROM market.instruments
        WHERE source = 'tsetmc'
      ) AS total_instruments,

      (
        SELECT COUNT(DISTINCT instrument_id)::int
        FROM market.daily_prices
      ) AS instruments_with_history,

      (
        SELECT COUNT(*)::int
        FROM market.daily_prices
      ) AS daily_price_rows,

      (
        SELECT MIN(trading_date)
        FROM market.daily_prices
      ) AS first_date,

      (
        SELECT MAX(trading_date)
        FROM market.daily_prices
      ) AS last_date,

      (
        SELECT COUNT(*)::int
        FROM raw.import_runs
        WHERE status = 'running'
      ) AS running_imports,

      (
        SELECT COUNT(*)::int
        FROM raw.import_runs
        WHERE status = 'completed'
      ) AS completed_imports,

      (
        SELECT COUNT(*)::int
        FROM raw.import_runs
        WHERE status = 'failed'
      ) AS failed_imports,

      (
        SELECT COUNT(*)::int
        FROM raw.import_runs
        WHERE status = 'completed_with_errors'
      ) AS completed_with_errors_imports;
  `);

  const row = result.rows[0];

  return {
    instruments: {
      total: row.total_instruments,
      withHistoricalData: row.instruments_with_history
    },

    dailyPrices: {
      totalRows: row.daily_price_rows,
      firstDate: row.first_date,
      lastDate: row.last_date
    },

    imports: {
      running: row.running_imports,
      completed: row.completed_imports,
      failed: row.failed_imports,
      completedWithErrors: row.completed_with_errors_imports
    }
  };
}
