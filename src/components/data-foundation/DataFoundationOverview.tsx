'use client';

import { useEffect, useState } from 'react';

interface DataFoundationOverview {
  instruments: {
    total: number;
    withHistoricalData: number;
  };

  dailyPrices: {
    totalRows: number;
    firstDate: string | null;
    lastDate: string | null;
  };

  imports: {
    running: number;
    completed: number;
    failed: number;
    completedWithErrors: number;
  };
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

function formatDate(value: string | null) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('fa-IR').format(new Date(value));
}

export default function DataFoundationOverview() {
  const [data, setData] = useState<DataFoundationOverview | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/data-foundation/overview')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('Failed to load overview');
        }

        return response.json();
      })
      .then(setData)
      .catch((error) => {
        console.error(error);
        setError('خطا در دریافت اطلاعات');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <main className="p-6">
        <div className="loading loading-spinner loading-md" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="p-6">
        <div className="alert alert-error">{error ?? 'اطلاعاتی دریافت نشد'}</div>
      </main>
    );
  }

  const historyPercentage =
    data.instruments.total > 0
      ? Math.round((data.instruments.withHistoricalData / data.instruments.total) * 100)
      : 0;

  return (
    <main dir="rtl" className="min-h-screen bg-base-200 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Data Foundation</h1>

          <p className="mt-1 text-sm text-base-content/60">وضعیت داده‌های بازار و فرآیندهای Import</p>
        </header>

        {/* Instruments */}

        <section>
          <h2 className="mb-3 text-lg font-semibold">Instruments</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="text-sm text-base-content/60">کل Instrumentها</div>

                <div className="text-3xl font-bold">{formatNumber(data.instruments.total)}</div>
              </div>
            </div>

            <div className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="text-sm text-base-content/60">دارای سابقه تاریخی</div>

                <div className="flex items-end justify-between">
                  <div className="text-3xl font-bold">
                    {formatNumber(data.instruments.withHistoricalData)}
                  </div>

                  <div className="text-sm text-base-content/60">{historyPercentage}%</div>
                </div>

                <progress className="progress progress-primary w-full" value={historyPercentage} max="100" />
              </div>
            </div>
          </div>
        </section>

        {/* Daily Prices */}

        <section>
          <h2 className="mb-3 text-lg font-semibold">Daily Prices</h2>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="text-sm text-base-content/60">تعداد رکورد</div>

                <div className="text-3xl font-bold">{formatNumber(data.dailyPrices.totalRows)}</div>
              </div>
            </div>

            <div className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="text-sm text-base-content/60">اولین تاریخ</div>

                <div className="text-xl font-semibold">{formatDate(data.dailyPrices.firstDate)}</div>
              </div>
            </div>

            <div className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="text-sm text-base-content/60">آخرین تاریخ</div>

                <div className="text-xl font-semibold">{formatDate(data.dailyPrices.lastDate)}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Imports */}

        <section>
          <h2 className="mb-3 text-lg font-semibold">Historical Imports</h2>

          <div className="grid gap-4 md:grid-cols-4">
            <div className="stat rounded-box bg-base-100 shadow-sm">
              <div className="stat-title">Running</div>

              <div className="stat-value text-lg">{formatNumber(data.imports.running)}</div>
            </div>

            <div className="stat rounded-box bg-base-100 shadow-sm">
              <div className="stat-title">Completed</div>

              <div className="stat-value text-lg">{formatNumber(data.imports.completed)}</div>
            </div>

            <div className="stat rounded-box bg-base-100 shadow-sm">
              <div className="stat-title">Failed</div>

              <div className="stat-value text-lg">{formatNumber(data.imports.failed)}</div>
            </div>

            <div className="stat rounded-box bg-base-100 shadow-sm">
              <div className="stat-title">Completed With Errors</div>

              <div className="stat-value text-lg">{formatNumber(data.imports.completedWithErrors)}</div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
