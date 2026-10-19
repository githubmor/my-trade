import SignalsPage from '@/components/signals/SignalsPage';
import WorkspaceHero from '@/components/layout/WorkspaceHero';

export default function SignalsRoute() {
  return <main className="min-h-screen bg-base-200"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10"><WorkspaceHero eyebrow="Market signals" title="سیگنال‌ها" description="جدیدترین شرایط و سیگنال‌های تولیدشده برای نمادهای بازار را بررسی کن." icon="↗" /><SignalsPage /></div></main>;
}
