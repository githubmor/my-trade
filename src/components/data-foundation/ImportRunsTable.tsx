'use client';

import { useEffect, useState } from 'react';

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
  if (!value) return '-';

  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(new Date(value));
}

function getStatusLabel(status: string) {
  switch (status) {
    case 'running':
      return 'در حال اجرا';

    case 'completed':
      return 'تکمیل شده';

    case 'completed_with_errors':
      return 'تکمیل با خطا';

    case 'failed':
      return 'ناموفق';

    case 'created':
      return 'ایجاد شده';

    default:
      return status;
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case 'running':
      return 'badge-info';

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

export default function ImportRunsTable() {
  const [runs, setRuns] = useState<ImportRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/data-foundation/import-runs')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Failed to load import runs');
        }

        return response.json();
      })
      .then(setRuns)
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <span className="loading loading-spinner" />
      </div>
    );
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

              <td>{run.importType}</td>

              <td>
                <span className={`badge ${getStatusClass(run.status)}`}>{getStatusLabel(run.status)}</span>
              </td>

              <td className="min-w-40">
                <div className="flex items-center gap-2">
                  <progress className="progress progress-primary w-24" value={run.progress} max="100" />

                  <span className="text-sm">{formatNumber(run.progress)}%</span>
                </div>
              </td>

              <td>
                <div className="text-sm">
                  <div>
                    {formatNumber(run.completedInstruments)} / {formatNumber(run.totalInstruments)}
                  </div>

                  {run.failedInstruments > 0 && (
                    <div className="text-error">{formatNumber(run.failedInstruments)} خطا</div>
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
                هنوز Importای ثبت نشده است.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
