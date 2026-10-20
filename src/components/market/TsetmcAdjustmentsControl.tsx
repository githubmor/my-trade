'use client';

import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';

type JobStatus = 'CREATED' | 'RUNNING' | 'STOP_REQUESTED' | 'COMPLETED' | 'FAILED' | 'STOPPED';

interface ProcessingJob {
  id: number;
  targetId: number | null;
  status: JobStatus;
  processed: number;
  skipped: number;
  failed: number;
  total: number;
  errorMessage: string | null;
}

interface InstrumentOption {
  id: number;
  sourceId: string;
  symbol: string | null;
  name: string | null;
  instrumentType: string;
  priceAdjustmentCount: number;
  shareChangeCount: number;
  syncStatus: 'NOT_CHECKED' | 'HAS_ADJUSTMENTS' | 'NO_ADJUSTMENTS' | 'ERROR';
  lastAttemptAt: string | null;
  lastError: string | null;
}

interface InstrumentList { items: InstrumentOption[]; total: number; page: number; pageSize: number }
interface AdjustmentIssueReport {
  total: number;
  items: Array<{
    instrumentId: number;
    symbol: string | null;
    name: string | null;
    eventDate: string;
    code: string;
    message: string;
    records: Array<{ adjustedClose: string | null; unadjustedClose: string | null }>;
    previousTradingDate: string | null;
    previousClose: string | null;
    eventDayClose: string | null;
    appliedAt: string;
  }>;
}
interface AdjustmentDetails {
  instrument: { id: number; source_id: string; symbol: string | null; name: string | null };
  priceAdjustments: Array<{ id: string; event_date: string; adjusted_close: string | null; unadjusted_close: string | null; corporate_type_code: string | null }>;
  shareChanges: Array<{ id: string; event_date: string; number_of_shares_old: string | null; number_of_shares_new: string | null }>;
  application: null | {
    status: 'SUCCESS' | 'WARNING' | 'ERROR' | 'NO_DATA' | 'NO_ADJUSTMENTS';
    adjusted_row_count: number;
    event_count: number;
    issue_count: number;
    issues: Array<{
      eventDate: string;
      code: string;
      message: string;
      records: Array<{ adjustedClose: string | null; unadjustedClose: string | null }>;
      previousTradingDate: string | null;
      previousClose: string | null;
      eventDayClose: string | null;
    }>;
    applied_at: string;
  };
}

type Scope = 'stocks_and_funds' | 'instrument';

const fetcher = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('دریافت اطلاعات ناموفق بود');
  return response.json();
};

function statusLabel(status: JobStatus) {
  switch (status) {
    case 'CREATED': return 'در صف اجرا';
    case 'RUNNING': return 'در حال اجرا';
    case 'STOP_REQUESTED': return 'در حال توقف';
    case 'COMPLETED': return 'تکمیل شد';
    case 'FAILED': return 'ناموفق';
    case 'STOPPED': return 'متوقف شد';
  }
}

function statusClass(status: JobStatus) {
  switch (status) {
    case 'RUNNING': return 'badge-info';
    case 'STOP_REQUESTED': return 'badge-warning';
    case 'COMPLETED': return 'badge-success';
    case 'FAILED': return 'badge-error';
    case 'STOPPED': return 'badge-warning';
    default: return 'badge-ghost';
  }
}

