'use client';

import useSWR from 'swr';
import { useMemo, useState } from 'react';

type IndicatorStatus = 'COMPUTED' | 'PENDING';

type Indicator = {
  code: string;
  name: string;
  description: string;
  parameters: string;
  status: IndicatorStatus;
  category: string;
};

type OverviewResponse = {
  instrumentCount: number;
  rowCount: number;
  latestDate: string | null;
  totalInstruments: number;
};

type IndicatorRow = {
  trading_date: string;
  close: string | null;

  rsi_14: string | null;

  macd_12_26: string | null;
  macd_signal_9: string | null;
  macd_histogram: string | null;

  bollinger_middle_20: string | null;
  bollinger_upper_20: string | null;
  bollinger_lower_20: string | null;

  atr_14: string | null;

  stochastic_k_14: string | null;
  stochastic_d_3: string | null;

  adx_14: string | null;
  plus_di_14: string | null;
  minus_di_14: string | null;

  cci_20: string | null;
  williams_r_14: string | null;
  mfi_14: string | null;

  aroon_up_14: string | null;
  aroon_down_14: string | null;

  obv: string | null;
  roc_14: string | null;

  ichimoku_tenkan_9: string | null;
  ichimoku_kijun_26: string | null;
  ichimoku_senkou_a: string | null;
  ichimoku_senkou_b: string | null;
  ichimoku_chikou_26: string | null;

  parabolic_sar: string | null;
  parabolic_sar_trend: number | null;
};

const indicators: Indicator[] = [
  {
    code: 'RSI',
    name: 'RSI',
    description: 'Relative Strength Index',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Momentum'
  },
  {
    code: 'MACD',
    name: 'MACD',
    description: 'Moving Average Convergence Divergence',
    parameters: '12 / 26 / 9',
    status: 'COMPUTED',
    category: 'Trend'
  },
  {
    code: 'BOLLINGER',
    name: 'Bollinger Bands',
    description: 'Price volatility bands',
    parameters: '20 / 2',
    status: 'COMPUTED',
    category: 'Volatility'
  },
  {
    code: 'ATR',
    name: 'ATR',
    description: 'Average True Range',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Volatility'
  },
  {
    code: 'STOCHASTIC',
    name: 'Stochastic',
    description: 'Stochastic Oscillator',
    parameters: '14 / 3',
    status: 'COMPUTED',
    category: 'Momentum'
  },
  {
    code: 'ADX',
    name: 'ADX',
    description: 'Average Directional Index',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Trend'
  },
  {
    code: 'CCI',
    name: 'CCI',
    description: 'Commodity Channel Index',
    parameters: '20',
    status: 'COMPUTED',
    category: 'Momentum'
  },
  {
    code: 'WILLIAMS_R',
    name: 'Williams %R',
    description: 'Williams Percent Range',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Momentum'
  },
  {
    code: 'MFI',
    name: 'MFI',
    description: 'Money Flow Index',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Volume'
  },
  {
    code: 'AROON',
    name: 'Aroon',
    description: 'Aroon Trend Indicator',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Trend'
  },
  {
    code: 'OBV',
    name: 'OBV',
    description: 'On-Balance Volume',
    parameters: '—',
    status: 'COMPUTED',
    category: 'Volume'
  },
  {
    code: 'ROC',
    name: 'ROC',
    description: 'Rate of Change',
    parameters: '14',
    status: 'COMPUTED',
    category: 'Momentum'
  },
  {
    code: 'ICHIMOKU',
    name: 'Ichimoku',
    description: 'Ichimoku Cloud',
    parameters: '9 / 26 / 52',
    status: 'COMPUTED',
    category: 'Trend'
  },
  {
    code: 'PARABOLIC_SAR',
    name: 'Parabolic SAR',
    description: 'Parabolic Stop and Reverse',
    parameters: '0.02 / 0.20',
    status: 'COMPUTED',
    category: 'Trend'
  }
];

const categories = ['All', 'Trend', 'Momentum', 'Volatility', 'Volume'];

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

