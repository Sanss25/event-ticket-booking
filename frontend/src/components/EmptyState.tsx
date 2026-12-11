export function EmptyState({ message, hint = 'Try another date or category to discover more.' }: { message: string; hint?: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-12 text-center"><div aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-500/15 text-2xl text-indigo-200">✦</div><p className="mt-4 text-lg font-semibold text-white">{message}</p><p className="mt-2 text-sm text-slate-400">{hint}</p></div>;
}
