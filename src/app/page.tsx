'use client';

import Link from 'next/link';
import useSWR from 'swr';

type DashboardOverview = {
  summary: Record<string, number | string | null>;
  recentSignals: Array<{
    id: number;
    trading_date: string;
    signal_code: string;
    signal_direction: number;
    symbol: string | null;
    name: string | null;
  }>;
  latestBacktest: {
    id: number;
    status: string;
    total_return_percent: string | number | null;
    total_trades: number | null;
    winning_trades: number | null;
    completed_at: string | null;
    strategy_name: string | null;
  } | null;
};

const fetcher = async (url: string): Promise<DashboardOverview> => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('دریافت آمار داشبورد ناموفق بود');
  return response.json();
};

const formatNumber = (value: number | string | null | undefined) => {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number.toLocaleString('fa-IR') : '—';
};

const formatDate = (value: string | null | undefined) => value ? value.slice(0, 10).replaceAll('-', '/') : '—';

const modules = [
  { href: '/data', number: '01', title: 'داده‌های بازار', english: 'Market data', text: 'دریافت تاریخچه، به‌روزرسانی روزانه و بررسی پوشش نمادها', icon: '◫', tint: 'from-cyan-500/20 to-blue-500/5', tag: 'منبع داده' },
  { href: '/indicators', number: '02', title: 'اندیکاتورها', english: 'Indicators', text: 'محاسبه و مشاهده شاخص‌های تکنیکال روی داده‌های بازار', icon: '⌁', tint: 'from-violet-500/20 to-fuchsia-500/5', tag: 'تحلیل تکنیکال' },
  { href: '/signals', number: '03', title: 'سیگنال‌ها', english: 'Signals', text: 'پایش سیگنال‌های تولیدشده و جهت بازار', icon: '↗', tint: 'from-emerald-500/20 to-teal-500/5', tag: 'خروجی تحلیلی' },
  { href: '/strategies', number: '04', title: 'استراتژی‌ها', english: 'Strategies', text: 'تعریف قواعد و مشاهده نتایج ارزیابی تاریخی', icon: '⌘', tint: 'from-amber-500/20 to-orange-500/5', tag: 'قواعد معاملاتی' },
  { href: '/backtest', number: '05', title: 'بک‌تست', english: 'Backtesting', text: 'اجرای شبیه‌سازی و بررسی معاملات و بازده استراتژی', icon: '▥', tint: 'from-rose-500/20 to-pink-500/5', tag: 'ارزیابی عملکرد' },
  { href: '/data/adjustments', number: '06', title: 'رویدادهای تعدیل', english: 'Adjustments', text: 'مدیریت دریافت رویدادهای قیمت و تغییر تعداد سهام', icon: '⟳', tint: 'from-sky-500/20 to-indigo-500/5', tag: 'رویداد شرکتی' }
];

function Metric({ label, value, detail, icon, accent = 'text-base-content' }: { label: string; value: string; detail: string; icon: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-base-300/80 bg-base-100 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-sm text-base-content/60">{label}</span>
        <span className="flex size-10 items-center justify-center rounded-xl bg-base-200 text-lg">{icon}</span>
      </div>
      <div className={`mt-4 text-3xl font-bold tracking-tight ${accent}`}>{value}</div>
      <div className="mt-1 text-xs text-base-content/50">{detail}</div>
    </div>
  );
}

