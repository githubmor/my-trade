'use client';

import useSWR from 'swr';
import { useMemo, useState } from 'react';

import { ProcessingJobControl } from '@/components/market/ProcessingJobControl';

type Signal = {
  id?: number;
  trading_date: string;
  signal_code: string;
  signal_type: string;
  signal_direction: number;
  signal_value: string | null;
  metadata?: Record<string, unknown> | null;
};

type SignalsResponse = {
  instrumentId: number;
  rows: Signal[];
};

const fetcher = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Request failed');
  }

  return response.json();
};

function formatNumber(value: string | number | null) {
  if (value === null || value === undefined) {
    return '—';
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return '—';
  }

  return number.toLocaleString('en-US', {
    maximumFractionDigits: 4
  });
}

function getDirectionLabel(direction: number) {
  if (direction > 0) {
    return 'Bullish';
  }

  if (direction < 0) {
    return 'Bearish';
  }

  return 'Neutral';
}

function getDirectionBadge(direction: number) {
  if (direction > 0) {
    return 'badge-success';
  }

  if (direction < 0) {
    return 'badge-error';
  }

  return 'badge-ghost';
}

export default function SignalsPage() {
  const [instrumentId, setInstrumentId] = useState('110');
  const [selectedSignal, setSelectedSignal] = useState('ALL');

  const { data, error, isLoading } = useSWR<SignalsResponse>(
    instrumentId ? `/api/analytics/signals/${instrumentId}` : null,
    fetcher
  );

  const rows = data?.rows ?? [];

  const signalCodes = useMemo(() => {
    return Array.from(new Set(rows.map((row) => row.signal_code))).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (selectedSignal === 'ALL') {
      return rows;
    }

    return rows.filter((row) => row.signal_code === selectedSignal);
  }, [rows, selectedSignal]);

  const latestRow = rows[0];

  const bullishCount = rows.filter((row) => row.signal_direction > 0).length;

  const bearishCount = rows.filter((row) => row.signal_direction < 0).length;

  return (
    <section dir="rtl" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 18V6" />
              <path d="M4 18h16" />
              <path d="m7 14 4-4 3 3 5-6" />
            </svg>
          </div>

          <div>
            <h2 className="text-2xl font-bold">Signals</h2>

            <p className="mt-1 text-sm text-base-content/55">
              سیگنال‌های تکنیکال تولیدشده از داده‌های تاریخی بازار
            </p>
          </div>
        </div>
      </div>

      {/* Overview */}
      {error ? (
        <div className="alert alert-error">
          <span>دریافت Signalها با خطا مواجه شد.</span>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">تعداد Signal</div>

            <div className="stat-value text-2xl">
              {isLoading ? '...' : rows.length.toLocaleString('en-US')}
            </div>

            <div className="stat-desc">برای Instrument {instrumentId}</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Bullish</div>

            <div className="stat-value text-2xl text-success">{bullishCount.toLocaleString('en-US')}</div>

            <div className="stat-desc">Signalهای صعودی</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Bearish</div>

            <div className="stat-value text-2xl text-error">{bearishCount.toLocaleString('en-US')}</div>

            <div className="stat-desc">Signalهای نزولی</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">آخرین تاریخ</div>

            <div className="stat-value text-xl">{latestRow?.trading_date ?? '—'}</div>

            <div className="stat-desc">آخرین Signal موجود</div>
          </div>
        </div>
      )}

      {/* Processing */}
      <ProcessingJobControl
        jobType="SIGNALS"
        title="Signal Processing"
        description="محاسبه و به‌روزرسانی Signalهای تکنیکال برای تمام Instrumentهای بازار"
      />

      {/* Signal Library */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <div className="mb-5">
            <h3 className="font-semibold">Signal Library</h3>

            <p className="mt-1 text-sm text-base-content/55">Signalهای تولیدشده توسط Signal Engine</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`btn btn-sm ${selectedSignal === 'ALL' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setSelectedSignal('ALL')}
            >
              All
            </button>

            {signalCodes.map((code) => (
              <button
                key={code}
                type="button"
                className={`btn btn-sm ${selectedSignal === code ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setSelectedSignal(code)}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Signal Data */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body p-0">
          <div className="border-b border-base-300 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h3 className="font-semibold">Historical Signals</h3>

                <p className="mt-1 text-sm text-base-content/55">
                  مشاهده Signalهای واقعی ذخیره‌شده در PostgreSQL
                </p>
              </div>

              <label className="form-control">
                <div className="label py-1">
                  <span className="label-text text-xs">Instrument</span>
                </div>

                <input
                  value={instrumentId}
                  onChange={(event) => setInstrumentId(event.target.value)}
                  className="input input-bordered input-sm w-32"
                  placeholder="110"
                />
              </label>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md" />
            </div>
          ) : !filteredRows.length ? (
            <div className="p-10 text-center text-sm text-base-content/50">
              برای Instrument {instrumentId} Signalای پیدا نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>تاریخ</th>
                    <th>Signal</th>
                    <th>Type</th>
                    <th>Direction</th>
                    <th>Value</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRows.map((row, index) => (
                    <tr key={`${row.trading_date}-${row.signal_code}-${index}`}>
                      <td className="font-mono text-xs">{row.trading_date}</td>

                      <td>
                        <span className="font-medium">{row.signal_code}</span>
                      </td>

                      <td>
                        <span className="badge badge-outline badge-sm">{row.signal_type}</span>
                      </td>

                      <td>
                        <span className={`badge badge-sm ${getDirectionBadge(row.signal_direction)}`}>
                          {getDirectionLabel(row.signal_direction)}
                        </span>
                      </td>

                      <td className="font-mono">{formatNumber(row.signal_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-base-300 px-5 py-3 text-xs text-base-content/50">
            <span>
              Instrument: <strong className="text-base-content">{instrumentId}</strong>
            </span>

            <span>{filteredRows.length.toLocaleString('en-US')} رکورد</span>
          </div>
        </div>
      </div>
    </section>
  );
}
