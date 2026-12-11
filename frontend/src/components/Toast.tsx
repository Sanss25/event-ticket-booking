export function Toast({ message, variant = 'success' }: { message: string; variant?: 'success' | 'error' }) {
  if (!message) return null;
  const role = variant === 'error' ? 'alert' : 'status';
  const color = variant === 'error' ? 'text-rose-300' : 'text-emerald-300';
  return <div role={role} className={`fixed right-4 top-20 z-50 max-w-[calc(100vw-2rem)] rounded-xl border px-4 py-3 shadow-xl backdrop-blur transition-all sm:right-6 ${variant === 'error' ? 'border-rose-800 bg-rose-950/95 text-rose-100' : 'border-emerald-800 bg-emerald-950/95 text-emerald-100'} ${color}`}>{message}</div>;
}
