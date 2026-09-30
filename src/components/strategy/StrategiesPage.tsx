'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';

import { ProcessingJobControl } from '@/components/market/ProcessingJobControl';

type StrategyStatus = 'DRAFT' | 'ACTIVE' | 'DISABLED';

type Strategy = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  version: number;
  status: StrategyStatus;
};

type StrategyRule = {
  id: number;
  strategy_id: number;
  phase: 'ENTRY' | 'EXIT';
  group_no: number;
  signal_code: string;
  operator: string;
  value: string | null;
};

type StrategySummary = {
  row_count: number;
  entry_count: number;
  exit_count: number;
  latest_date: string | null;
};

type StrategyDetails = {
  strategy: Strategy;
  rules: StrategyRule[];
  summary: StrategySummary;
};

type StrategyResult = {
  trading_date: string;
  instrument_id: number;
  entry: boolean;
  exit: boolean;
};

type StrategyResultsResponse = {
  strategyId: number;
  instrumentId: number | null;
  rows: StrategyResult[];
};

const fetcher = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Request failed');
  }

  return response.json();
};

function getOperatorLabel(operator: string) {
  switch (operator) {
    case 'EXISTS':
      return 'EXISTS';

    case 'NOT_EXISTS':
      return 'NOT EXISTS';

    case 'VALUE_GT':
      return '>';

    case 'VALUE_GTE':
      return '≥';

    case 'VALUE_LT':
      return '<';

    case 'VALUE_LTE':
      return '≤';

    case 'VALUE_EQ':
      return '=';

    default:
      return operator;
  }
}

function SignalBadge({ active, label }: { active: boolean; label: string }) {
  return <span className={`badge ${active ? 'badge-success' : 'badge-ghost'}`}>{active ? label : '—'}</span>;
}

