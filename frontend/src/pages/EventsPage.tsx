import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { readApiError } from '../api';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { EventFormFields } from '../components/EventFormFields';
import { FilterBar, type EventFilters } from '../components/FilterBar';
import { Navbar } from '../components/Navbar';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { useAuthorizedRequest } from '../hooks/useAuthorizedRequest';
import { useAuth } from '../context/AuthContext';
import type { BookingItem, EventForm, EventItem, EventsResponse } from '../types';

const blankEventForm: EventForm = { eventCode: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: '' };
const blankFilters: EventFilters = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' };

async function readApiData<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(await readApiError(response));
  return (await response.json()) as T;
}

function asEventForm(event: EventItem): EventForm {
  const date = new Date(event.dateTime);
  const localDateTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, dateTime: localDateTime, ticketPrice: String(event.ticketPriceMinor / 100), seatsAvailable: String(event.seatsAvailable) };
}

function eventPayload(form: EventForm): Record<string, string | number> {
  return {
    eventCode: form.eventCode.trim(), name: form.name.trim(), venue: form.venue.trim(), category: form.category,
    dateTime: new Date(form.dateTime).toISOString(), ticketPriceMinor: Math.round(Number(form.ticketPrice) * 100), seatsAvailable: Number(form.seatsAvailable),
  };
}

