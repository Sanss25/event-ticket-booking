export function Toast({ message, variant = 'success' }: { message: string; variant?: 'success' | 'error' }) {
  if (!message) return null;
  const role = variant === 'error' ? 'alert' : 'status';
  const color = variant === 'error' ? 'text-rose-300' : 'text-emerald-300';
  return <p role={role} className={`mb-4 ${color}`}>{message}</p>;
}
