import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { readApiError } from '../api';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { EmptyState } from '../components/EmptyState';
import { EventFormModal } from '../components/EventFormModal';
import { Navbar } from '../components/Navbar';
import { Skeleton } from '../components/Skeleton';
import { Toast } from '../components/Toast';
import { useAuthorizedRequest } from '../hooks/useAuthorizedRequest';
import type { EventForm, EventItem, EventsResponse } from '../types';
import { Modal } from '../components/Modal';
import { formatInr } from '../utils/formatCurrency';

const blankEventForm: EventForm = { eventCode: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: '' };

function newEventForm(): EventForm {
  const tomorrowAtSix = new Date();
  tomorrowAtSix.setDate(tomorrowAtSix.getDate() + 1);
  tomorrowAtSix.setHours(18, 0, 0, 0);
  const localDateTime = new Date(tomorrowAtSix.getTime() - tomorrowAtSix.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { ...blankEventForm, dateTime: localDateTime };
}

function formFromEvent(event: EventItem): EventForm {
  const date = new Date(event.dateTime);
  const localDateTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, dateTime: localDateTime, ticketPrice: String(event.ticketPriceMinor / 100), seatsAvailable: String(event.seatsAvailable) };
}

function toEventPayload(form: EventForm): Record<string, string | number> {
  return { eventCode: form.eventCode.trim(), name: form.name.trim(), venue: form.venue.trim(), category: form.category, dateTime: new Date(form.dateTime).toISOString(), ticketPriceMinor: Math.round(Number(form.ticketPrice) * 100), seatsAvailable: Number(form.seatsAvailable) };
}

const inr = formatInr;