export default function IndicatorsPage() {
  const [category, setCategory] = useState('All');
  const [selectedIndicator, setSelectedIndicator] = useState('RSI');
  const [instrumentId, setInstrumentId] = useState('110');

  const {
    data: overview,
    error: overviewError,
    isLoading: overviewLoading
  } = useSWR<OverviewResponse>('/api/analytics/indicators/overview', fetcher, {
    refreshInterval: 5000
  });

  const {
    data: instrumentData,
    error: instrumentError,
    isLoading: instrumentLoading
  } = useSWR<{ instrumentId: number; rows: IndicatorRow[] }>(
    instrumentId ? `/api/analytics/indicators/instrument?instrumentId=${instrumentId}&limit=20` : null,
    fetcher
  );

  const filteredIndicators = useMemo(() => {
    if (category === 'All') {
      return indicators;
    }

    return indicators.filter((indicator) => indicator.category === category);
  }, [category]);

  const selected = indicators.find((indicator) => indicator.code === selectedIndicator);

  const latestRow = instrumentData?.rows?.[0];

  const progress = overview?.totalInstruments
    ? Math.round((overview.instrumentCount / overview.totalInstruments) * 100)
    : 0;

  function getIndicatorValue(row: IndicatorRow) {
    switch (selectedIndicator) {
      case 'RSI':
        return formatNumber(row.rsi_14);

      case 'MACD':
        return formatNumber(row.macd_12_26);

      case 'BOLLINGER':
        return formatNumber(row.bollinger_middle_20);

      case 'ATR':
        return formatNumber(row.atr_14);

      case 'STOCHASTIC':
        return formatNumber(row.stochastic_k_14);

      case 'ADX':
        return formatNumber(row.adx_14);

      case 'CCI':
        return formatNumber(row.cci_20);

      case 'WILLIAMS_R':
        return formatNumber(row.williams_r_14);

      case 'MFI':
        return formatNumber(row.mfi_14);

      case 'AROON':
        return formatNumber(row.aroon_up_14);

      case 'OBV':
        return formatNumber(row.obv);

      case 'ROC':
        return formatNumber(row.roc_14);

      case 'ICHIMOKU':
        return formatNumber(row.ichimoku_tenkan_9);

      case 'PARABOLIC_SAR':
        return formatNumber(row.parabolic_sar);

      default:
        return '—';
    }
  }

  return (
    <section dir="rtl" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 19V5" />
              <path d="M4 19h16" />
              <path d="m7 15 4-5 3 3 5-7" />
            </svg>
          </div>

          <div>
            <h2 className="text-2xl font-bold">Indicators</h2>
            <p className="mt-1 text-sm text-base-content/55">محاسبه و بررسی اندیکاتورهای تکنیکال بازار</p>
          </div>
        </div>
      </div>

      {/* Overview */}
      {overviewError ? (
        <div className="alert alert-error">
          <span>دریافت وضعیت Indicatorها با خطا مواجه شد.</span>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Instrumentهای پردازش‌شده</div>

            <div className="stat-value text-2xl">
              {overviewLoading ? '...' : overview?.instrumentCount.toLocaleString('en-US')}
            </div>

            <div className="stat-desc">
              از {overview?.totalInstruments.toLocaleString('en-US') ?? '—'} Instrument
            </div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">رکوردهای Indicator</div>

            <div className="stat-value text-2xl">
              {overviewLoading ? '...' : overview?.rowCount.toLocaleString('en-US')}
            </div>

            <div className="stat-desc">از جدول daily_indicators</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">آخرین تاریخ</div>

            <div className="stat-value text-xl">
              {overviewLoading ? '...' : (overview?.latestDate ?? '—')}
            </div>

            <div className="stat-desc">آخرین تاریخ موجود در Indicatorها</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">وضعیت</div>

            <div className="stat-value text-xl">
              <span className="badge badge-success gap-1">
                <span className="size-1.5 rounded-full bg-current" />
                Computed
              </span>
            </div>

            <div className="stat-desc">داده از PostgreSQL خوانده می‌شود</div>
          </div>
        </div>
      )}

      {/* Processing */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold">Indicator Processing</h3>

              <p className="mt-1 text-sm text-base-content/55">وضعیت پوشش داده‌های محاسبه‌شده</p>
            </div>

            <span className="badge badge-success badge-outline">Completed</span>
          </div>

          <div>
            <div className="mb-2 flex justify-between text-xs text-base-content/60">
              <span>پوشش Instrumentها</span>
              <span>{progress}%</span>
            </div>

            <progress className="progress progress-success w-full" value={progress} max="100" />
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-base-content/50">Processed</span>

              <span className="mr-2 font-semibold">
                {overview?.instrumentCount ?? 0} / {overview?.totalInstruments ?? 0}
              </span>
            </div>

            <div>
              <span className="text-base-content/50">Rows</span>

              <span className="mr-2 font-semibold">{overview?.rowCount.toLocaleString('en-US') ?? '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Indicator Library */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="font-semibold">Technical Indicators</h3>

              <p className="mt-1 text-sm text-base-content/55">اندیکاتورهای موجود در موتور محاسبات</p>
            </div>

            <div className="tabs tabs-boxed">
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`tab ${category === item ? 'tab-active' : ''}`}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {filteredIndicators.map((indicator) => (
              <button
                key={indicator.code}
                type="button"
                onClick={() => setSelectedIndicator(indicator.code)}
                className={`group rounded-xl border p-4 text-right transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm ${
                  selectedIndicator === indicator.code
                    ? 'border-primary/50 bg-primary/5'
                    : 'border-base-300 bg-base-100'
                }`}
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-base-200 font-bold text-sm">
                    {indicator.name.charAt(0)}
                  </div>

                  <span className="badge badge-success badge-xs">Computed</span>
                </div>

                <div className="font-semibold">{indicator.name}</div>

                <div className="mt-1 text-xs text-base-content/50">{indicator.description}</div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-base-content/45">{indicator.category}</span>

                  <span className="font-medium">{indicator.parameters}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Real Indicator Data */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body p-0">
          <div className="border-b border-base-300 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{selected?.name ?? selectedIndicator}</h3>

                  <span className="badge badge-success badge-sm">DB</span>
                </div>

                <p className="mt-1 text-sm text-base-content/55">{selected?.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex">
                <label className="form-control">
                  <div className="label py-1">
                    <span className="label-text text-xs">Instrument</span>
                  </div>

                  <input
                    value={instrumentId}
                    onChange={(event) => setInstrumentId(event.target.value)}
                    className="input input-bordered input-sm w-full sm:w-28"
                    placeholder="110"
                  />
                </label>

                <label className="form-control">
                  <div className="label py-1">
                    <span className="label-text text-xs">Indicator</span>
                  </div>

                  <select
                    value={selectedIndicator}
                    onChange={(event) => setSelectedIndicator(event.target.value)}
                    className="select select-bordered select-sm w-full sm:w-40"
                  >
                    {indicators.map((indicator) => (
                      <option key={indicator.code} value={indicator.code}>
                        {indicator.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {latestRow && (
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-base-200/60 p-3">
                  <div className="text-xs text-base-content/50">آخرین تاریخ</div>

                  <div className="mt-1 font-mono text-sm font-semibold">{latestRow.trading_date}</div>
                </div>

                <div className="rounded-xl bg-base-200/60 p-3">
                  <div className="text-xs text-base-content/50">Close</div>

                  <div className="mt-1 font-mono text-sm font-semibold">{formatNumber(latestRow.close)}</div>
                </div>

                <div className="rounded-xl bg-primary/5 p-3">
                  <div className="text-xs text-base-content/50">{selected?.name}</div>

                  <div className="mt-1 font-mono text-sm font-semibold text-primary">
                    {getIndicatorValue(latestRow)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {instrumentLoading ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-md" />
            </div>
          ) : instrumentError ? (
            <div className="p-5">
              <div className="alert alert-error">
                <span>دریافت داده‌های Indicator با خطا مواجه شد.</span>
              </div>
            </div>
          ) : !instrumentData?.rows?.length ? (
            <div className="p-10 text-center text-sm text-base-content/50">
              برای Instrument {instrumentId} داده‌ای پیدا نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>تاریخ</th>
                    <th>Close</th>
                    <th>{selected?.name}</th>
                    <th>MACD</th>
                    <th>ATR</th>
                    <th>ADX</th>
                  </tr>
                </thead>

                <tbody>
                  {instrumentData.rows.map((row) => (
                    <tr key={row.trading_date}>
                      <td className="font-mono text-xs">{row.trading_date}</td>

                      <td className="font-mono">{formatNumber(row.close)}</td>

                      <td className="font-mono font-semibold">{getIndicatorValue(row)}</td>

                      <td className="font-mono">{formatNumber(row.macd_12_26)}</td>

                      <td className="font-mono">{formatNumber(row.atr_14)}</td>

                      <td className="font-mono">{formatNumber(row.adx_14)}</td>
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

            <span>{instrumentData?.rows?.length ?? 0} رکورد</span>
          </div>
        </div>
      </div>
    </section>
  );
}
