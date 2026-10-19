import Link from 'next/link';

import TsetmcAdjustmentsControl from '@/components/market/TsetmcAdjustmentsControl';
import WorkspaceHero from '@/components/layout/WorkspaceHero';

export default function AdjustmentsPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-base-200">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6">
          <Link href="/data" className="btn btn-ghost btn-sm mb-3 px-0">
            ← بازگشت به داده‌های بازار
          </Link>
          <WorkspaceHero eyebrow="TSETMC · Corporate actions" title="مدیریت دریافت رویدادهای تعدیل" description="رویدادهای تعدیل قیمت و تغییر تعداد سهام را در این صفحه مستقل مدیریت کن. این مرحله اطلاعات رویدادها را ذخیره می‌کند و قیمت تاریخچه را تغییر نمی‌دهد." icon="⟳" />
        </div>

        <TsetmcAdjustmentsControl />
      </div>
    </main>
  );
}