export function AdminPage() {
  const request = useAuthorizedRequest();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [adminError, setAdminError] = useState('');
  const [message, setMessage] = useState('');
  const [eventForm, setEventForm] = useState<EventForm>(blankEventForm);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [eventForSeats, setEventForSeats] = useState<EventItem | null>(null);
  const [seats, setSeats] = useState('');
  const [seatError, setSeatError] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await request('/events?page=1&limit=100');
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      const result = (await response.json()) as EventsResponse;
      setEvents(result.items);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadEvents(); }, [loadEvents]);

  function openCreateForm() {
    setEditingEvent(null);
    setEventForm(newEventForm());
    setAdminError('');
    setEventFormOpen(true);
  }

  function openEditForm(event: EventItem) {
    setEditingEvent(event);
    setEventForm(formFromEvent(event));
    setAdminError('');
    setEventFormOpen(true);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminError('');
    setMessage('');
    const payload = toEventPayload(eventForm);
    let body: Record<string, string | number> = payload;
    if (editingEvent) {
      const original = toEventPayload(formFromEvent(editingEvent));
      body = Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== original[key]));
      if (!Object.keys(body).length) { setEventFormOpen(false); return; }
    }
    try {
      const response = await request(editingEvent ? `/events/${editingEvent.id}/` : '/events', { method: editingEvent ? 'PUT' : 'POST', body: JSON.stringify(body) });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      const updated = (await response.json()) as EventItem;
      setEvents((current) => editingEvent ? current.map((item) => item.id === updated.id ? updated : item) : [...current, updated]);
      setMessage(editingEvent ? 'Event updated' : 'Event created');
      setEventFormOpen(false);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Unable to save event');
    }
  }

  async function confirmDelete() {
    if (!eventToDelete) return;
    setAdminError('');
    try {
      const response = await request(`/events/${eventToDelete.id}`, { method: 'DELETE' });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      setEvents((current) => current.filter((event) => event.id !== eventToDelete.id));
      setEventToDelete(null);
      setMessage('Event deleted');
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Unable to delete event');
    }
  }

  async function addSeats() {
    if (!eventForSeats) return;
    const quantity = Number(seats);
    if (!Number.isInteger(quantity) || quantity < 1) {
      setSeatError('Enter a positive whole number of seats');
      return;
    }
    setSeatError('');
    setAdminError('');
    try {
      const response = await request(`/events/${eventForSeats.id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats: quantity }) });
      if (response.status === 401) return;
      if (!response.ok) throw new Error(await readApiError(response));
      const updated = (await response.json()) as EventItem;
      setEvents((current) => current.map((event) => event.id === updated.id ? updated : event));
      setMessage('Seats added');
      setEventForSeats(null);
      setSeats('');
    } catch (error) {
      setSeatError(error instanceof Error ? error.message : 'Unable to add seats');
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">Control room</p><h1 className="mt-2 text-3xl font-black">Event management</h1><p className="mt-2 text-slate-400">Keep listings, capacity, and event details up to date.</p></div><button type="button" onClick={openCreateForm} className="min-h-11 rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-5 py-3 font-semibold">New event</button></div>
        <Toast message={message} />
        <Toast message={eventFormOpen || eventToDelete ? '' : adminError} variant="error" />
        {loading ? <Skeleton label="Loading events…" /> : loadError ? <div role="alert" className="rounded-2xl border border-rose-900 bg-rose-950/30 p-5"><p>{loadError}</p><button onClick={() => void loadEvents()} className="mt-4 min-h-11 rounded border border-slate-700 px-3 py-2">Retry</button></div> : events.length === 0 ? <EmptyState message="No upcoming events found." hint="Create an event to add it to the schedule." /> : <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900"><table className="w-full min-w-[760px] border-collapse text-left"><thead className="bg-slate-800/70 text-xs uppercase tracking-wider text-slate-400"><tr><th className="p-4">Event</th><th className="p-4">Venue</th><th className="p-4">Date</th><th className="p-4">Price</th><th className="p-4">Seats left</th><th className="p-4">Actions</th></tr></thead><tbody className="divide-y divide-slate-800">{events.map((event) => <tr key={event.id} className="transition hover:bg-slate-800/40"><td className="p-4"><strong className="block text-white">{event.name}</strong><span className="text-xs capitalize text-indigo-300">{event.category}</span></td><td className="p-4 text-slate-300">{event.venue}</td><td className="p-4 text-sm text-slate-300">{new Date(event.dateTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td><td className="p-4 whitespace-nowrap text-indigo-200">{inr(event.ticketPriceMinor)}</td><td className="p-4 whitespace-nowrap">{event.seatsAvailable} seats left</td><td className="p-4"><div className="flex flex-wrap gap-2"><button type="button" aria-label={`Edit ${event.name}`} onClick={() => openEditForm(event)} className="min-h-10 rounded-lg border border-slate-700 px-3 py-2 text-sm">Edit</button><button type="button" aria-label={`Delete ${event.name}`} onClick={() => setEventToDelete(event)} className="min-h-10 rounded-lg border border-rose-900 px-3 py-2 text-sm text-rose-200">Delete</button><button type="button" aria-label={`Add seats for ${event.name}`} onClick={() => { setEventForSeats(event); setSeats(''); setSeatError(''); }} className="min-h-10 rounded-lg border border-indigo-800 px-3 py-2 text-sm text-indigo-200">Add seats</button></div></td></tr>)}</tbody></table></div>}
      </section>
      {eventFormOpen && <EventFormModal title={editingEvent ? 'Edit event' : 'Create an event'} submitLabel={editingEvent ? 'Save changes' : 'Save Event'} value={eventForm} error={adminError} onChange={setEventForm} onSubmit={saveEvent} onClose={() => setEventFormOpen(false)} />}
      {eventForSeats && <AddSeatsModal eventName={eventForSeats.name} value={seats} onChange={setSeats} error={seatError} onSubmit={() => void addSeats()} onClose={() => setEventForSeats(null)} />}
      {eventToDelete && <Modal title="Delete this event?" onClose={() => setEventToDelete(null)}><p className="text-slate-300">Delete <strong className="text-white">{eventToDelete.name}</strong>? This cannot be undone.</p>{adminError && <p role="alert" className="mt-3 text-rose-300">{adminError}</p>}<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setEventToDelete(null)} className="min-h-11 rounded-xl border border-slate-700 px-4 py-2">Keep event</button><button type="button" onClick={() => void confirmDelete()} className="min-h-11 rounded-xl bg-rose-600 px-4 py-2 font-semibold">Confirm delete</button></div></Modal>}
    </main>
  );
}
