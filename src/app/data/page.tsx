'use client';

import { useState } from 'react';

import DataFoundationOverview from '@/components/data-foundation/DataFoundationOverview';
import DailyMarketUpdate from '@/components/data-foundation/DailyMarketUpdate';
import HistoricalBackfillControl from '@/components/data-foundation/HistoricalBackfillControl';
import ImportRunsTable from '@/components/data-foundation/ImportRunsTable';
import InstrumentsTable from '@/components/data-foundation/InstrumentsTable';

type DataTab = 'overview' | 'instruments' | 'imports';

export default function DataPage() {
  const [tab, setTab] = useState<DataTab>('overview');

  return (
    <main dir="rtl" className="min-h-screen bg-base-200">
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:py-10">
        <header className="relative overflow-hidden rounded-4xl bg-linear-to-br from-cyan-950 via-slate-900 to-blue-950 p-7 text-white shadow-xl sm:p-9">
          <div className="absolute -left-12 -top-20 size-64 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <span className="badge border-white/15 bg-white/10 text-cyan-100">DATA FOUNDATION</span>
              <h1 className="mt-4 text-3xl font-bold">دادهٔ بازار، از دریافت تا پوشش</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
                دریافت تاریخچه و معاملات روزانه، پایش نمادها و مرور وضعیت داده‌های ذخیره‌شده.
              </p>
            </div>
            <div className="hidden rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm text-slate-200 md:block">
              <div className="text-xs text-slate-400">جریان داده</div>
              <div className="mt-2 font-medium">
                TSETMC <span className="mx-2 text-cyan-300">→</span> Market Database
              </div>
            </div>
          </div>
        </header>

        <section className="grid items-start gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-3 px-1">
              <span className="flex size-10 items-center justify-center rounded-xl bg-cyan-500/10 text-xl text-cyan-700">
                ◷
              </span>
              <div>
                <h2 className="font-bold">تاریخچهٔ معاملات</h2>
                <p className="mt-1 text-xs text-base-content/55">دریافت سوابق نمادها به‌صورت دسته‌ای</p>
              </div>
            </div>
            <HistoricalBackfillControl />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 px-1">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-xl text-emerald-700">
                ↻
              </span>
              <div>
                <h2 className="font-bold">به‌روزرسانی روزانه</h2>
                <p className="mt-1 text-xs text-base-content/55">
                  دریافت معاملات جدید نمادهایی که تاریخچه دارند
                </p>
              </div>
            </div>
            <DailyMarketUpdate />
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-base-300/80 bg-base-100 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold">مرکز داده</h2>
              <p className="mt-1 text-xs text-base-content/50">آمار پوشش، فهرست نمادها و سوابق دریافت</p>
            </div>
            <div role="tablist" className="tabs tabs-boxed bg-base-200">
              {(
                [
                  ['overview', 'نمای کلی'],
                  ['instruments', 'نمادها'],
                  ['imports', 'سوابق دریافت']
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  className={`tab ${tab === value ? 'tab-active' : ''}`}
                  onClick={() => setTab(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="p-4 sm:p-6">
            {tab === 'overview' && <DataFoundationOverview />}
            {tab === 'instruments' && <InstrumentsTable />}
            {tab === 'imports' && <ImportRunsTable />}
          </div>
        </section>
      </div>
    </main>
  );
}
