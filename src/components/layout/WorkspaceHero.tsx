export default function WorkspaceHero({
  eyebrow,
  title,
  description,
  icon
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: string;
}) {
  return (
    <header className="relative isolate mb-7 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-6 py-6 text-white shadow-lg sm:px-8 sm:py-7">
      <div className="absolute -left-12 -top-20 -z-10 size-56 rounded-full bg-cyan-400/15 blur-3xl" />
      <div className="absolute -bottom-24 right-1/2 -z-10 size-48 rounded-full bg-violet-500/15 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] text-2xl text-cyan-200">{icon}</span>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/80">{eyebrow}</div>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p>
        </div>
      </div>
    </header>
  );
}