export default function StrategiesPage() {
  const [selectedStrategyId, setSelectedStrategyId] = useState<number | null>(1);

  const [instrumentId, setInstrumentId] = useState('110');

  const {
    data: strategies,
    error: strategiesError,
    isLoading: strategiesLoading
  } = useSWR<Strategy[]>('/api/strategy', fetcher);

  const {
    data: details,
    error: detailsError,
    isLoading: detailsLoading
  } = useSWR<StrategyDetails>(selectedStrategyId ? `/api/strategy/${selectedStrategyId}` : null, fetcher);

  const {
    data: results,
    error: resultsError,
    isLoading: resultsLoading
  } = useSWR<StrategyResultsResponse>(
    selectedStrategyId
      ? `/api/strategy/${selectedStrategyId}/results?instrumentId=${instrumentId}&limit=50`
      : null,
    fetcher
  );

  const activeStrategies = useMemo(
    () => (strategies ?? []).filter((strategy) => strategy.status === 'ACTIVE'),
    [strategies]
  );

  const entryRules = useMemo(
    () => (details?.rules ?? []).filter((rule) => rule.phase === 'ENTRY'),
    [details?.rules]
  );

  const exitRules = useMemo(
    () => (details?.rules ?? []).filter((rule) => rule.phase === 'EXIT'),
    [details?.rules]
  );

  return (
    <section dir="rtl" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M5 4h14v16H5z" />
              <path d="M8 8h8" />
              <path d="M8 12h5" />
              <path d="M8 16h8" />
            </svg>
          </div>

          <div>
            <h2 className="text-2xl font-bold">Strategies</h2>

            <p className="mt-1 text-sm text-base-content/55">
              تعریف، ارزیابی و بررسی تاریخی Strategyهای معاملاتی
            </p>
          </div>
        </div>
      </div>

      {/* Overview */}
      {detailsError ? (
        <div className="alert alert-error">
          <span>دریافت اطلاعات Strategy با خطا مواجه شد.</span>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Strategyهای فعال</div>

            <div className="stat-value text-2xl">{strategiesLoading ? '...' : activeStrategies.length}</div>

            <div className="stat-desc">Strategyهای قابل اجرا</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Evaluation Rows</div>

            <div className="stat-value text-2xl">
              {detailsLoading ? '...' : Number(details?.summary.row_count ?? 0).toLocaleString('en-US')}
            </div>

            <div className="stat-desc">Strategy results</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Entry</div>

            <div className="stat-value text-2xl text-success">
              {detailsLoading ? '...' : Number(details?.summary.entry_count ?? 0).toLocaleString('en-US')}
            </div>

            <div className="stat-desc">Historical entries</div>
          </div>

          <div className="stat rounded-2xl border border-base-300 bg-base-100 shadow-sm">
            <div className="stat-title">Exit</div>

            <div className="stat-value text-2xl text-error">
              {detailsLoading ? '...' : Number(details?.summary.exit_count ?? 0).toLocaleString('en-US')}
            </div>

            <div className="stat-desc">Historical exits</div>
          </div>
        </div>
      )}

      {/* Strategy Library */}
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body">
          <div className="mb-5">
            <h3 className="font-semibold">Strategy Library</h3>

            <p className="mt-1 text-sm text-base-content/55">Strategy موردنظر را برای بررسی انتخاب کنید.</p>
          </div>

          {strategiesError ? (
            <div className="alert alert-error">
              <span>دریافت لیست Strategyها با خطا مواجه شد.</span>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {activeStrategies.map((strategy) => (
                <button
                  key={strategy.id}
                  type="button"
                  onClick={() => setSelectedStrategyId(strategy.id)}
                  className={`rounded-xl border p-4 text-right transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm ${
                    selectedStrategyId === strategy.id ? 'border-primary/50 bg-primary/5' : 'border-base-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold">{strategy.name}</div>

                      <div className="mt-1 font-mono text-xs text-base-content/50">{strategy.code}</div>
                    </div>

                    <span className="badge badge-success badge-sm">{strategy.status}</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs text-base-content/50">
                    <span>Version {strategy.version}</span>

                    <span>ID {strategy.id}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedStrategyId && details && (
        <>
          {/* Selected Strategy */}
          <div className="card border border-base-300 bg-base-100 shadow-sm">
            <div className="card-body">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold">{details.strategy.name}</h3>

                    <span className="badge badge-success badge-sm">{details.strategy.status}</span>
                  </div>

                  <div className="mt-1 font-mono text-xs text-base-content/50">
                    {details.strategy.code} · v{details.strategy.version}
                  </div>

                  {details.strategy.description && (
                    <p className="mt-3 text-sm text-base-content/60">{details.strategy.description}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Processing */}
          <ProcessingJobControl
            jobType="STRATEGY"
            title="Strategy Processing"
            description="اجرای Historical Evaluation برای تمام Instrumentهای دارای Signal"
            targetId={selectedStrategyId}
          />

          {/* Rules */}
          <div className="grid gap-6 xl:grid-cols-2">
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="mb-4">
                  <h3 className="font-semibold">Entry Rules</h3>

                  <p className="mt-1 text-sm text-base-content/50">شرایط ورود به Strategy</p>
                </div>

                {!entryRules.length ? (
                  <div className="text-sm text-base-content/50">Ruleای تعریف نشده است.</div>
                ) : (
                  <div className="space-y-3">
                    {entryRules.map((rule) => (
                      <div key={rule.id} className="rounded-xl border border-base-300 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge badge-primary badge-sm">Group {rule.group_no}</span>

                          <span className="font-mono text-sm font-semibold">{rule.signal_code}</span>

                          <span className="text-sm text-base-content/60">
                            {getOperatorLabel(rule.operator)}
                          </span>

                          {rule.value !== null && <span className="font-mono text-sm">{rule.value}</span>}
                        </div>

                        <div className="mt-2 text-xs text-base-content/40">
                          Groupها با OR و Ruleهای داخل Group با AND ارزیابی می‌شوند.
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="mb-4">
                  <h3 className="font-semibold">Exit Rules</h3>

                  <p className="mt-1 text-sm text-base-content/50">شرایط خروج از Strategy</p>
                </div>

                {!exitRules.length ? (
                  <div className="text-sm text-base-content/50">Ruleای تعریف نشده است.</div>
                ) : (
                  <div className="space-y-3">
                    {exitRules.map((rule) => (
                      <div key={rule.id} className="rounded-xl border border-base-300 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge badge-secondary badge-sm">Group {rule.group_no}</span>

                          <span className="font-mono text-sm font-semibold">{rule.signal_code}</span>

                          <span className="text-sm text-base-content/60">
                            {getOperatorLabel(rule.operator)}
                          </span>

                          {rule.value !== null && <span className="font-mono text-sm">{rule.value}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Historical Results */}
          <div className="card border border-base-300 bg-base-100 shadow-sm">
            <div className="card-body p-0">
              <div className="border-b border-base-300 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h3 className="font-semibold">Historical Evaluation</h3>

                    <p className="mt-1 text-sm text-base-content/50">
                      نتایج واقعی Evaluation ذخیره‌شده در PostgreSQL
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

              {resultsLoading ? (
                <div className="flex justify-center py-12">
                  <span className="loading loading-spinner loading-md" />
                </div>
              ) : resultsError ? (
                <div className="p-5">
                  <div className="alert alert-error">
                    <span>دریافت نتایج Strategy با خطا مواجه شد.</span>
                  </div>
                </div>
              ) : !results?.rows.length ? (
                <div className="p-10 text-center text-sm text-base-content/50">
                  برای Instrument {instrumentId} نتیجه‌ای وجود ندارد.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>تاریخ</th>
                        <th>Instrument</th>
                        <th>Entry</th>
                        <th>Exit</th>
                      </tr>
                    </thead>

                    <tbody>
                      {results.rows.map((row) => (
                        <tr key={`${row.trading_date}-${row.instrument_id}`}>
                          <td className="font-mono text-xs">{row.trading_date}</td>

                          <td className="font-mono">{row.instrument_id}</td>

                          <td>
                            <SignalBadge active={row.entry} label="ENTRY" />
                          </td>

                          <td>
                            <SignalBadge active={row.exit} label="EXIT" />
                          </td>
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

                <span>{results?.rows.length ?? 0} رکورد</span>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
