'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';

type JobType = 'INDICATORS' | 'SIGNALS' | 'STRATEGY' | 'TSETMC_ADJUSTMENTS';

type JobStatus = 'CREATED' | 'RUNNING' | 'STOP_REQUESTED' | 'COMPLETED' | 'FAILED' | 'STOPPED';

interface ProcessingJob {
  id: number;
  jobType: JobType;
  targetId: number | null;
  status: JobStatus;
  stopRequested: boolean;
  processed: number;
  skipped: number;
  failed: number;
  total: number;
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  errorMessage: string | null;
}

interface ProcessingJobControlProps {
  jobType: JobType;
  title: string;
  description?: string;
  targetId?: number | null;
}

const fetcher = async (url: string) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed to load processing job');
  }

  return response.json();
};

export function ProcessingJobControl({
  jobType,
  title,
  description,
  targetId = null
}: ProcessingJobControlProps) {
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    params.set('jobType', jobType);

    if (jobType === 'STRATEGY' && targetId !== null) {
      params.set('targetId', String(targetId));
    }

    return `/api/market/jobs?${params.toString()}`;
  }, [jobType, targetId]);

  const { data: job, mutate } = useSWR<ProcessingJob | null>(query, fetcher, {
    refreshInterval: (latestJob) =>
      latestJob && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(latestJob.status) ? 2000 : 0,
    revalidateOnFocus: false
  });

  const isActive = job && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(job.status);

  const canStart = !isStarting && !isActive && (jobType !== 'STRATEGY' || targetId !== null);

  const completedUnits = job ? job.processed + job.skipped + job.failed : 0;
  const progress = job && job.total > 0 ? Math.min(100, Math.round((completedUnits / job.total) * 100)) : 0;

  async function startJob() {
    if (!canStart) {
      return;
    }

    setError(null);
    setIsStarting(true);

    try {
      const response = await fetch('/api/market/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          jobType,
          targetId: jobType === 'STRATEGY' ? targetId : null
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? 'Failed to start job');
      }

      await mutate();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to start job');
    } finally {
      setIsStarting(false);
    }
  }

  async function stopJob() {
    if (!job || isStopping) {
      return;
    }

    setError(null);
    setIsStopping(true);

    try {
      const response = await fetch(`/api/market/jobs/${job.id}/stop`, {
        method: 'POST'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? 'Failed to stop job');
      }

      await mutate();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to stop job');
    } finally {
      setIsStopping(false);
    }
  }

  function getStatusLabel(status?: JobStatus) {
    switch (status) {
      case 'CREATED':
        return 'در صف اجرا';

      case 'RUNNING':
        return 'در حال اجرا';

      case 'STOP_REQUESTED':
        return 'در حال توقف';

      case 'COMPLETED':
        return 'تکمیل شد';

      case 'FAILED':
        return 'ناموفق';

      case 'STOPPED':
        return 'متوقف شد';

      default:
        return 'آماده اجرا';
    }
  }

  function getStatusClass(status?: JobStatus) {
    switch (status) {
      case 'RUNNING':
        return 'badge-info';

      case 'STOP_REQUESTED':
        return 'badge-warning';

      case 'COMPLETED':
        return 'badge-success';

      case 'FAILED':
        return 'badge-error';

      case 'STOPPED':
        return 'badge-warning';

      default:
        return 'badge-ghost';
    }
  }

  return (
    <section className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>

            {description && <p className="mt-1 text-sm text-base-content/60">{description}</p>}
          </div>

          {job && <span className={`badge ${getStatusClass(job.status)}`}>{getStatusLabel(job.status)}</span>}
        </div>

        {job && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-base-content/60">پیشرفت</span>

              <span className="font-medium">
                {completedUnits} / {job.total}
              </span>
            </div>

            <progress className="progress progress-info w-full" value={progress} max="100" />

            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-lg bg-base-200 p-3">
                <div className="text-base-content/50">پردازش شده</div>
                <div className="mt-1 font-semibold">{job.processed}</div>
              </div>

              <div className="rounded-lg bg-base-200 p-3">
                <div className="text-base-content/50">رد شده</div>
                <div className="mt-1 font-semibold">{job.skipped}</div>
              </div>

              <div className="rounded-lg bg-base-200 p-3">
                <div className="text-base-content/50">خطا</div>
                <div className="mt-1 font-semibold">{job.failed}</div>
              </div>
            </div>
          </div>
        )}

        {error && <div className="alert alert-error text-sm">{error}</div>}

        {job?.status === 'FAILED' && job.errorMessage && (
          <div className="alert alert-error text-sm">{job.errorMessage}</div>
        )}

        <div className="flex justify-end gap-2">
          {isActive ? (
            <button
              type="button"
              className="btn btn-warning"
              disabled={isStopping || job.status === 'STOP_REQUESTED'}
              onClick={stopJob}
            >
              {isStopping || job.status === 'STOP_REQUESTED' ? 'در حال توقف...' : 'توقف'}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!canStart} onClick={startJob}>
              {isStarting ? 'در حال شروع...' : 'شروع پردازش'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
