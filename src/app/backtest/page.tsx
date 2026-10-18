'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type Strategy = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  version: number;
  status: 'DRAFT' | 'ACTIVE' | 'DISABLED';
};

type Instrument = {
  id: number;
  symbol: string | null;
  name: string | null;
  historicalRows: number;
};

type BacktestResult = {
  backtestRunId: number;
  strategyId: number;
  status: string;
  initialCapital: number;
  finalCapital: number;
  totalReturnPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  openTrades: number;
};

type Trade = {
  id: number;
  instrument_id: number;
  entry_date: string | null;
  entry_price: string | number | null;
  quantity: string | number | null;
  entry_value: string | number | null;
  exit_date: string | null;
  exit_price: string | number | null;
  net_pnl: string | number | null;
  return_percent: string | number | null;
  status: string;
  instrument_symbol: string | null;
  instrument_name: string | null;
};

type BacktestDetails = {
  run: {
    max_drawdown_percent: string | number | null;
    completed_at: string | null;
  };
  trades: Trade[];
};

const numberFormat = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 2
});

const moneyFormat = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 0
});

function number(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return '—';

  const parsed = Number(value);
  return Number.isFinite(parsed) ? numberFormat.format(parsed) : '—';
}

function money(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return '—';

  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${moneyFormat.format(parsed)} ریال` : '—';
}

function percent(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return '—';

  const parsed = Number(value);
  return Number.isFinite(parsed) ? `${numberFormat.format(parsed)}٪` : '—';
}

function date(value: string | null | undefined) {
  return value ? value.slice(0, 10).replaceAll('-', '/') : '—';
}

export default function BacktestPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [instruments, setInstruments] = useState<Instrument[]>([]);

  const [strategyId, setStrategyId] = useState('');
  const [scope, setScope] = useState<'SINGLE' | 'ALL'>('SINGLE');
  const [instrumentId, setInstrumentId] = useState('');

  const [initialCapital, setInitialCapital] = useState('100000000');
  const [positionSizePercent, setPositionSizePercent] = useState('10');
  const [commissionPercent, setCommissionPercent] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [result, setResult] = useState<BacktestResult | null>(null);
  const [details, setDetails] = useState<BacktestDetails | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'CLOSED' | 'OPEN'>('ALL');

  const eligibleInstruments = useMemo(
    () => instruments.filter((item) => item.historicalRows > 0),
    [instruments]
  );

  const filteredTrades = useMemo(() => {
    const trades = details?.trades ?? [];

    if (tradeFilter === 'ALL') return trades;

    return trades.filter((trade) => trade.status.toUpperCase() === tradeFilter);
  }, [details, tradeFilter]);

  useEffect(() => {
    async function loadOptions() {
      setLoadingOptions(true);
      setError('');

      try {
        const [strategyResponse, instrumentResponse] = await Promise.all([
          fetch('/api/strategy'),
          fetch('/api/data-foundation/instruments')
        ]);

        const strategyData = await strategyResponse.json();
        const instrumentData = await instrumentResponse.json();

        if (!strategyResponse.ok) {
          throw new Error(strategyData.error || 'دریافت استراتژی‌ها ناموفق بود.');
        }

        if (!instrumentResponse.ok) {
          throw new Error(instrumentData.error || 'دریافت نمادها ناموفق بود.');
        }

        if (!Array.isArray(strategyData) || !Array.isArray(instrumentData)) {
          throw new Error('ساختار اطلاعات دریافتی معتبر نیست.');
        }

        setStrategies(strategyData);
        setInstruments(instrumentData);

        const firstStrategy =
          strategyData.find((item: Strategy) => item.status === 'ACTIVE') ?? strategyData[0];

        if (firstStrategy) setStrategyId(String(firstStrategy.id));

        const firstInstrument = instrumentData.find((item: Instrument) => item.historicalRows > 0);

        if (firstInstrument) setInstrumentId(String(firstInstrument.id));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات.');
      } finally {
        setLoadingOptions(false);
      }
    }

    void loadOptions();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError('');
    setMessage('');
    setResult(null);
    setDetails(null);

    const capital = Number(initialCapital);
    const positionPercent = Number(positionSizePercent);
    const commission = Number(commissionPercent);

    if (!strategyId) {
      setError('یک استراتژی انتخاب کن.');
      return;
    }

    if (scope === 'SINGLE' && !instrumentId) {
      setError('برای اجرای تک‌نماد، یک نماد انتخاب کن.');
      return;
    }

    if (!Number.isFinite(capital) || capital <= 0) {
      setError('سرمایه اولیه باید بزرگ‌تر از صفر باشد.');
      return;
    }

    if (!Number.isFinite(positionPercent) || positionPercent <= 0 || positionPercent > 100) {
      setError('درصد سرمایه هر موقعیت باید بیشتر از صفر و حداکثر ۱۰۰ باشد.');
      return;
    }

    if (!Number.isFinite(commission) || commission < 0 || commission >= 100) {
      setError('کارمزد باید از صفر تا کمتر از ۱۰۰ درصد باشد.');
      return;
    }

    if (startDate && endDate && startDate > endDate) {
      setError('تاریخ شروع نباید بعد از تاریخ پایان باشد.');
      return;
    }

    setRunning(true);

    try {
      const response = await fetch('/api/backtest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: Number(strategyId),
          initialCapital: capital,
          commissionRate: commission / 100,
          positionSizePercent: positionPercent,
          instrumentScope: scope,
          instrumentId: scope === 'SINGLE' ? Number(instrumentId) : null,
          startDate: startDate || null,
          endDate: endDate || null
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'اجرای بک‌تست ناموفق بود.');
      }

      setResult(data);
      setMessage(`بک‌تست شماره ${data.backtestRunId} با موفقیت اجرا شد.`);

      const detailsResponse = await fetch(`/api/backtest/${data.backtestRunId}`);
      const detailsData = await detailsResponse.json();

      if (!detailsResponse.ok) {
        throw new Error(detailsData.error || 'بک‌تست اجرا شد، اما دریافت معاملات ناموفق بود.');
      }

      setDetails(detailsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای ناشناخته.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="min-h-screen bg-base-200 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">بک‌تست استراتژی</h1>
            <p className="mt-2 text-sm text-base-content/70">
              اجرای استراتژی روی داده‌های تاریخی و بررسی معاملات
            </p>
          </div>

          <Link href="/" className="btn btn-outline btn-sm">
            صفحه اصلی
          </Link>
        </header>

        {error && (
          <div role="alert" className="alert alert-error">
            <span>{error}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setError('')}>
              بستن
            </button>
          </div>
        )}

        {message && (
          <div role="status" className="alert alert-success">
            {message}
          </div>
        )}

        <section className="card border border-base-300 bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">تنظیمات بک‌تست</h2>

            {loadingOptions ? (
              <div className="flex items-center gap-3 py-6">
                <span className="loading loading-spinner" />
                در حال دریافت استراتژی‌ها و نمادها…
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="form-control">
                    <span className="label">
                      <span className="label-text font-semibold">استراتژی</span>
                    </span>

                    <select
                      className="select select-bordered w-full"
                      value={strategyId}
                      onChange={(event) => setStrategyId(event.target.value)}
                      required
                    >
                      <option value="">انتخاب استراتژی</option>
                      {strategies.map((strategy) => (
                        <option key={strategy.id} value={strategy.id}>
                          {strategy.name} — {strategy.code} — نسخه {strategy.version}
                          {strategy.status !== 'ACTIVE' ? ` (${strategy.status})` : ''}
                        </option>
                      ))}
                    </select>

                    {strategies.length === 0 && (
                      <span className="mt-2 text-sm text-warning">استراتژی‌ای در سیستم ثبت نشده است.</span>
                    )}
                  </label>

                  <fieldset className="form-control">
                    <span className="label">
                      <span className="label-text font-semibold">دامنه اجرا</span>
                    </span>

                    <div className="flex flex-wrap gap-5 rounded-box border border-base-300 p-3">
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          className="radio radio-primary"
                          checked={scope === 'SINGLE'}
                          onChange={() => setScope('SINGLE')}
                        />
                        یک نماد
                      </label>

                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          className="radio radio-primary"
                          checked={scope === 'ALL'}
                          onChange={() => setScope('ALL')}
                        />
                        همه نمادها
                      </label>
                    </div>
                  </fieldset>

                  {scope === 'SINGLE' && (
                    <label className="form-control md:col-span-2">
                      <span className="label">
                        <span className="label-text font-semibold">نماد</span>
                      </span>

                      <select
                        className="select select-bordered w-full"
                        value={instrumentId}
                        onChange={(event) => setInstrumentId(event.target.value)}
                        required
                      >
                        <option value="">انتخاب نماد دارای داده تاریخی</option>
                        {eligibleInstruments.map((instrument) => (
                          <option key={instrument.id} value={instrument.id}>
                            {instrument.symbol || `نماد ${instrument.id}`}
                            {instrument.name ? ` — ${instrument.name}` : ''}
                            {' — '}
                            {number(instrument.historicalRows)} ردیف تاریخی
                          </option>
                        ))}
                      </select>

                      <span className="label">
                        <span className="label-text-alt">
                          {number(eligibleInstruments.length)} نماد دارای داده تاریخی
                        </span>
                      </span>
                    </label>
                  )}

                  <label className="form-control">
                    <span className="label">
                      <span className="label-text font-semibold">سرمایه اولیه (ریال)</span>
                    </span>
                    <input
                      type="number"
                      className="input input-bordered w-full"
                      min="1"
                      step="1"
                      value={initialCapital}
                      onChange={(event) => setInitialCapital(event.target.value)}
                      required
                    />
                  </label>

                  <label className="form-control">
                    <span className="label">
                      <span className="label-text font-semibold">سرمایه هر موقعیت</span>
                    </span>
                    <div className="join w-full">
                      <input
                        type="number"
                        className="input input-bordered join-item w-full"
                        min="0.01"
                        max="100"
                        step="0.01"
                        value={positionSizePercent}
                        onChange={(event) => setPositionSizePercent(event.target.value)}
                        required
                      />
                      <span className="btn btn-disabled join-item">٪</span>
                    </div>
                  </label>

                  <label className="form-control">
                    <span className="label">
                      <span className="label-text font-semibold">کارمزد هر سمت معامله</span>
                    </span>
                    <div className="join w-full">
                      <input
                        type="number"
                        className="input input-bordered join-item w-full"
                        min="0"
                        max="99.99"
                        step="0.001"
                        value={commissionPercent}
                        onChange={(event) => setCommissionPercent(event.target.value)}
                        required
                      />
                      <span className="btn btn-disabled join-item">٪</span>
                    </div>
                    <span className="label">
                      <span className="label-text-alt">مثال: ۰٫۵ یعنی نیم درصد.</span>
                    </span>
                  </label>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="form-control">
                      <span className="label">
                        <span className="label-text font-semibold">تاریخ شروع (اختیاری)</span>
                      </span>
                      <input
                        type="date"
                        className="input input-bordered w-full"
                        value={startDate}
                        max={endDate || undefined}
                        onChange={(event) => setStartDate(event.target.value)}
                      />
                    </label>

                    <label className="form-control">
                      <span className="label">
                        <span className="label-text font-semibold">تاریخ پایان (اختیاری)</span>
                      </span>
                      <input
                        type="date"
                        className="input input-bordered w-full"
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(event) => setEndDate(event.target.value)}
                      />
                    </label>
                  </div>
                </div>

                <p className="rounded-box bg-base-200 p-3 text-sm text-base-content/70">
                  خالی گذاشتن تاریخ‌ها یعنی از سمت فرم محدودیت تاریخی تعیین نمی‌شود. زمان اجرای معاملات تابع
                  منطق فعلی موتور بک‌تست است.
                </p>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={
                    running ||
                    strategies.length === 0 ||
                    (scope === 'SINGLE' && eligibleInstruments.length === 0)
                  }
                >
                  {running ? (
                    <>
                      <span className="loading loading-spinner loading-sm" />
                      در حال اجرای بک‌تست…
                    </>
                  ) : (
                    'اجرای بک‌تست'
                  )}
                </button>
              </form>
            )}
          </div>
        </section>

        {result && (
          <>
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold">خلاصه نتیجه</h2>
                <span className="badge badge-success badge-outline">
                  اجرای شماره {number(result.backtestRunId)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Metric title="سرمایه اولیه" value={money(result.initialCapital)} />
                <Metric title="سرمایه نهایی" value={money(result.finalCapital)} />
                <Metric
                  title="بازده کل"
                  value={percent(result.totalReturnPercent)}
                  valueClass={
                    result.totalReturnPercent > 0
                      ? 'text-success'
                      : result.totalReturnPercent < 0
                        ? 'text-error'
                        : ''
                  }
                />
                <Metric title="تعداد معاملات" value={number(result.totalTrades)} />
                <Metric
                  title="معاملات سودده"
                  value={number(result.winningTrades)}
                  valueClass="text-success"
                />
                <Metric title="معاملات زیان‌ده" value={number(result.losingTrades)} valueClass="text-error" />
                <Metric title="موقعیت‌های باز" value={number(result.openTrades)} />
                <Metric title="وضعیت اجرا" value={result.status} />
              </div>
            </section>

            <section className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="card-title">فهرست معاملات</h2>
                    <p className="text-sm text-base-content/60">جزئیات معاملات ذخیره‌شده در دیتابیس</p>
                  </div>

                  <div className="join">
                    {(
                      [
                        ['ALL', 'همه'],
                        ['CLOSED', 'بسته‌شده'],
                        ['OPEN', 'باز']
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={`btn btn-sm join-item ${tradeFilter === value ? 'btn-active' : ''}`}
                        onClick={() => setTradeFilter(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {!details ? (
                  <p className="py-8 text-center text-base-content/60">جزئیات معاملات دریافت نشده است.</p>
                ) : filteredTrades.length === 0 ? (
                  <p className="py-8 text-center text-base-content/60">
                    معامله‌ای برای این فیلتر وجود ندارد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table table-zebra table-sm">
                      <thead>
                        <tr>
                          <th>نماد</th>
                          <th>نام نماد</th>
                          <th>وضعیت</th>
                          <th>تاریخ ورود</th>
                          <th>قیمت ورود</th>
                          <th>تعداد</th>
                          <th>تاریخ خروج</th>
                          <th>قیمت خروج</th>
                          <th>ارزش ورود</th>
                          <th>سود/زیان خالص</th>
                          <th>بازده معامله</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTrades.map((trade) => {
                          const pnl = Number(trade.net_pnl);
                          const returnPercent = Number(trade.return_percent);

                          return (
                            <tr key={trade.id}>
                              <td>{trade.instrument_symbol || '—'}</td>
                              <td>{trade.instrument_name || `شناسه ${number(trade.instrument_id)}`}</td>
                              <td>
                                <span
                                  className={`badge badge-sm ${
                                    trade.status.toUpperCase() === 'OPEN' ? 'badge-warning' : 'badge-ghost'
                                  }`}
                                >
                                  {trade.status.toUpperCase() === 'OPEN'
                                    ? 'باز'
                                    : trade.status.toUpperCase() === 'CLOSED'
                                      ? 'بسته‌شده'
                                      : trade.status}
                                </span>
                              </td>
                              <td>{date(trade.entry_date)}</td>
                              <td>{number(trade.entry_price)}</td>
                              <td>{number(trade.quantity)}</td>
                              <td>{date(trade.exit_date)}</td>
                              <td>{number(trade.exit_price)}</td>
                              <td>{money(trade.entry_value)}</td>
                              <td className={pnl > 0 ? 'text-success' : pnl < 0 ? 'text-error' : ''}>
                                {money(trade.net_pnl)}
                              </td>
                              <td
                                className={
                                  returnPercent > 0 ? 'text-success' : returnPercent < 0 ? 'text-error' : ''
                                }
                              >
                                {percent(trade.return_percent)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {details && (
                  <div className="mt-3 flex flex-wrap gap-5 border-t border-base-300 pt-4 text-sm text-base-content/70">
                    <span>تعداد ردیف‌های نمایش‌داده‌شده: {number(filteredTrades.length)}</span>
                    <span>حداکثر افت سرمایه: {percent(details.run.max_drawdown_percent)}</span>
                    <span>تاریخ تکمیل: {date(details.run.completed_at)}</span>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Metric({ title, value, valueClass = '' }: { title: string; value: string; valueClass?: string }) {
  return (
    <div className="stat rounded-box border border-base-300 bg-base-100 shadow-sm">
      <div className="stat-title">{title}</div>
      <div className={`stat-value text-xl md:text-2xl ${valueClass}`}>{value}</div>
    </div>
  );
}
