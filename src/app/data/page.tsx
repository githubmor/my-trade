'use client';

import { useState } from 'react';

import HistoricalBackfillControl from '@/components/data-foundation/HistoricalBackfillControl';
import InstrumentsTable from '@/components/data-foundation/InstrumentsTable';
import ImportRunsTable from '@/components/data-foundation/ImportRunsTable';
import DataFoundationOverview from '@/components/data-foundation/DataFoundationOverview';
import DailyMarketUpdate from '@/components/data-foundation/DailyMarketUpdate';
import IndicatorsPage from '@/components/indicators/IndicatorsPage';

type MainTab = 'data-foundation' | 'indicators' | 'signals' | 'strategies';

type DataTab = 'overview' | 'instruments' | 'imports';

const mainTabs = [
  {
    id: 'data-foundation' as const,
    title: 'Data Foundation',
    description: 'Market data',
    icon: '↓'
  },
  {
    id: 'indicators' as const,
    title: 'Indicators',
    description: 'Technical analysis',
    icon: '⌁'
  },
  {
    id: 'signals' as const,
    title: 'Signals',
    description: 'Market conditions',
    icon: '⚡'
  },
  {
    id: 'strategies' as const,
    title: 'Strategies',
    description: 'Trading logic',
    icon: '◆'
  }
];

export default function DataPage() {
  const [mainTab, setMainTab] = useState<MainTab>('data-foundation');

  const [dataTab, setDataTab] = useState<DataTab>('overview');

  return (
    <main dir="rtl" className="min-h-screen bg-base-200">
      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-start justify-between gap-6">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <div className="badge badge-info badge-outline">MARKET INTELLIGENCE</div>
              </div>

              <h1 className="text-3xl font-bold tracking-tight">Market Intelligence</h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-base-content/60">
                مدیریت داده‌های بازار و اجرای مراحل تحلیل تکنیکال، از دریافت اطلاعات معاملات تا سیگنال و
                استراتژی.
              </p>
            </div>

            <div className="hidden rounded-2xl border border-base-300 bg-base-100 px-5 py-4 shadow-sm md:block">
              <div className="text-xs text-base-content/50">Pipeline</div>

              <div className="mt-1 flex items-center gap-2 text-sm font-medium">
                <span>Data</span>
                <span className="text-base-content/30">→</span>
                <span>Indicators</span>
                <span className="text-base-content/30">→</span>
                <span>Signals</span>
                <span className="text-base-content/30">→</span>
                <span>Strategies</span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Navigation */}
        <section className="mb-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {mainTabs.map((item) => {
              const active = mainTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMainTab(item.id)}
                  className={[
                    'group rounded-2xl border p-4 text-right transition-all',
                    active
                      ? 'border-info bg-info text-info-content shadow-md'
                      : 'border-base-300 bg-base-100 hover:-translate-y-0.5 hover:border-base-content/20 hover:shadow-sm'
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={[
                        'flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold',
                        active ? 'bg-white/20' : 'bg-base-200'
                      ].join(' ')}
                    >
                      {item.icon}
                    </div>

                    {active && (
                      <span className="badge badge-sm bg-white/20 text-current border-0">Active</span>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="font-semibold">{item.title}</div>

                    <div
                      className={[
                        'mt-1 text-xs',
                        active ? 'text-info-content/70' : 'text-base-content/50'
                      ].join(' ')}
                    >
                      {item.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Content */}
        {mainTab === 'data-foundation' && (
          <section className="space-y-6">
            {/* Section Header */}
            <div className="rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="badge badge-info badge-outline">STEP 1</div>

                    <h2 className="text-xl font-bold">Data Foundation</h2>
                  </div>

                  <p className="mt-2 text-sm text-base-content/60">
                    دریافت، تکمیل و بررسی داده‌های معاملات بازار ایران
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="status status-info animate-pulse" />
                  <span className="text-xs text-base-content/60">Market Data</span>
                </div>
              </div>
            </div>

            {/* Data Actions */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
                <div className="mb-4">
                  <h3 className="font-semibold">Historical Data</h3>

                  <p className="mt-1 text-xs text-base-content/50">دریافت و تکمیل سابقه تاریخی بازار</p>
                </div>

                <HistoricalBackfillControl />
              </div>

              <div className="rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
                <div className="mb-4">
                  <h3 className="font-semibold">Daily Market Update</h3>

                  <p className="mt-1 text-xs text-base-content/50">دریافت معاملات جدید بازار</p>
                </div>

                <DailyMarketUpdate />
              </div>
            </div>

            {/* Data Tabs */}
            <div className="rounded-2xl border border-base-300 bg-base-100 shadow-sm">
              <div className="border-b border-base-300 px-4 pt-4">
                <div className="tabs tabs-bordered">
                  <button
                    type="button"
                    className={`tab ${dataTab === 'overview' ? 'tab-active' : ''}`}
                    onClick={() => setDataTab('overview')}
                  >
                    Overview
                  </button>

                  <button
                    type="button"
                    className={`tab ${dataTab === 'instruments' ? 'tab-active' : ''}`}
                    onClick={() => setDataTab('instruments')}
                  >
                    Instruments
                  </button>

                  <button
                    type="button"
                    className={`tab ${dataTab === 'imports' ? 'tab-active' : ''}`}
                    onClick={() => setDataTab('imports')}
                  >
                    Historical Imports
                  </button>
                </div>
              </div>

              <div className="p-6">
                {dataTab === 'overview' && <DataFoundationOverview />}

                {dataTab === 'instruments' && (
                  <section>
                    <div className="mb-4">
                      <h3 className="font-semibold">Instruments</h3>

                      <p className="mt-1 text-xs text-base-content/50">نمادهای موجود در Data Foundation</p>
                    </div>

                    <InstrumentsTable />
                  </section>
                )}

                {dataTab === 'imports' && (
                  <section>
                    <div className="mb-4">
                      <h3 className="font-semibold">Historical Imports</h3>

                      <p className="mt-1 text-xs text-base-content/50">تاریخچه عملیات دریافت داده</p>
                    </div>

                    <ImportRunsTable />
                  </section>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Indicators */}
        {mainTab === 'indicators' && <IndicatorsPage />}

        {/* Signals */}
        {mainTab === 'signals' && (
          <section className="rounded-2xl border border-base-300 bg-base-100 p-8 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning/10 text-xl">
                ⚡
              </div>

              <div>
                <h2 className="text-xl font-bold">Signals</h2>

                <p className="mt-1 text-sm text-base-content/60">تولید و بررسی سیگنال‌های تکنیکال</p>
              </div>
            </div>

            <div className="mt-8 rounded-xl border border-dashed border-base-300 p-8 text-center">
              <div className="text-sm font-medium">Signal Engine</div>

              <div className="mt-1 text-xs text-base-content/50">این بخش در مرحله بعد ساخته می‌شود.</div>
            </div>
          </section>
        )}

        {/* Strategies */}
        {mainTab === 'strategies' && (
          <section className="rounded-2xl border border-base-300 bg-base-100 p-8 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/10 text-xl">
                ◆
              </div>

              <div>
                <h2 className="text-xl font-bold">Strategies</h2>

                <p className="mt-1 text-sm text-base-content/60">
                  تعریف، ارزیابی و اجرای استراتژی‌های معاملاتی
                </p>
              </div>
            </div>

            <div className="mt-8 rounded-xl border border-dashed border-base-300 p-8 text-center">
              <div className="text-sm font-medium">Strategy Engine</div>

              <div className="mt-1 text-xs text-base-content/50">این بخش در مرحله بعد ساخته می‌شود.</div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

