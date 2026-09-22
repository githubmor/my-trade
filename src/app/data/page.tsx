'use client';

import { useState } from 'react';

import HistoricalBackfillControl from '@/components/data-foundation/HistoricalBackfillControl';
import InstrumentsTable from '@/components/data-foundation/InstrumentsTable';
import ImportRunsTable from '@/components/data-foundation/ImportRunsTable';
import DataFoundationOverview from '@/components/data-foundation/DataFoundationOverview';
import DailyMarketUpdate from '@/components/data-foundation/DailyMarketUpdate';

type Tab = 'overview' | 'instruments' | 'imports';

export default function DataPage() {
  const [tab, setTab] = useState<Tab>('overview');

  return (
    <main dir="rtl" className="min-h-screen bg-base-200 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Data Foundation</h1>

          <p className="mt-1 text-sm text-base-content/60">وضعیت داده‌های بازار ایران</p>
        </header>
        <HistoricalBackfillControl />
        <DailyMarketUpdate />
        <div className="tabs tabs-box">
          <button
            className={`tab ${tab === 'overview' ? 'tab-active' : ''}`}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>

          <button
            className={`tab ${tab === 'instruments' ? 'tab-active' : ''}`}
            onClick={() => setTab('instruments')}
          >
            Instruments
          </button>

          <button
            className={`tab ${tab === 'imports' ? 'tab-active' : ''}`}
            onClick={() => setTab('imports')}
          >
            Historical Imports
          </button>
        </div>

        {tab === 'overview' && <DataFoundationOverview />}

        {tab === 'instruments' && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">Instruments</h2>

            <InstrumentsTable />
          </section>
        )}

        {tab === 'imports' && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">Historical Imports</h2>

            <ImportRunsTable />
          </section>
        )}
      </div>
    </main>
  );
}
