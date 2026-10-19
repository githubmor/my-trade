'use client';

import { useEffect, useState } from 'react';

interface DataFoundationOverview {
  instruments: { total: number; withHistoricalData: number };
  dailyPrices: { totalRows: number; firstDate: string | null; lastDate: string | null };
  imports: { running: number; completed: number; failed: number; completedWithErrors: number };
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fa-IR').format(new Date(value));
}

export default function DataFoundationOverview() {
  const [data, setData] = useState<DataFoundationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/data-foundation/overview', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Failed to load overview');
        return response.json();
      })
      .then(setData)
      .catch((cause) => {
        console.error(cause);
        setError('خطا در دریافت آمار داده‌های بازار');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center p-8"><span className="loading loading-spinner loading-md" /></div>;
  if (error || !data) return <div className="alert alert-error">{error ?? 'اطلاعاتی دریافت نشد'}</div>;

  const coverage = data.instruments.total
    ? Math.round((data.instruments.withHistoricalData / data.instruments.total) * 100)
    : 0;
  const metrics = [
    { label: 'نمادهای شناخته‌شده', value: data.instruments.total, icon: '◫' },
    { label: 'نمادهای دارای تاریخچه', value: data.instruments.withHistoricalData, icon: '⌁' },
    { label: 'رکورد قیمت روزانه', value: data.dailyPrices.totalRows, icon: '▤' }
  ];

  return (
    <div dir="rtl" className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-3">
        {metrics.map((metric, index) => (
          <div key={metric.label} className="rounded-2xl border border-base-300 bg-base-200/50 p-4 sm:p-5">
            <div className="flex items-center justify-between text-sm text-base-content/60">
              <span>{metric.label}</span>
              <span className={`flex size-9 items-center justify-center rounded-xl ${index === 1 ? 'bg-cyan-500/10 text-cyan-700' : index === 2 ? 'bg-violet-500/10 text-violet-700' : 'bg-base-300/70'}`}>{metric.icon}</span>
            </div>
            <div className="mt-4 text-3xl font-bold tracking-tight">{formatNumber(metric.value)}</div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-base-300 bg-base-200/50 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h3 className="font-semibold">پوشش تاریخچه</h3><p className="mt-1 text-xs text-base-content/55">نمادهایی که حداقل یک رکورد قیمت دارند</p></div>
          <strong className="text-2xl">{coverage.toLocaleString('fa-IR')}٪</strong>
        </div>
        <progress className="progress progress-primary mt-4 h-2 w-full" value={coverage} max="100" />
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-base-content/50">
          <span>از {formatNumber(data.instruments.total)} نماد</span>
          <span>بازهٔ داده: {formatDate(data.dailyPrices.firstDate)} تا {formatDate(data.dailyPrices.lastDate)}</span>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-base-content/65">وضعیت اجراهای دریافت</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['در حال اجرا', data.imports.running, 'text-info'],
            ['تکمیل‌شده', data.imports.completed, 'text-success'],
            ['تکمیل با خطا', data.imports.completedWithErrors, 'text-warning'],
            ['ناموفق', data.imports.failed, 'text-error']
          ].map(([label, value, color]) => (
            <div key={String(label)} className="flex items-center justify-between rounded-xl border border-base-300 bg-base-200/50 px-4 py-3">
              <span className="text-sm text-base-content/60">{label}</span>
              <strong className={`text-lg ${color}`}>{formatNumber(Number(value))}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
