'use client';
import useSWR from 'swr';

interface ImportRun {
  id: number;
  source: string;
  importType: string;
  startedAt: string;
  finishedAt: string | null;
  status: string;

  totalInstruments: number;
  completedInstruments: number;
  failedInstruments: number;
  pendingInstruments: number;
  runningInstruments: number;

  progress: number;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

function formatDate(value: string | null) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(value));
}

function getImportTypeLabel(importType: string) {
  switch (importType) {
    case 'historical_daily_prices':
      return 'Historical';

    case 'daily_prices':
      return 'Daily';

    default:
      return importType;
  }
}

function getImportTypeClass(importType: string) {
  switch (importType) {
    case 'historical_daily_prices':
      return 'badge-primary';

    case 'daily_prices':
      return 'badge-info';

    default:
      return 'badge-ghost';
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case 'created':
      return 'ایجاد شده';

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

    case 'failed':
      return 'ناموفق';

    default:
      return status;
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case 'running':
      return 'badge-info';

    case 'paused':
      return 'badge-warning';

    case 'stopped':
      return 'badge-neutral';

    case 'completed':
      return 'badge-success';

    case 'completed_with_errors':
      return 'badge-warning';

    case 'failed':
      return 'badge-error';

    default:
      return 'badge-ghost';
  }
}

function getProgressClass(status: string) {
  switch (status) {
    case 'completed':
      return 'progress-success';

    case 'completed_with_errors':
      return 'progress-warning';

    case 'failed':
      return 'progress-error';

    case 'paused':
      return 'progress-warning';

    case 'stopped':
      return 'progress-neutral';

    default:
      return 'progress-primary';
  }
}

export default function ImportRunsTable() {
  const fetcher = async (url: string) => {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Failed to load import runs');
    }

    return response.json();
  };

  const {
    data: runs = [],
    error,
    isLoading
  } = useSWR<ImportRun[]>('/api/data-foundation/import-runs', fetcher, {
    refreshInterval: (latestData) => {
      const hasActiveRun = latestData?.some((run) => run.status === 'running' || run.status === 'paused');

      return hasActiveRun ? 2000 : 0;
    },
    revalidateOnFocus: true
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <span className="loading loading-spinner" />
      </div>
    );
  }
  if (error) {
    return <div className="alert alert-error">خطا در دریافت تاریخچه عملیات</div>;
  }

  return (
    <div className="overflow-x-auto rounded-box bg-base-100 shadow-sm">
      <table className="table">
        <thead>
          <tr>
            <th>Run</th>
            <th>نوع</th>
            <th>وضعیت</th>
            <th>Progress</th>
            <th>Instrumentها</th>
            <th>شروع</th>
            <th>پایان</th>
          </tr>
        </thead>

        <tbody>
          {runs.map((run) => (
            <tr key={run.id}>
              <td className="font-mono">#{run.id}</td>

              <td>
                <span className={`badge ${getImportTypeClass(run.importType)}`}>
                  {getImportTypeLabel(run.importType)}
                </span>
              </td>

              <td>
                <span className={`badge ${getStatusClass(run.status)}`}>{getStatusLabel(run.status)}</span>
              </td>

              <td className="min-w-48">
                <div className="flex items-center gap-3">
                  <progress
                    className={`progress w-28 ${getProgressClass(run.status)}`}
                    value={run.progress}
                    max="100"
                  />

                  <span className="min-w-10 text-sm">{formatNumber(run.progress)}%</span>
                </div>
              </td>

              <td>
                <div className="text-sm">
                  <div>
                    {formatNumber(run.completedInstruments)} / {formatNumber(run.totalInstruments)}
                  </div>

                  {run.failedInstruments > 0 && (
                    <div className="mt-1 text-error">{formatNumber(run.failedInstruments)} خطا</div>
                  )}

                  {run.pendingInstruments > 0 && run.status === 'running' && (
                    <div className="mt-1 text-base-content/50">
                      {formatNumber(run.pendingInstruments)} باقی‌مانده
                    </div>
                  )}
                </div>
              </td>

              <td className="whitespace-nowrap text-sm">{formatDate(run.startedAt)}</td>

              <td className="whitespace-nowrap text-sm">{formatDate(run.finishedAt)}</td>
            </tr>
          ))}

          {!runs.length && (
            <tr>
              <td colSpan={7} className="py-10 text-center text-base-content/50">
                هنوز عملیات دریافت داده‌ای ثبت نشده است.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
