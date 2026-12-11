import { useCallback, useEffect, useState } from 'react';
import { readApiError } from '../api';
import { EmptyState } from '../components/EmptyState';
import { Navbar } from '../components/Navbar';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { Toast } from '../components/Toast';
import { useAuthorizedRequest } from '../hooks/useAuthorizedRequest';
import type { BookingItem } from '../types';

export function MyBookingsPage() {
  const request = useAuthorizedRequest();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);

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

  async function cancelBooking(booking: BookingItem) {
    setCancelError('');
    setCancelBusy(booking.id);
    try {
      const response = await request(`/bookings/${booking.id}/cancel`, { method: 'POST' });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      const cancelled = (await response.json()) as BookingItem;
      setBookings((current) => current.map((item) => item.id === cancelled.id ? cancelled : item));
    } catch (cancelRequestError) {
      setCancelError(cancelRequestError instanceof Error ? cancelRequestError.message : 'Unable to cancel booking');
    } finally {
      setCancelBusy(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="mb-6 text-3xl font-bold">My Bookings</h1>
        <Toast message={cancelError} variant="error" />
        {loading ? <Skeleton label="Loading bookings…" /> : error ? <div role="alert"><p>{error}</p><button onClick={() => void loadBookings()} className="min-h-11 rounded border border-slate-700 px-3 py-2">Retry</button></div> : bookings.length === 0 ? <EmptyState message="No bookings yet." /> : <div className="space-y-4">{bookings.map((booking) => {
          const canCancel = booking.status === 'CONFIRMED' && new Date(booking.event.dateTime).getTime() > Date.now();
          return <article key={booking.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="text-xl font-semibold">{booking.event.name}</h2>
            <p>{booking.event.venue}</p>
            <p>{new Date(booking.event.dateTime).toLocaleString()}</p>
            <p>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</p>
            <p>${(booking.totalPriceMinor / 100).toFixed(2)}</p>
            <StatusBadge status={booking.status} />
            {canCancel && <button type="button" disabled={cancelBusy === booking.id} onClick={() => void cancelBooking(booking)} className="mt-3 min-h-11 rounded border border-rose-800 px-3 py-2">Cancel Booking</button>}
          </article>;
        })}</div>}
      </section>
    </main>
  );
}
