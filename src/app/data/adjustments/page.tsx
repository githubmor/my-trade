import Link from 'next/link';

import TsetmcAdjustmentsControl from '@/components/market/TsetmcAdjustmentsControl';

export default function AdjustmentsPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-base-200">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <header className="mb-6 rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
          <Link href="/data" className="btn btn-ghost btn-sm mb-4 px-0">
            ← بازگشت به داده‌های بازار
          </Link>
          <div className="mb-2 flex items-center gap-2">
            <span className="badge badge-info badge-outline">MARKET DATA</span>
            <span className="badge badge-ghost">TSETMC</span>
          </div>
          <h1 className="text-2xl font-bold">مدیریت دریافت رویدادهای تعدیل</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-base-content/60">
            دریافت رویدادهای تعدیل قیمت و تغییر تعداد سهام در این صفحه مستقل مدیریت می‌شود. این پردازش
            فقط اطلاعات رویدادها را ذخیره می‌کند و در این مرحله قیمت‌های تاریخچه را تغییر نمی‌دهد.
          </p>
        </header>

        <TsetmcAdjustmentsControl />
      </div>
    </main>
  );
}