export default function HomePage() {
  const { data, error, isLoading } = useSWR<DashboardOverview>('/api/dashboard/overview', fetcher, { refreshInterval: 30000 });
  const summary = data?.summary;
  const metricValue = (value: number | string | null | undefined) =>
    isLoading || error || !summary ? '—' : formatNumber(value);
  const coverage = Number(summary?.total_instruments ?? 0) > 0
    ? Math.round((Number(summary?.instruments_with_history ?? 0) / Number(summary?.total_instruments ?? 1)) * 100)
    : 0;

  return (
    <main dir="rtl" className="min-h-screen bg-base-200">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
        <section className="relative isolate overflow-hidden rounded-4xl bg-linear-to-br from-slate-950 via-slate-900 to-blue-950 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-10">
          <div className="absolute -left-16 -top-24 -z-10 size-72 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="absolute -bottom-28 right-1/3 -z-10 size-72 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr] lg:items-end">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-cyan-100">
                <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
                داشبورد بازار سرمایه
              </div>
              <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
                تصویر روشن‌تری از <span className="text-cyan-300">بازار</span> داشته باش.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                وضعیت داده‌ها، تحلیل‌ها، سیگنال‌ها و بک‌تست‌ها را یک‌جا ببین و از همین‌جا وارد ابزار موردنیازت
                شو.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/data" className="btn border-0 bg-cyan-300 text-slate-950 hover:bg-cyan-200">
                  مشاهده وضعیت داده‌ها <span aria-hidden>←</span>
                </Link>
                <Link
                  href="/backtest"
                  className="btn btn-ghost border border-white/20 text-white hover:bg-white/10"
                >
                  شروع بک‌تست
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-5 backdrop-blur-sm">
              <div className="text-xs text-slate-300">پوشش تاریخچهٔ معاملاتی</div>
              <div className="mt-2 flex items-end gap-2">
                <strong className="text-4xl">{isLoading || error || !summary ? '—' : `${coverage}٪`}</strong>
                <span className="pb-1 text-xs text-slate-300">از نمادهای شناخته‌شده</span>
              </div>
              <progress
                className="progress progress-info mt-4 h-2 w-full bg-white/10"
                value={coverage}
                max="100"
              />
              <div className="mt-3 flex justify-between text-xs text-slate-300">
                <span>{metricValue(summary?.instruments_with_history)} نماد دارای تاریخچه</span>
                <span>{metricValue(summary?.total_instruments)} نماد</span>
              </div>
            </div>
          </div>
        </section>

        {error && (
          <div className="alert alert-warning">
            آمار داشبورد بارگیری نشد؛ ممکن است دیتابیس در دسترس نباشد.
          </div>
        )}

        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Market snapshot
              </div>
              <h2 className="mt-1 text-xl font-bold">نمای کلی بازار</h2>
            </div>
            <span className="text-xs text-base-content/50">به‌روزرسانی خودکار هر ۳۰ ثانیه</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Metric
              label="رکوردهای قیمت روزانه"
              value={metricValue(summary?.price_rows)}
              detail={`آخرین تاریخ: ${formatDate(String(summary?.latest_price_date ?? ''))}`}
              icon="▤"
              accent="text-cyan-700"
            />
            <Metric
              label="رکوردهای اندیکاتور"
              value={metricValue(summary?.indicator_rows)}
              detail={`${metricValue(summary?.instruments_with_indicators)} نماد · آخرین تاریخ: ${formatDate(String(summary?.latest_indicator_date ?? ''))}`}
              icon="⌁"
              accent="text-violet-700"
            />
            <Metric
              label="سیگنال‌های ثبت‌شده"
              value={metricValue(summary?.signal_rows)}
              detail={`${metricValue(summary?.bullish_signals)} صعودی · ${metricValue(summary?.bearish_signals)} نزولی`}
              icon="↗"
              accent="text-emerald-700"
            />
            <Metric
              label="استراتژی‌های فعال"
              value={metricValue(summary?.active_strategies)}
              detail={`${metricValue(summary?.strategy_entries)} ورود · ${metricValue(summary?.strategy_exits)} خروج ثبت‌شده`}
              icon="⌘"
              accent="text-amber-700"
            />
            <Metric
              label="اجراهای بک‌تست"
              value={metricValue(summary?.backtest_runs)}
              detail={`${metricValue(summary?.completed_backtests)} اجرای تکمیل‌شده`}
              icon="▥"
              accent="text-rose-700"
            />
            <Metric
              label="رویدادهای تعدیل قیمت"
              value={metricValue(summary?.price_adjustments)}
              detail={`${metricValue(summary?.adjusted_instruments)} نماد · ${metricValue(summary?.share_changes)} تغییر سهام`}
              icon="⟳"
              accent="text-violet-700"
            />
          </div>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Workspace</div>
              <h2 className="mt-1 text-xl font-bold">بخش‌های سامانه</h2>
            </div>
            <span className="hidden text-xs text-base-content/50 sm:block">هر ابزار در صفحهٔ مستقل خودش</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {modules.map((module) => (
              <Link
                key={module.href}
                href={module.href}
                className="group relative overflow-hidden rounded-2xl border border-base-300/80 bg-base-100 p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg"
              >
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-br ${module.tint} opacity-80`}
                />
                <div className="relative flex items-start justify-between">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-base-100/80 text-2xl shadow-sm ring-1 ring-base-300/70">
                    {module.icon}
                  </div>
                  <span className="font-mono text-xs tracking-widest text-base-content/35">
                    {module.number}
                  </span>
                </div>
                <div className="relative mt-8">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold">{module.title}</h3>
                    <span className="text-xs text-base-content/40">{module.english}</span>
                  </div>
                  <p className="mt-2 min-h-12 text-sm leading-6 text-base-content/60">{module.text}</p>
                  <div className="mt-5 flex items-center justify-between">
                    <span className="badge badge-ghost badge-sm">{module.tag}</span>
                    <span className="text-sm font-semibold text-primary transition group-hover:-translate-x-1">
                      ورود <span aria-hidden>←</span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="overflow-hidden rounded-2xl border border-base-300/80 bg-base-100 shadow-sm">
            <div className="flex items-center justify-between border-b border-base-200 px-5 py-4">
              <div>
                <h2 className="font-bold">آخرین سیگنال‌ها</h2>
                <p className="mt-1 text-xs text-base-content/50">جدیدترین خروجی ثبت‌شده در سیستم</p>
              </div>
              <Link href="/signals" className="btn btn-ghost btn-sm text-primary">
                همهٔ سیگنال‌ها ←
              </Link>
            </div>
            {!data?.recentSignals.length ? (
              <div className="px-5 py-12 text-center text-sm text-base-content/50">
                هنوز سیگنالی ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-base-200">
                {data.recentSignals.map((signal) => (
                  <div key={signal.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${signal.signal_direction > 0 ? 'bg-success/10 text-success' : signal.signal_direction < 0 ? 'bg-error/10 text-error' : 'bg-base-200'}`}
                      >
                        {signal.signal_direction > 0 ? '↗' : signal.signal_direction < 0 ? '↘' : '•'}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold">
                          {signal.symbol ?? signal.name ?? `نماد ${signal.id}`}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-base-content/50">
                          {signal.signal_code}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-left">
                      <div
                        className={`text-xs font-medium ${signal.signal_direction > 0 ? 'text-success' : signal.signal_direction < 0 ? 'text-error' : 'text-base-content/50'}`}
                      >
                        {signal.signal_direction > 0
                          ? 'صعودی'
                          : signal.signal_direction < 0
                            ? 'نزولی'
                            : 'خنثی'}
                      </div>
                      <div className="mt-1 text-xs text-base-content/45">
                        {formatDate(signal.trading_date)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-base-300/80 bg-base-100 p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">
                  Backtest lab
                </div>
                <h2 className="mt-1 font-bold">آخرین اجرای بک‌تست</h2>
              </div>
              <span className="flex size-10 items-center justify-center rounded-xl bg-rose-500/10 text-xl text-rose-600">
                ▥
              </span>
            </div>
            {data?.latestBacktest ? (
              <>
                <div className="mt-6 flex items-end justify-between gap-4">
                  <div>
                    <div className="text-xs text-base-content/50">استراتژی</div>
                    <div className="mt-1 font-semibold">
                      {data.latestBacktest.strategy_name ?? 'بدون نام'}
                    </div>
                  </div>
                  <span
                    className={`badge ${data.latestBacktest.status === 'COMPLETED' ? 'badge-success' : data.latestBacktest.status === 'FAILED' ? 'badge-error' : 'badge-warning'}`}
                  >
                    {data.latestBacktest.status}
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-base-200 p-3">
                    <div className="text-xs text-base-content/50">بازده</div>
                    <div className="mt-1 text-xl font-bold">
                      {data.latestBacktest.total_return_percent == null
                        ? '—'
                        : `${formatNumber(data.latestBacktest.total_return_percent)}٪`}
                    </div>
                  </div>
                  <div className="rounded-xl bg-base-200 p-3">
                    <div className="text-xs text-base-content/50">تعداد معاملات</div>
                    <div className="mt-1 text-xl font-bold">
                      {formatNumber(data.latestBacktest.total_trades)}
                    </div>
                  </div>
                </div>
                <div className="mt-4 text-xs text-base-content/45">
                  {data.latestBacktest.completed_at
                    ? `تکمیل: ${formatDate(data.latestBacktest.completed_at)}`
                    : `شناسه اجرا: ${data.latestBacktest.id}`}
                </div>
              </>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-base-300 px-4 py-8 text-center">
                <p className="text-sm text-base-content/55">هنوز اجرای بک‌تستی ثبت نشده است.</p>
              </div>
            )}
            <Link href="/backtest" className="btn btn-primary btn-sm mt-5 w-full">
              رفتن به صفحهٔ بک‌تست
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300/70 pt-5 text-xs text-base-content/45">
          <span>Market Intelligence · تحلیل داده بر پایهٔ خروجی‌های ثبت‌شده</span>
          <span>{metricValue(summary?.active_jobs)} پردازش فعال</span>
        </footer>
      </div>
    </main>
  );
}
