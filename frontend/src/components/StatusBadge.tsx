export function StatusBadge({ status }: { status: string }) {
  const cancelled = status.toUpperCase() === 'CANCELLED';
  return <span className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${cancelled ? 'bg-slate-700 text-slate-200' : 'bg-emerald-950 text-emerald-200'}`}>{cancelled ? 'Cancelled' : 'Confirmed'}</span>;
}
