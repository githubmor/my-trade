'use client';

import useSWR from 'swr';

interface ImportRun {
  id: number;
  status: string;
  importType: string;

  totalInstruments: number;
  completedInstruments: number;
  failedInstruments: number;
  pendingInstruments: number;
  runningInstruments: number;

  progress: number;
}

async function fetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

function statusLabel(status: string) {
  switch (status) {
    case 'running':
      return 'در حال اجرا';

    case 'paused':
      return 'متوقف موقت';

    case 'stopped':
      return 'متوقف شده';

    case 'completed':
      return 'تکمیل شده';

    case 'completed_with_errors':
      return 'تکمیل با خطا';

    default:
      return status;
  }
}

function statusClass(status: string) {
  switch (status) {
    case 'running':
      return 'badge-info';

    case 'paused':
      return 'badge-warning';

    case 'completed':
      return 'badge-success';

    case 'completed_with_errors':
      return 'badge-warning';

    case 'stopped':
      return 'badge-neutral';

    default:
      return 'badge-ghost';
  }
}

export default function HistoricalBackfillControl() {
  const {
    data: runs,
    isLoading,
    mutate
  } = useSWR<ImportRun[]>('/api/data-foundation/import-runs', fetcher, {
    refreshInterval: (runs) => {
      const currentRun = runs?.find((run) => run.importType === 'historical_daily_prices');

      return currentRun?.status === 'running' ? 2000 : 0;
    },

    revalidateOnFocus: true
  });

  const handleReimport = async () => {
    const confirmed = window.confirm(
      'آیا مطمئن هستید می‌خواهید سابقه تاریخی تمام Instrumentها دوباره دریافت شود؟ این عملیات ممکن است زمان زیادی طول بکشد.'
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch('/api/import/historical/reimport', {
        method: 'POST'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? 'Failed to start historical re-import');
      }

      await mutate();
    } catch (error) {
      console.error('[TSETMC] Failed to start historical re-import', error);

      window.alert(error instanceof Error ? error.message : 'خطا در شروع بازدریافت سابقه تاریخی');
    }
  };

  const run = runs?.find((run) => run.importType === 'historical_daily_prices') ?? null;

  async function startOrResume() {
    const response = await fetch('/api/import/historical/start', {
      method: 'POST'
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);

      throw new Error(body?.error ?? 'Failed to start historical import');
    }

    const result = await response.json();

    console.log('[TSETMC] Start result:', result);

    await mutate();
  }

  async function control(action: 'pause' | 'stop') {
    if (!run) {
      return;
    }

    try {
      const response = await fetch(`/api/import/historical/${run.id}/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action
        })
      });

      if (!response.ok) {
        throw new Error('Failed to control import');
      }

      await mutate();
    } catch (error) {
      console.error(error);
    }
  }

  if (isLoading) {
    return (
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <div className="flex justify-center">
            <span className="loading loading-spinner" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="card-title">Historical Backfill</h2>

            <p className="text-sm text-base-content/60">دریافت سابقه تاریخی Instrumentها</p>
          </div>

          {run && <span className={`badge ${statusClass(run.status)}`}>{statusLabel(run.status)}</span>}
        </div>

        {!run ? (
          <div className="rounded-box border border-dashed border-base-300 p-6 text-center">
            <p className="mb-4 text-sm text-base-content/60">هنوز Backfill اجرا نشده است.</p>

            <button className="btn btn-primary" onClick={startOrResume}>
              ▶ شروع Backfill
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-sm text-base-content/60">Run #{run.id}</div>

                <div className="mt-1 text-2xl font-bold">
                  {run.completedInstruments.toLocaleString('fa-IR')} /{' '}
                  {run.totalInstruments.toLocaleString('fa-IR')}
                </div>
              </div>

              <div className="text-lg font-semibold">{run.progress.toLocaleString('fa-IR')}٪</div>
            </div>

            <progress className="progress progress-primary w-full" value={run.progress} max="100" />

            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-box bg-base-200 p-3">
                <div className="text-success">تکمیل شده</div>

                <strong>{run.completedInstruments.toLocaleString('fa-IR')}</strong>
              </div>

              <div className="rounded-box bg-base-200 p-3">
                <div className="text-warning">در انتظار</div>

                <strong>{run.pendingInstruments.toLocaleString('fa-IR')}</strong>
              </div>

              <div className="rounded-box bg-base-200 p-3">
                <div className="text-error">خطا</div>

                <strong>{run.failedInstruments.toLocaleString('fa-IR')}</strong>
              </div>
            </div>

            <div className="card-actions justify-end">
              {run.status === 'running' && (
                <>
                  <button className="btn btn-warning" onClick={() => control('pause')}>
                    ⏸ توقف موقت
                  </button>

                  <button className="btn btn-error btn-outline" onClick={() => control('stop')}>
                    ⛔ خاتمه
                  </button>
                </>
              )}

              {run.status === 'paused' && (
                <>
                  <button className="btn btn-primary" onClick={startOrResume}>
                    ▶ ادامه
                  </button>

                  <button className="btn btn-error btn-outline" onClick={() => control('stop')}>
                    ⛔ خاتمه
                  </button>
                </>
              )}

              {(run.status === 'completed' ||
                run.status === 'completed_with_errors' ||
                run.status === 'stopped') && (
                <button className="btn btn-primary" onClick={startOrResume}>
                  ▶ شروع Backfill جدید
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-warning"
                onClick={handleReimport}
                disabled={run.status === 'running'}
              >
                بازدریافت کل سابقه
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
