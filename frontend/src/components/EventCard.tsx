import type { EventItem } from '../types';

const categoryStyles: Record<string, string> = {
  concert: 'from-fuchsia-500/70 via-violet-600/50 to-indigo-900/10',
  conference: 'from-sky-500/70 via-cyan-700/50 to-indigo-900/10',
  sports: 'from-amber-500/70 via-orange-600/50 to-indigo-900/10',
  theatre: 'from-rose-500/70 via-pink-700/50 to-indigo-900/10',
};

function inr(minor: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(minor / 100);
}

export function EventCard({ event, onBook, bookingBusy = false }: { event: EventItem; onBook: () => void; bookingBusy?: boolean }) {
  const started = new Date(event.dateTime).getTime() <= Date.now();
  const soldOut = event.seatsAvailable <= 0;
  const fewSeats = event.seatsAvailable > 0 && event.seatsAvailable <= 10;
  const progress = soldOut ? 0 : Math.min(event.seatsAvailable, 100);
  const gradient = categoryStyles[event.category] ?? categoryStyles.concert;

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-1 hover:border-indigo-500/60 hover:shadow-xl hover:shadow-indigo-950/40">
      <div className={`relative h-28 bg-gradient-to-br ${gradient}`}><div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(255,255,255,0.22),transparent_35%)]" /><span className="absolute bottom-4 left-5 rounded-full border border-white/20 bg-slate-950/40 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur">{event.category}</span></div>
      <div className="p-5">
        <h2 className="text-xl font-bold tracking-tight text-white">{event.name}</h2>
        <p className="mt-1 text-sm text-slate-400">{event.venue}</p>
        <p className="mt-4 text-sm text-slate-300">{new Date(event.dateTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <p className="mt-4 text-2xl font-bold text-indigo-200">{inr(event.ticketPriceMinor)}</p>
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm"><span className="text-slate-300">{event.seatsAvailable} seats left</span>{soldOut ? <span className="rounded-full bg-rose-950 px-2.5 py-1 text-xs font-semibold text-rose-200">Sold out</span> : fewSeats ? <span className="rounded-full bg-amber-950 px-2.5 py-1 text-xs font-semibold text-amber-200">Only a few left</span> : null}</div>
          <div role="meter" aria-label={`${event.name} seat availability`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-slate-800"><div className={`h-full rounded-full transition-all ${fewSeats ? 'bg-amber-400' : 'bg-gradient-to-r from-fuchsia-400 to-indigo-400'}`} style={{ width: `${progress}%` }} /></div>
        </div>
        <button type="button" aria-label={`Book tickets for ${event.name}`} title={soldOut ? 'This event is sold out' : started ? 'This event has already started' : undefined} disabled={soldOut || started || bookingBusy} onClick={onBook} className="mt-5 min-h-12 w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-4 py-3 font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:bg-none disabled:text-slate-400 disabled:opacity-70">{started ? 'Event started' : soldOut ? 'Unavailable' : 'Book Tickets'}</button>
      </div>
    </article>
  );
}