export default function TsetmcAdjustmentsControl() {
  const [scope, setScope] = useState<Scope>('stocks_and_funds');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<InstrumentOption | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState('');
  const [listFilter, setListFilter] = useState('ALL');
  const [listPage, setListPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const searchKey = debouncedSearch.length >= 2
    ? `/api/market/adjustments/instruments?q=${encodeURIComponent(debouncedSearch)}`
    : null;
  const { data: options = [], isLoading: isSearching } = useSWR<InstrumentOption[]>(searchKey, fetcher);

  const targetId = scope === 'instrument' ? selected?.id ?? null : null;
  const jobQuery = useMemo(() => {
    const params = new URLSearchParams({ jobType: 'TSETMC_ADJUSTMENTS' });
    if (targetId !== null) params.set('targetId', String(targetId));
    return `/api/market/jobs?${params.toString()}`;
  }, [targetId]);

  const { data: job, mutate } = useSWR<ProcessingJob | null>(jobQuery, fetcher, {
    refreshInterval: (latest) => latest && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(latest.status) ? 2000 : 0,
    revalidateOnFocus: false
  });
  const applyJobQuery = useMemo(() => {
    const params = new URLSearchParams({ jobType: 'PRICE_ADJUSTMENTS_APPLY' });
    if (targetId !== null) params.set('targetId', String(targetId));
    return `/api/market/jobs?${params.toString()}`;
  }, [targetId]);
  const { data: applyJob, mutate: mutateApplyJob } = useSWR<ProcessingJob | null>(applyJobQuery, fetcher, {
    refreshInterval: latest => latest && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(latest.status) ? 2000 : 0,
    revalidateOnFocus: false
  });
  const active = Boolean(job && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(job.status));
  const activeApply = Boolean(applyJob && ['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(applyJob.status));
  const issueQuery = `/api/market/adjustments/applications${targetId === null ? '' : `?targetId=${targetId}`}`;
  const { data: issueReport, mutate: mutateIssueReport } = useSWR<AdjustmentIssueReport>(issueQuery, fetcher, {
    refreshInterval: () => activeApply || active ? 3000 : 0
  });

  const listKey = `/api/market/adjustments/instruments?${new URLSearchParams({ q: listSearch.trim(), status: listFilter, page: String(listPage) })}`;
  const { data: instrumentList, isLoading: listLoading } = useSWR<InstrumentList>(listKey, fetcher, {
    refreshInterval: () => active || activeApply ? 5000 : 0
  });
  const detailKey = selected ? `/api/market/adjustments/instruments/${selected.id}` : null;
  const { data: details, isLoading: detailsLoading, mutate: mutateDetails } = useSWR<AdjustmentDetails>(detailKey, fetcher, {
    refreshInterval: () => active || activeApply ? 3000 : 0
  });

  const completedUnits = job ? job.processed + job.skipped + job.failed : 0;
  const progress = job && job.total > 0 ? Math.min(100, Math.round((completedUnits / job.total) * 100)) : 0;

  useEffect(() => {
    if (!job || active) return;
    void mutateIssueReport();
    if (selected) void mutateDetails();
  }, [job, active, selected, mutateDetails, mutateIssueReport]);

  useEffect(() => {
    if (!applyJob || activeApply) return;
    void mutateIssueReport();
    if (selected) void mutateDetails();
  }, [applyJob, activeApply, selected, mutateDetails, mutateIssueReport]);

  async function start() {
    if (isStarting || active || (scope === 'instrument' && targetId === null)) return;
    setError(null);
    setIsStarting(true);
    try {
      const response = await fetch('/api/market/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobType: 'TSETMC_ADJUSTMENTS', targetId })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'شروع دریافت ناموفق بود');
      await mutate(result.job);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'شروع دریافت ناموفق بود');
    } finally {
      setIsStarting(false);
    }
  }

  async function stop() {
    const activeJob = activeApply ? applyJob : job;
    if (!activeJob || isStopping) return;
    setError(null);
    setIsStopping(true);
    try {
      const response = await fetch(`/api/market/jobs/${activeJob.id}/stop`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'توقف Job ناموفق بود');
      if (activeApply) await mutateApplyJob(); else await mutate();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'توقف Job ناموفق بود');
    } finally {
      setIsStopping(false);
    }
  }

  async function applyStoredAdjustments() {
    if (activeApply || active || (scope === 'instrument' && targetId === null)) return;
    setError(null);
    setIsStarting(true);
    try {
      const response = await fetch('/api/market/jobs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobType: 'PRICE_ADJUSTMENTS_APPLY', targetId })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'شروع اعمال تعدیل ناموفق بود');
      await mutateApplyJob(result.job);
      if (selected) await mutateDetails();
      await mutateIssueReport();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'شروع اعمال تعدیل ناموفق بود');
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
    <section className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-5 p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="card-title text-base">دریافت تعدیل قیمت و تغییر تعداد سهام</h2>
            <p className="text-sm text-base-content/60">
            دریافت رویدادها پس از ذخیره، سری تعدیل‌شده را از تاریخچهٔ موجود بازسازی می‌کند. قیمت‌های خام دست‌نخورده می‌مانند.
            </p>
          </div>
          {job && <span className={`badge ${statusClass(job.status)}`}>{statusLabel(job.status)}</span>}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            className={`rounded-box border p-4 text-right ${scope === 'stocks_and_funds' ? 'border-primary bg-primary/5' : 'border-base-300'}`}
            onClick={() => setScope('stocks_and_funds')}
            disabled={active || activeApply}
          >
            <span className="font-semibold">سهام و صندوق‌ها</span>
            <span className="mt-1 block text-xs text-base-content/60">دامنهٔ پیش‌فرض بازار؛ پردازش ترتیبی و قابل توقف</span>
          </button>
          <button
            type="button"
            className={`rounded-box border p-4 text-right ${scope === 'instrument' ? 'border-primary bg-primary/5' : 'border-base-300'}`}
            onClick={() => setScope('instrument')}
            disabled={active || activeApply}
          >
            <span className="font-semibold">یک نماد مشخص</span>
            <span className="mt-1 block text-xs text-base-content/60">برای بررسی یا تکمیل یک نماد بدون اجرای دسته‌ای</span>
          </button>
        </div>

        {scope === 'instrument' && (
          <div>
            <label htmlFor="adjustment-instrument-search" className="mb-2 block text-sm font-medium">جست‌وجوی نماد یا نام</label>
            <input
              id="adjustment-instrument-search"
              className="input input-bordered w-full"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setSelected(null); }}
              placeholder="حداقل دو نویسه وارد کنید"
              disabled={active || activeApply}
            />
            {isSearching && <p className="mt-2 text-xs text-base-content/60">در حال جست‌وجو...</p>}
            {options.length > 0 && !selected && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-box border border-base-300">
                {options.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className="flex w-full items-center justify-between gap-3 border-b border-base-200 p-3 text-right last:border-b-0 hover:bg-base-200"
                    onClick={() => { setSelected(option); setSearch(`${option.symbol ?? ''} — ${option.name ?? ''}`); }}
                  >
                    <span><strong>{option.symbol ?? option.name ?? option.sourceId}</strong><span className="mr-2 text-xs text-base-content/60">{option.name}</span></span>
                    <span className="text-xs text-base-content/60">تعدیل: {option.priceAdjustmentCount.toLocaleString('fa-IR')} · تغییر سهام: {option.shareChangeCount.toLocaleString('fa-IR')}</span>
                  </button>
                ))}
              </div>
            )}
            {selected && (
              <div className="alert mt-2 py-2 text-sm">
                <span>رویدادهای موجود: تعدیل قیمت {selected.priceAdjustmentCount.toLocaleString('fa-IR')}، تغییر سهام {selected.shareChangeCount.toLocaleString('fa-IR')}</span>
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => { setSelected(null); setSearch(''); }}>تغییر نماد</button>
              </div>
            )}
            {debouncedSearch.length >= 2 && !isSearching && options.length === 0 && !selected && (
              <p className="mt-2 text-xs text-warning">نمادی با این عبارت پیدا نشد.</p>
            )}
          </div>
        )}

        {job && (
          <div className="space-y-3 rounded-box bg-base-200 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-base-content/60">Job #{job.id} · پیشرفت نمادها</span>
              <span className="font-medium">{completedUnits.toLocaleString('fa-IR')} / {job.total.toLocaleString('fa-IR')}</span>
            </div>
            <progress className="progress progress-info w-full" value={progress} max="100" />
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-lg bg-base-100 p-2"><div className="text-base-content/50">دارای رویداد</div><strong>{job.processed.toLocaleString('fa-IR')}</strong></div>
              <div className="rounded-lg bg-base-100 p-2"><div className="text-base-content/50">بدون رویداد</div><strong>{job.skipped.toLocaleString('fa-IR')}</strong></div>
              <div className="rounded-lg bg-base-100 p-2"><div className="text-base-content/50">خطا</div><strong>{job.failed.toLocaleString('fa-IR')}</strong></div>
            </div>
            {job.status === 'FAILED' && job.errorMessage && <div className="alert alert-error text-sm">{job.errorMessage}</div>}
          </div>
        )}

        {applyJob && (
          <div className="space-y-3 rounded-box border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">اعمال روی تاریخچهٔ ذخیره‌شده · Job #{applyJob.id}</span>
              <span className={`badge ${statusClass(applyJob.status)}`}>{statusLabel(applyJob.status)}</span>
            </div>
            <div className="text-xs text-base-content/60">
              {applyJob.processed.toLocaleString('fa-IR')} نماد موفق · {applyJob.failed.toLocaleString('fa-IR')} نماد نیازمند بررسی از {applyJob.total.toLocaleString('fa-IR')}
            </div>
            <progress className="progress progress-primary w-full" value={applyJob.total ? Math.min(100, Math.round(((applyJob.processed + applyJob.skipped + applyJob.failed) / applyJob.total) * 100)) : 0} max="100" />
            {applyJob.status === 'FAILED' && applyJob.errorMessage && <div className="alert alert-error text-sm">{applyJob.errorMessage}</div>}
          </div>
        )}

        {issueReport && (issueReport.total > 0 || applyJob) && (
          <div className="space-y-3 rounded-box border border-warning/30 bg-warning/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <strong className="text-sm">گزارش موارد نیازمند بررسی</strong>
              <span className={`badge ${issueReport.total > 0 ? 'badge-warning' : 'badge-success'}`}>
                {issueReport.total.toLocaleString('fa-IR')} مورد
              </span>
            </div>
            {issueReport.total === 0 ? <p className="text-xs text-base-content/60">برای نمادهای پردازش‌شده موردی گزارش نشده است.</p> : (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {issueReport.items.map((issue, index) => <div key={`${issue.instrumentId}-${issue.eventDate}-${issue.code}-${index}`} className="rounded-lg bg-base-100 p-3 text-xs">
                  <strong>{issue.symbol ?? issue.name ?? issue.instrumentId} · {new Date(issue.eventDate).toLocaleDateString('fa-IR')} · {issue.code}</strong>
                  <p className="mt-1">{issue.message}</p>
                  <p className="mt-1 text-base-content/60">قیمت‌های رویداد: {issue.records.map(record => `${record.adjustedClose ?? '—'} ← ${record.unadjustedClose ?? '—'}`).join('، ')} · روز قبل: {issue.previousTradingDate ? `${new Date(issue.previousTradingDate).toLocaleDateString('fa-IR')} / ${issue.previousClose ?? '—'}` : 'بدون تاریخچه'} · قیمت روز رویداد: {issue.eventDayClose ?? '—'}</p>
                </div>)}
                {issueReport.total > issueReport.items.length && <p className="text-center text-xs text-base-content/60">۱۰۰ مورد اخیر از {issueReport.total.toLocaleString('fa-IR')} مورد</p>}
              </div>
            )}
          </div>
        )}

        {error && <div className="alert alert-error text-sm">{error}</div>}

        <div className="flex justify-end">
          {active || activeApply ? (
            <button type="button" className="btn btn-warning" disabled={isStopping || job?.status === 'STOP_REQUESTED' || applyJob?.status === 'STOP_REQUESTED'} onClick={stop}>
              {isStopping || job?.status === 'STOP_REQUESTED' || applyJob?.status === 'STOP_REQUESTED' ? 'در حال توقف...' : 'توقف پس از نماد جاری'}
            </button>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-outline btn-primary" disabled={isStarting || (scope === 'instrument' && targetId === null)} onClick={applyStoredAdjustments}>
                {isStarting ? 'در حال شروع...' : 'اعمال تعدیل‌های ذخیره‌شده'}
              </button>
              <button type="button" className="btn btn-primary" disabled={isStarting} onClick={start}>
                {isStarting ? 'در حال شروع...' : job ? 'اجرای دوبارهٔ دریافت و اعمال' : 'شروع دریافت و اعمال'}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>

    <aside className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="card-title text-base">وضعیت نمادها</h2>
            <p className="text-xs text-base-content/60">وضعیت دریافت و رویدادهای هر نماد؛ برای دیدن جزئیات انتخاب کن.</p>
          </div>
          <span className="badge badge-ghost">{(instrumentList?.total ?? 0).toLocaleString('fa-IR')} نماد</span>
        </div>
        <input className="input input-bordered w-full" value={listSearch} onChange={event => { setListSearch(event.target.value); setListPage(1); }} placeholder="جست‌وجوی نماد یا نام" aria-label="جست‌وجوی فهرست نمادها" />
        <div className="flex flex-wrap gap-2">
          {[['ALL', 'همه'], ['HAS_ADJUSTMENTS', 'دارای تعدیل'], ['NO_ADJUSTMENTS', 'بدون تعدیل'], ['ERROR', 'خطا'], ['NOT_CHECKED', 'بررسی‌نشده']].map(([value, label]) => (
            <button type="button" key={value} onClick={() => { setListFilter(value); setListPage(1); }} className={`btn btn-xs ${listFilter === value ? 'btn-primary' : 'btn-ghost'}`}>{label}</button>
          ))}
        </div>
        {listLoading && <p className="py-6 text-center text-sm text-base-content/60">در حال بارگذاری فهرست…</p>}
        <div className="max-h-[26rem] overflow-y-auto rounded-box border border-base-300">
          {instrumentList?.items.map(item => (
            <button type="button" key={item.id} onClick={() => { setSelected(item); setScope('instrument'); setSearch(`${item.symbol ?? ''} — ${item.name ?? ''}`); }} className={`flex w-full items-center justify-between gap-3 border-b border-base-200 p-3 text-right last:border-0 hover:bg-base-200 ${selected?.id === item.id ? 'bg-primary/10' : ''}`}>
              <span className="min-w-0"><strong className="block truncate">{item.symbol ?? item.sourceId}</strong><span className="block truncate text-xs text-base-content/60">{item.name ?? item.instrumentType}</span></span>
              <span className="shrink-0 text-left"><span className={`badge badge-sm ${item.syncStatus === 'ERROR' ? 'badge-error' : item.syncStatus === 'HAS_ADJUSTMENTS' ? 'badge-success' : item.syncStatus === 'NO_ADJUSTMENTS' ? 'badge-ghost' : 'badge-warning'}`}>{item.syncStatus === 'ERROR' ? 'خطا' : item.syncStatus === 'HAS_ADJUSTMENTS' ? 'دارای تعدیل' : item.syncStatus === 'NO_ADJUSTMENTS' ? 'بدون تعدیل' : 'بررسی‌نشده'}</span><span className="mt-1 block text-[11px] text-base-content/60">تعدیل {item.priceAdjustmentCount.toLocaleString('fa-IR')} · سهام {item.shareChangeCount.toLocaleString('fa-IR')}</span></span>
            </button>
          ))}
          {!listLoading && instrumentList?.items.length === 0 && <p className="p-6 text-center text-sm text-base-content/60">نمادی با این فیلتر پیدا نشد.</p>}
        </div>
        {instrumentList && instrumentList.total > instrumentList.pageSize && <div className="flex items-center justify-between text-sm"><button className="btn btn-ghost btn-sm" disabled={listPage <= 1} onClick={() => setListPage(page => page - 1)}>قبلی</button><span>{listPage.toLocaleString('fa-IR')} از {Math.ceil(instrumentList.total / instrumentList.pageSize).toLocaleString('fa-IR')}</span><button className="btn btn-ghost btn-sm" disabled={listPage >= Math.ceil(instrumentList.total / instrumentList.pageSize)} onClick={() => setListPage(page => page + 1)}>بعدی</button></div>}

        {selected && <section className="mt-2 space-y-4 border-t border-base-300 pt-4">
          <div className="flex items-center justify-between"><h3 className="font-semibold">{selected.symbol ?? selected.sourceId} <span className="font-normal text-base-content/60">· رویدادها</span></h3><button className="btn btn-ghost btn-xs" onClick={() => setSelected(null)}>بستن جزئیات</button></div>
          {selected.lastError && <div className="alert alert-error py-2 text-xs"><span>آخرین خطا: {selected.lastError}</span></div>}
          {detailsLoading && <p className="text-sm text-base-content/60">در حال دریافت جزئیات…</p>}
          {details && <>
            <div className="rounded-box border border-base-300 bg-base-200 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>سری قیمت تعدیل‌شده</strong>
                {details.application && <span className={`badge ${details.application.status === 'SUCCESS' ? 'badge-success' : details.application.status === 'WARNING' || details.application.status === 'ERROR' ? 'badge-warning' : 'badge-ghost'}`}>
                  {details.application.status === 'SUCCESS' ? 'اعمال شده' : details.application.status === 'WARNING' ? 'اعمال با مورد قابل بررسی' : details.application.status === 'NO_DATA' ? 'تاریخچه موجود نیست' : details.application.status === 'NO_ADJUSTMENTS' ? 'رویداد تعدیل ندارد' : 'خطا'}
                </span>}
                {!details.application && <span className="badge badge-ghost">هنوز اجرا نشده</span>}
              </div>
              {details.application && <p className="mt-2 text-xs text-base-content/60">
                {details.application.adjusted_row_count.toLocaleString('fa-IR')} روز بازسازی‌شده · {details.application.event_count.toLocaleString('fa-IR')} رکورد رویداد · {new Date(details.application.applied_at).toLocaleString('fa-IR')}
              </p>}
              <p className="mt-1 text-xs text-base-content/60">قیمت‌های اصلی در daily_prices حفظ می‌شوند؛ خروجی در جدول سری تعدیل‌شده ذخیره می‌شود.</p>
            </div>
            {details.application?.issues.map((issue, index) => <div key={`${issue.eventDate}-${issue.code}-${index}`} className="alert alert-warning items-start py-2 text-xs">
              <div>
                <strong>{selected.symbol ?? selected.sourceId} · {new Date(issue.eventDate).toLocaleDateString('fa-IR')} · {issue.code}</strong>
                <p>{issue.message}</p>
                <p>قیمت‌های رویداد: {issue.records.map(record => `${record.adjustedClose ?? '—'} ← ${record.unadjustedClose ?? '—'}`).join('، ')} · روز قبل: {issue.previousTradingDate ? `${new Date(issue.previousTradingDate).toLocaleDateString('fa-IR')} / ${issue.previousClose ?? '—'}` : 'بدون تاریخچه'} · قیمت روز رویداد: {issue.eventDayClose ?? '—'}</p>
              </div>
            </div>)}
            <div><h4 className="mb-2 text-sm font-medium">تعدیل‌های قیمت ({details.priceAdjustments.length.toLocaleString('fa-IR')})</h4><div className="max-h-52 overflow-auto rounded-box border border-base-300"><table className="table table-sm"><thead><tr><th>تاریخ</th><th>قیمت تعدیل‌شده</th><th>قیمت بدون تعدیل</th><th>نوع</th></tr></thead><tbody>{details.priceAdjustments.map(event => <tr key={event.id}><td>{new Date(event.event_date).toLocaleDateString('fa-IR')}</td><td>{event.adjusted_close ?? '—'}</td><td>{event.unadjusted_close ?? '—'}</td><td>{event.corporate_type_code ?? '—'}</td></tr>)}{details.priceAdjustments.length === 0 && <tr><td colSpan={4} className="text-center text-base-content/50">رویداد تعدیل قیمتی ثبت نشده است.</td></tr>}</tbody></table></div></div>
            <div><h4 className="mb-2 text-sm font-medium">تغییر تعداد سهام ({details.shareChanges.length.toLocaleString('fa-IR')})</h4><div className="max-h-44 overflow-auto rounded-box border border-base-300"><table className="table table-sm"><thead><tr><th>تاریخ</th><th>سهام قبل</th><th>سهام بعد</th></tr></thead><tbody>{details.shareChanges.map(event => <tr key={event.id}><td>{new Date(event.event_date).toLocaleDateString('fa-IR')}</td><td>{event.number_of_shares_old ?? '—'}</td><td>{event.number_of_shares_new ?? '—'}</td></tr>)}{details.shareChanges.length === 0 && <tr><td colSpan={3} className="text-center text-base-content/50">تغییر سهامی ثبت نشده است.</td></tr>}</tbody></table></div></div>
          </>}
        </section>}
      </div>
    </aside>
    </div>
  );
}