export function EventsPage() {
  const { user } = useAuth();
  const request = useAuthorizedRequest();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<EventFilters>(blankFilters);
  const [searching, setSearching] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState<URLSearchParams | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingBusy, setBookingBusy] = useState<string | null>(null);
  const [adminMessage, setAdminMessage] = useState('');
  const [adminError, setAdminError] = useState('');
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventForm, setEventForm] = useState<EventForm>(blankEventForm);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [seatsToAdd, setSeatsToAdd] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async (search: boolean, query?: URLSearchParams) => {
    setLoading(true);
    setError('');
    try {
      const suffix = search ? `/events/search?${query?.toString() ?? ''}` : '/events?page=1&limit=9';
      const response = await request(suffix);
      if (response.status === 401) return;
      const result = await readApiData<EventsResponse>(response);
      setEvents(result.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadEvents(false); }, [loadEvents]);

  function searchEvents(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    setSearching(true);
    setActiveSearchQuery(query);
    void loadEvents(true, query);
  }

  function resetSearch() {
    setFilters(blankFilters);
    setSearching(false);
    setActiveSearchQuery(null);
    void loadEvents(false);
  }

  async function bookEvent(eventItem: EventItem) {
    const tickets = Number(quantities[eventItem.id] || 1);
    setBookingError('');
    setBookingMessage('');
    setBookingBusy(eventItem.id);
    try {
      const response = await request(`/events/${eventItem.id}/book`, { method: 'POST', body: JSON.stringify({ tickets }) });
      if (response.status === 401) return;
      const booking = await readApiData<BookingItem>(response);
      setBookingMessage(`Booking confirmed: ${booking.tickets} tickets for ${booking.event.name}`);
      setEvents((current) => current.map((item) => item.id === eventItem.id ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - booking.tickets) } : item));
    } catch (bookingRequestError) {
      setBookingError(bookingRequestError instanceof Error ? bookingRequestError.message : 'Unable to book tickets');
    } finally {
      setBookingBusy(null);
    }
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminError('');
    setAdminMessage('');
    const payload = eventPayload(eventForm);
    let body: Record<string, string | number> = payload;
    if (editingEvent) {
      const original = eventPayload(asEventForm(editingEvent));
      body = Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== original[key]));
      if (!Object.keys(body).length) { setEditingEvent(null); return; }
    }
    try {
      const response = await request(editingEvent ? `/events/${editingEvent.id}/` : '/events', { method: editingEvent ? 'PUT' : 'POST', body: JSON.stringify(body) });
      if (response.status === 401) return;
      const savedEvent = await readApiData<EventItem>(response);
      if (editingEvent) {
        setEvents((current) => current.map((item) => item.id === savedEvent.id ? savedEvent : item));
        setAdminMessage('Event updated');
        setEditingEvent(null);
      } else {
        setEvents((current) => [...current, savedEvent]);
        setAdminMessage('Event created');
        setShowCreateForm(false);
        setEventForm(blankEventForm);
      }
    } catch (saveError) {
      setAdminError(saveError instanceof Error ? saveError.message : 'Unable to save event');
    }
  }

  async function deleteEvent(eventItem: EventItem) {
    setAdminError('');
    setAdminMessage('');
    try {
      const response = await request(`/events/${eventItem.id}`, { method: 'DELETE' });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      setEvents((current) => current.filter((item) => item.id !== eventItem.id));
      setAdminMessage('Event deleted');
    } catch (deleteError) {
      setAdminError(deleteError instanceof Error ? deleteError.message : 'Unable to delete event');
    }
  }

  async function addEventSeats(eventItem: EventItem) {
    setAdminError('');
    setAdminMessage('');
    try {
      const response = await request(`/events/${eventItem.id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats: Number(seatsToAdd[eventItem.id]) }) });
      if (response.status === 401) return;
      const updated = await readApiData<EventItem>(response);
      setEvents((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSeatsToAdd((current) => ({ ...current, [eventItem.id]: '' }));
      setAdminMessage('Seats added');
    } catch (seatError) {
      setAdminError(seatError instanceof Error ? seatError.message : 'Unable to add seats');
    }
  }

  function changeFilter(field: keyof EventFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  const admin = user?.role === 'ADMIN';
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="mb-6 text-3xl font-bold">Upcoming Events</h1>
        {!showCreateForm && !editingEvent && <FilterBar filters={filters} onChange={changeFilter} onSearch={searchEvents} onReset={resetSearch} searching={searching} />}
        {admin && <div className="mb-6"><button type="button" onClick={() => { setShowCreateForm((visible) => !visible); setEditingEvent(null); setEventForm(blankEventForm); }} className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Create Event</button>{showCreateForm && <form onSubmit={saveEvent} className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="text-xl font-semibold">New Event</h2><EventFormFields value={eventForm} onChange={setEventForm} /><button className="rounded bg-indigo-500 px-4 py-2">Save Event</button><button type="button" onClick={() => setShowCreateForm(false)} className="ml-2 rounded border border-slate-700 px-4 py-2">Cancel</button></form>}</div>}
        <Toast message={bookingMessage} />
        <Toast message={bookingError} variant="error" />
        <Toast message={adminMessage} />
        <Toast message={adminError} variant="error" />
        {loading ? <Skeleton label="Loading upcoming events…" /> : error ? <div role="alert" className="rounded-lg border border-rose-900 p-4 text-rose-200"><p>{error}</p><button onClick={() => void loadEvents(searching, activeSearchQuery ?? undefined)} className="mt-3 rounded border border-rose-700 px-3 py-1">Retry</button></div> : events.length === 0 ? <EmptyState message="No upcoming events found." /> : <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{events.map((eventItem) => <EventCard key={eventItem.id} event={eventItem} quantity={quantities[eventItem.id] ?? '1'} onQuantityChange={(value) => setQuantities((current) => ({ ...current, [eventItem.id]: value }))} onBook={() => void bookEvent(eventItem)} bookingBusy={bookingBusy === eventItem.id} isAdmin={Boolean(admin)} seatsToAdd={seatsToAdd[eventItem.id] ?? ''} onSeatsChange={(value) => setSeatsToAdd((current) => ({ ...current, [eventItem.id]: value }))} onAddSeats={() => void addEventSeats(eventItem)} onEdit={() => { setEditingEvent(eventItem); setEventForm(asEventForm(eventItem)); setShowCreateForm(false); }} onDelete={() => void deleteEvent(eventItem)} editing={editingEvent?.id === eventItem.id} eventForm={eventForm} onEventFormChange={setEventForm} onSaveEvent={saveEvent} onCancelEdit={() => setEditingEvent(null)} />)}</div>}
      </section>
    </main>
  );
}
