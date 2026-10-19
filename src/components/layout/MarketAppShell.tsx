'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navigation = [
  { href: '/', label: 'داشبورد', short: 'خانه' },
  { href: '/data', label: 'داده‌های بازار', short: 'داده' },
  { href: '/indicators', label: 'اندیکاتورها', short: 'اندیکاتور' },
  { href: '/signals', label: 'سیگنال‌ها', short: 'سیگنال' },
  { href: '/strategies', label: 'استراتژی‌ها', short: 'استراتژی' },
  { href: '/backtest', label: 'بک‌تست', short: 'بک‌تست' },
  { href: '/data/adjustments', label: 'تعدیل‌ها', short: 'تعدیل' }
];

export default function MarketAppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === '/') return pathname === '/';
    if (href === '/data') return pathname === '/data';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/95 text-white shadow-lg shadow-slate-950/10 backdrop-blur-xl">
        <div className="mx-auto flex max-w-360 items-center gap-5 px-4 py-3 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-cyan-300 to-blue-500 text-lg font-black text-slate-950 shadow-lg shadow-cyan-500/15">
              M
            </span>
            <span className="hidden sm:block">
              <span className="block text-sm font-bold tracking-wide">MY TRADE</span>
              <span className="block text-[10px] tracking-[0.18em] text-slate-400">MARKET INTELLIGENCE</span>
            </span>
          </Link>

          <div className="hidden h-8 w-px bg-white/10 lg:block" />

          <nav
            aria-label="ناوبری اصلی"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-none"
          >
            {navigation.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 rounded-xl px-3 py-2 text-xs font-medium transition sm:px-3.5 sm:text-sm ${active ? 'bg-white/10 text-cyan-200 ring-1 ring-inset ring-white/10' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
                >
                  <span className="hidden md:inline">{item.label}</span>
                  <span className="md:hidden">{item.short}</span>
                </Link>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/5 px-3 py-1.5 text-[11px] text-emerald-200 xl:flex">
            <span className="size-1.5 rounded-full bg-emerald-400" /> بازار ایران
          </div>
        </div>
      </header>
      {children}
    </>
  );
}
