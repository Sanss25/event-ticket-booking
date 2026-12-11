import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { readApiError } from '../api';
import { BookModal } from '../components/BookModal';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { FilterBar, type EventFilters } from '../components/FilterBar';
import { Navbar } from '../components/Navbar';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { useAuthorizedRequest } from '../hooks/useAuthorizedRequest';
import type { BookingItem, EventItem, EventsResponse } from '../types';

const blankFilters: EventFilters = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' };

async function readApiData<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(await readApiError(response));
  return (await response.json()) as T;
}

function createSearchQuery(filters: EventFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (filters.name.trim()) query.set('name', filters.name.trim());
  if (filters.venue.trim()) query.set('venue', filters.venue.trim());
  if (filters.category) query.set('category', filters.category);
  if (filters.dateFrom) query.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) query.set('dateTo', filters.dateTo);
  if (filters.minPrice !== '') query.set('minPrice', String(Math.round(Number(filters.minPrice) * 100)));
  if (filters.maxPrice !== '') query.set('maxPrice', String(Math.round(Number(filters.maxPrice) * 100)));
  query.set('page', '1');
  query.set('limit', '9');
  return query;
}

export function EventsPage() {
  const request = useAuthorizedRequest();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<EventFilters>(blankFilters);
  const [searching, setSearching] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState<URLSearchParams | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [bookingQuantity, setBookingQuantity] = useState(1);
  const [bookingError, setBookingError] = useState('');
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  const loadEvents = useCallback(async (search: boolean, query?: URLSearchParams) => {
    setLoading(true);
    setError('');
    try {
      const suffix = search ? `/events/search?${query?.toString() ?? ''}` : '/events?page=1&limit=9';
      const response = await request(suffix);
      if (response.status === 401) return;
      const result = await readApiData<EventsResponse>(response);
      setEvents(result.items);
      setTotal(result.total);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadEvents(false); }, [loadEvents]);

  function searchWith(nextFilters: EventFilters) {
    const query = createSearchQuery(nextFilters);
    setSearching(true);
    setActiveSearchQuery(query);
    void loadEvents(true, query);
  }

  function searchEvents(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    searchWith(filters);
  }

  function changeFilter(field: keyof EventFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function selectCategory(category: string) {
    const nextFilters = { ...filters, category };
    setFilters(nextFilters);
    searchWith(nextFilters);
  }

  function resetSearch() {
    setFilters(blankFilters);
    setSearching(false);
    setActiveSearchQuery(null);
    void loadEvents(false);
  }

  async function confirmBooking() {
    if (!selectedEvent) return;
    setBookingError('');
    setBookingMessage('');
    setBookingBusy(true);
    try {
      const response = await request(`/events/${selectedEvent.id}/book`, { method: 'POST', body: JSON.stringify({ tickets: bookingQuantity }) });
      if (response.status === 401) return;
      const booking = await readApiData<BookingItem>(response);
      setBookingMessage(`Booking confirmed: ${booking.tickets} tickets for ${booking.event.name}`);
      setEvents((current) => current.map((item) => item.id === selectedEvent.id ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - booking.tickets) } : item));
      setTotal((count) => Math.max(0, count));
      setSelectedEvent(null);
    } catch (bookingRequestError) {
      setBookingError(bookingRequestError instanceof Error ? bookingRequestError.message : 'Unable to book tickets');
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-5 sm:px-6 sm:pt-9">
        <div className="relative mb-8 overflow-hidden rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-950 via-slate-900 to-fuchsia-950/70 px-5 py-8 shadow-2xl shadow-indigo-950/30 sm:px-9 sm:py-12">
          <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="relative max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.24em] text-fuchsia-200">Live a little louder</p><h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-5xl">Find your next great night out.</h1><p className="mt-3 max-w-2xl text-base text-slate-300 sm:text-lg">Concerts, big ideas, match days, and stories worth sharing. Your next favourite moment starts here.</p></div>
        </div>
        <h2 className="mb-4 text-2xl font-bold">Upcoming Events</h2>
        <FilterBar filters={filters} onChange={changeFilter} onCategorySelect={selectCategory} onSearch={searchEvents} onReset={resetSearch} searching={searching} resultCount={total} />
        <Toast message={bookingMessage} />
        {loading ? <Skeleton label="Loading upcoming events…" /> : error ? <div role="alert" className="rounded-2xl border border-rose-900/80 bg-rose-950/30 p-5 text-rose-100"><p>{error}</p><button onClick={() => void loadEvents(searching, activeSearchQuery ?? undefined)} className="mt-4 min-h-11 rounded-xl border border-rose-700 px-4 py-2">Retry</button></div> : events.length === 0 ? <EmptyState message={searching ? 'No events match those filters.' : 'No upcoming events found.'} /> : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{events.map((eventItem) => <EventCard key={eventItem.id} event={eventItem} onBook={() => { setBookingError(''); setBookingQuantity(1); setSelectedEvent(eventItem); }} bookingBusy={bookingBusy} />)}</div>}
      </section>
      {selectedEvent && <BookModal event={selectedEvent} quantity={bookingQuantity} onQuantityChange={(next) => setBookingQuantity(Math.max(1, Math.min(selectedEvent.seatsAvailable, next)))} busy={bookingBusy} error={bookingError} onClose={() => { if (!bookingBusy) setSelectedEvent(null); }} onConfirm={() => void confirmBooking()} />}
    </main>
  );
}
