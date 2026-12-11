export function Skeleton({ label }: { label: string }) {
  return <p role="status" className="animate-pulse text-slate-300">{label}</p>;
}
