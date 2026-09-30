'use client';

import useSWR from 'swr';

interface DailyImportRun {
  id: number;
  status: 'created' | 'running' | 'paused' | 'completed' | 'completed_with_errors' | 'stopped' | 'failed';
  started_at: string | null;
  finished_at: string | null;
  total_records: number;
  processed_records: number;
  failed_records: number;
  inserted_records: number;
  error_message: string | null;
  updated_at: string;
}

type DailyImportAction = 'start' | 'pause' | 'resume' | 'stop';

const fetcher = async (url: string) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed to fetch daily import');
  }

  return response.json();
};

export default function DailyMarketUpdate() {
  const { data, isLoading, mutate } = useSWR<DailyImportRun | null>('/api/import/daily/latest', fetcher, {
    refreshInterval: (latestData) =>
      latestData?.status === 'running' || latestData?.status === 'paused' ? 2000 : 0
  });

  const isRunning = data?.status === 'running';
  const isPaused = data?.status === 'paused';

  const handleStart = async () => {
    try {
      const response = await fetch('/api/import/daily/start', {
        method: 'POST'
      });

      const result = await response.json();

      if (!response.ok && response.status !== 409) {
        throw new Error(result.error ?? 'Daily update failed');
      }

      await mutate();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'خطا در بروزرسانی روزانه');
    }
  };

  const handleControl = async (action: DailyImportAction) => {
    if (!data) {
      return;
    }

    try {
      const response = await fetch(`/api/import/daily/${data.id}/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? 'Daily import control failed');
      }

      await mutate();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'خطا در کنترل بروزرسانی روزانه');
    }
  };

  const statusBadgeClass = isRunning
    ? 'badge badge-warning'
    : isPaused
      ? 'badge badge-info'
      : data?.status === 'completed'
        ? 'badge badge-success'
        : data?.status === 'completed_with_errors'
          ? 'badge badge-warning'
          : data?.status === 'stopped'
            ? 'badge badge-neutral'
            : data?.status === 'failed'
              ? 'badge badge-error'
              : 'badge';

  const statusLabel = isRunning
    ? 'در حال اجرا'
    : isPaused
      ? 'متوقف موقت'
      : data?.status === 'completed'
        ? 'تکمیل شد'
        : data?.status === 'completed_with_errors'
          ? 'تکمیل با خطا'
          : data?.status === 'stopped'
            ? 'متوقف شد'
            : data?.status === 'failed'
              ? 'ناموفق'
              : data?.status === 'created'
                ? 'آماده اجرا'
                : (data?.status ?? '');

  return (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="card-title">بروزرسانی روزانه بازار</h2>

            <p className="text-sm text-base-content/60">دریافت آخرین داده‌های روزانه TSETMC</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isRunning && !isPaused && (
              <button type="button" className="btn btn-primary" onClick={handleStart}>
                بروزرسانی روزانه
              </button>
            )}

            {isRunning && (
              <>
                <button type="button" className="btn btn-warning" onClick={() => handleControl('pause')}>
                  توقف موقت
                </button>

                <button
                  type="button"
                  className="btn btn-error btn-outline"
                  onClick={() => handleControl('stop')}
                >
                  توقف کامل
                </button>
              </>
            )}

            {isPaused && (
              <>
                <button type="button" className="btn btn-primary" onClick={handleStart}>
                  ادامه بروزرسانی
                </button>

                <button
                  type="button"
                  className="btn btn-error btn-outline"
                  onClick={() => handleControl('stop')}
                >
                  توقف کامل
                </button>
              </>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-base-content/60">
            <span className="loading loading-spinner loading-sm" />
            در حال دریافت وضعیت...
          </div>
        ) : data ? (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="stat rounded-box bg-base-200">
                <div className="stat-title">نمادها</div>

                <div className="stat-value text-lg">{data.total_records}</div>
              </div>

              <div className="stat rounded-box bg-base-200">
                <div className="stat-title">بررسی‌شده</div>

                <div className="stat-value text-lg">{data.processed_records}</div>
              </div>

              <div className="stat rounded-box bg-base-200">
                <div className="stat-title">رکورد جدید</div>

                <div className="stat-value text-lg">{data.inserted_records}</div>
              </div>

              <div className="stat rounded-box bg-base-200">
                <div className="stat-title">خطا</div>

                <div className="stat-value text-lg">{data.failed_records}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className={statusBadgeClass}>{statusLabel}</span>

              {data.finished_at && (
                <span className="text-base-content/50">
                  آخرین اجرا: {new Date(data.finished_at).toLocaleString('fa-IR')}
                </span>
              )}
            </div>

            {data.error_message && (
              <div className="alert alert-error mt-4">
                <span>{data.error_message}</span>
              </div>
            )}
          </>
        ) : (
          <div className="mt-4 text-sm text-base-content/60">هنوز اجرای Daily Collector ثبت نشده است.</div>
        )}
      </div>
    </section>
  );
}
