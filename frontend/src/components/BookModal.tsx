import type { EventItem } from '../types';
import { Modal } from './Modal';

function inr(minor: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(minor / 100);
}

export function BookModal({
  event, quantity, onQuantityChange, busy, error, onClose, onConfirm,
}: {
  event: EventItem;
  quantity: number;
  onQuantityChange: (next: number) => void;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return <Modal title={`Book ${event.name}`} onClose={onClose}>
    <p className="text-sm text-slate-300">{event.venue} · {new Date(event.dateTime).toLocaleString()}</p>
    <div className="mt-6 flex items-center justify-between gap-4"><span className="font-medium">Tickets</span><div className="flex items-center gap-3"><button type="button" aria-label="Decrease tickets" disabled={quantity <= 1} onClick={() => onQuantityChange(quantity - 1)} className="min-h-11 min-w-11 rounded-full border border-slate-600 text-xl disabled:opacity-40">−</button><output aria-label="Selected tickets" className="min-w-6 text-center text-lg font-semibold">{quantity}</output><button type="button" aria-label="Increase tickets" disabled={quantity >= event.seatsAvailable || busy} onClick={() => onQuantityChange(quantity + 1)} className="min-h-11 min-w-11 rounded-full border border-slate-600 text-xl disabled:opacity-40">+</button></div></div>
    <div className="mt-6 flex items-center justify-between border-t border-slate-700 pt-4"><span className="text-slate-300">Total</span><strong className="text-2xl text-white">{inr(event.ticketPriceMinor * quantity)}</strong></div>
    {error && <p role="alert" className="mt-4 text-rose-300">{error}</p>}
    <button type="button" onClick={onConfirm} disabled={busy} className="mt-6 min-h-12 w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Booking…' : 'Confirm Booking'}</button>
  </Modal>;
}
