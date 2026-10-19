import IndicatorsPage from '@/components/indicators/IndicatorsPage';
import WorkspaceHero from '@/components/layout/WorkspaceHero';

export default function IndicatorsRoute() {
  return <main className="min-h-screen bg-base-200"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10"><WorkspaceHero eyebrow="Technical analysis" title="اندیکاتورها" description="محاسبه و پایش شاخص‌های تکنیکال روی تاریخچهٔ بازار." icon="⌁" /><IndicatorsPage /></div></main>;
}
