import StrategiesPage from '@/components/strategy/StrategiesPage';
import WorkspaceHero from '@/components/layout/WorkspaceHero';

export default function StrategiesRoute() {
  return <main className="min-h-screen bg-base-200"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10"><WorkspaceHero eyebrow="Strategy studio" title="استراتژی‌ها" description="قواعد ورود و خروج را مدیریت و نتایج ارزیابی تاریخی را مرور کن." icon="⌘" /><StrategiesPage /></div></main>;
}
