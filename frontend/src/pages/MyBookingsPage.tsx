import { useCallback, useEffect, useState } from 'react';
import { readApiError } from '../api';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Navbar } from '../components/Navbar';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { Toast } from '../components/Toast';
import { useAuthorizedRequest } from '../hooks/useAuthorizedRequest';
import type { BookingItem } from '../types';

function inr(minor: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(minor / 100);
}

export function MyBookingsPage() {
  const request = useAuthorizedRequest();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelMessage, setCancelMessage] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await request('/bookings/me');
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      setBookings((await response.json()) as BookingItem[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadBookings(); }, [loadBookings]);

  async function confirmCancellation() {
    if (!bookingToCancel) return;
    setCancelError('');
    setCancelBusy(true);
    try {
      const response = await request(`/bookings/${bookingToCancel.id}/cancel`, { method: 'POST' });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      const cancelled = (await response.json()) as BookingItem;
      setBookings((current) => current.map((item) => item.id === cancelled.id ? cancelled : item));
      setCancelMessage('Cancellation complete');
      setBookingToCancel(null);
    } catch (cancelRequestError) {
      setCancelError(cancelRequestError instanceof Error ? cancelRequestError.message : 'Unable to cancel booking');
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-300">Your plans</p><h1 className="mt-2 text-3xl font-black">My Bookings</h1><p className="mt-2 text-slate-400">Tickets for the moments you have coming up.</p></div>
        <Toast message={cancelError} variant="error" />
        <Toast message={cancelMessage} />
        {loading ? <Skeleton label="Loading bookings…" /> : error ? <div role="alert" className="rounded-2xl border border-rose-900 bg-rose-950/30 p-5"><p>{error}</p><button onClick={() => void loadBookings()} className="mt-4 min-h-11 rounded border border-slate-700 px-3 py-2">Retry</button></div> : bookings.length === 0 ? <EmptyState message="No bookings yet." hint="Your tickets will appear here after checkout." /> : <div className="grid gap-4 lg:grid-cols-2">{bookings.map((booking) => {
          const canCancel = booking.status === 'CONFIRMED' && new Date(booking.event.dateTime).getTime() > Date.now();
          return <article key={booking.id} className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-lg shadow-black/20">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-slate-700 p-5"><div><p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">StagePass ticket</p><h2 className="mt-2 text-xl font-bold">{booking.event.name}</h2></div><StatusBadge status={booking.status} /></div>
            <div className="grid gap-4 p-5 sm:grid-cols-2"><div><p className="text-xs uppercase tracking-wider text-slate-500">Venue</p><p className="mt-1 text-slate-100">{booking.event.venue}</p></div><div><p className="text-xs uppercase tracking-wider text-slate-500">Event date</p><p className="mt-1 text-slate-100">{new Date(booking.event.dateTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p></div><div><p className="text-xs uppercase tracking-wider text-slate-500">Tickets</p><p className="mt-1">{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</p></div><div><p className="text-xs uppercase tracking-wider text-slate-500">Booked on</p><p className="mt-1">{new Date(booking.bookedAt).toLocaleDateString()}</p></div></div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-slate-700 px-5 py-4"><span className="text-sm text-slate-400">Total paid</span><strong className="text-xl text-indigo-200">{inr(booking.totalPriceMinor)}</strong></div>
            {canCancel && <div className="px-5 pb-5"><button type="button" onClick={() => { setCancelError(''); setBookingToCancel(booking); }} className="min-h-11 rounded-xl border border-rose-900/80 px-4 py-2 text-sm text-rose-200 transition hover:bg-rose-950/50">Cancel Booking</button></div>}
          </article>;
        })}</div>}
      </section>
      {bookingToCancel && <Modal title="Cancel this booking?" onClose={() => { if (!cancelBusy) setBookingToCancel(null); }}><p className="text-slate-300">Cancel your tickets for <strong className="text-white">{bookingToCancel.event.name}</strong>? This will return the seats to the event.</p><div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" disabled={cancelBusy} onClick={() => setBookingToCancel(null)} className="min-h-11 rounded-xl border border-slate-700 px-4 py-2">Keep booking</button><button type="button" disabled={cancelBusy} onClick={() => void confirmCancellation()} className="min-h-11 rounded-xl bg-rose-600 px-4 py-2 font-semibold">Confirm cancellation</button></div></Modal>}
    </main>
  );
}
