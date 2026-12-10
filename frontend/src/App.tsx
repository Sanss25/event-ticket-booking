import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { apiFetch, readApiError } from './api';
import { AuthProvider, useAuth } from './context/AuthContext';

interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPriceMinor: number;
  seatsAvailable: number;
}

interface EventsResponse {
  items: EventItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED' | string;
  event: EventItem;
}

interface EventForm {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const blankEventForm: EventForm = {
  eventCode: '', name: '', venue: '', category: 'concert', dateTime: '', ticketPrice: '', seatsAvailable: '',
};

function InputField({
  label, value, onChange, type = 'text', min, compact = false,
}: {
  label: string; value: string; onChange: (value: string) => void; type?: string; min?: string; compact?: boolean;
}) {
  const inputClass = compact
    ? 'mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2'
    : 'mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2';
  return <label className="block text-sm">{label}<input aria-label={label} type={type} min={min} value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} /></label>;
}

function FormFeedback({ errors, serverError }: { errors: string[]; serverError: string }) {
  return <>{errors.map((error) => <p key={error} className="text-sm text-rose-300">{error}</p>)}{serverError && <p role="alert" className="text-sm text-rose-300">{serverError}</p>}</>;
}

function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100 sm:p-6"><section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl sm:p-8"><Link to="/" className="mb-6 block text-center text-3xl font-bold tracking-tight">StagePass</Link>{children}</section></main>;
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: string[] = [];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.push('Valid email is required');
    if (!password) nextErrors.push('Password is required');
    setErrors(nextErrors);
    setServerError('');
    if (nextErrors.length) return;
    setBusy(true);
    try { await login(email.trim(), password); navigate('/', { replace: true }); }
    catch (error) { setServerError(error instanceof Error ? error.message : 'Unable to sign in'); }
    finally { setBusy(false); }
  }

  return <AuthLayout><h1 className="mb-6 text-2xl font-semibold">Sign In</h1><form onSubmit={submit} noValidate className="space-y-4"><InputField label="Email" type="email" value={email} onChange={setEmail} /><InputField label="Password" type="password" value={password} onChange={setPassword} /><FormFeedback errors={errors} serverError={serverError} /><button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Sign In</button></form><p className="mt-5 text-sm text-slate-400">New here? <Link className="text-indigo-300" to="/register">Create an account</Link></p></AuthLayout>;
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: string[] = [];
    if (!name.trim()) nextErrors.push('Name is required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.push('Valid email is required');
    if (password.length < 6) nextErrors.push('Password must be at least 6 characters');
    setErrors(nextErrors);
    setServerError('');
    if (nextErrors.length) return;
    setBusy(true);
    try { await register(name.trim(), email.trim(), password); navigate('/', { replace: true }); }
    catch (error) { setServerError(error instanceof Error ? error.message : 'Unable to create account'); }
    finally { setBusy(false); }
  }

  return <AuthLayout><h1 className="mb-6 text-2xl font-semibold">Create Account</h1><form onSubmit={submit} noValidate className="space-y-4"><InputField label="Full Name" value={name} onChange={setName} /><InputField label="Email" type="email" value={email} onChange={setEmail} /><InputField label="Password" type="password" value={password} onChange={setPassword} /><FormFeedback errors={errors} serverError={serverError} /><button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Create Account</button></form><p className="mt-5 text-sm text-slate-400">Already registered? <Link className="text-indigo-300" to="/login">Sign in</Link></p></AuthLayout>;
}

function useAuthorizedRequest() {
  const { token, logout } = useAuth();
  return useCallback(async (path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (init.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    const response = await apiFetch(path, { ...init, headers });
    if (response.status === 401) logout();
    return response;
  }, [logout, token]);
}

async function ensureApiSuccess(response: Response): Promise<void> {
  if (!response.ok) throw new Error(await readApiError(response));
}

async function readApiData<T>(response: Response): Promise<T> {
  await ensureApiSuccess(response);
  return (await response.json()) as T;
}

function Header() {
  const { user, logout } = useAuth();
  return <header className="border-b border-slate-800 px-4 py-4 sm:px-6"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><Link to="/" className="text-2xl font-bold">StagePass</Link><nav className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4"><Link to="/bookings" className="text-indigo-200">My Bookings</Link><span className="max-w-full break-words">{user?.name}</span><button onClick={logout} className="min-h-11 rounded-lg border border-slate-700 px-3 py-2">Log Out</button></nav></div></header>;
}

function EventFormFields({ value, onChange }: { value: EventForm; onChange: (next: EventForm) => void }) {
  const set = (key: keyof EventForm) => (fieldValue: string) => onChange({ ...value, [key]: fieldValue });
  return <div className="grid gap-3 sm:grid-cols-2"><InputField label="Event Code" value={value.eventCode} onChange={set('eventCode')} /><InputField label="Name" value={value.name} onChange={set('name')} /><InputField label="Venue" value={value.venue} onChange={set('venue')} /><label className="block text-sm">Category<select aria-label="Event category" value={value.category} onChange={(event) => set('category')(event.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2"><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label><InputField label="Date and time" type="datetime-local" value={value.dateTime} onChange={set('dateTime')} /><InputField label="Ticket price" type="number" min="0" value={value.ticketPrice} onChange={set('ticketPrice')} /><InputField label="Available seats" type="number" min="0" value={value.seatsAvailable} onChange={set('seatsAvailable')} /></div>;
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

function EventsDashboard() {
  const { user } = useAuth();
  const request = useAuthorizedRequest();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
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
    setLoading(true); setError('');
    try {
      const suffix = search ? `/events/search?${query?.toString() ?? ''}` : '/events?page=1&limit=9';
      const response = await request(suffix);
      if (response.status === 401) return;
      const result = await readApiData<EventsResponse>(response);
      setEvents(result.items);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'Unable to load events'); }
    finally { setLoading(false); }
  }, [request]);

  useEffect(() => { void loadEvents(false); }, [loadEvents]);

  function searchEvents(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (name.trim()) query.set('name', name.trim());
    if (venue.trim()) query.set('venue', venue.trim());
    if (category) query.set('category', category);
    if (dateFrom) query.set('dateFrom', dateFrom);
    if (dateTo) query.set('dateTo', dateTo);
    if (minPrice !== '') query.set('minPrice', String(Math.round(Number(minPrice) * 100)));
    if (maxPrice !== '') query.set('maxPrice', String(Math.round(Number(maxPrice) * 100)));
    query.set('page', '1'); query.set('limit', '9');
    setSearching(true); setActiveSearchQuery(query); void loadEvents(true, query);
  }

  function resetSearch() {
    setName(''); setVenue(''); setCategory(''); setMinPrice(''); setMaxPrice(''); setDateFrom(''); setDateTo('');
    setSearching(false); setActiveSearchQuery(null); void loadEvents(false);
  }

  async function bookEvent(eventItem: EventItem) {
    const tickets = Number(quantities[eventItem.id] || 1);
    setBookingError(''); setBookingMessage(''); setBookingBusy(eventItem.id);
    try {
      const response = await request(`/events/${eventItem.id}/book`, { method: 'POST', body: JSON.stringify({ tickets }) });
      if (response.status === 401) return;
      const booking = await readApiData<BookingItem>(response);
      setBookingMessage(`Booking confirmed: ${booking.tickets} tickets for ${booking.event.name}`);
      setEvents((current) => current.map((item) => item.id === eventItem.id ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - booking.tickets) } : item));
    } catch (bookingRequestError) { setBookingError(bookingRequestError instanceof Error ? bookingRequestError.message : 'Unable to book tickets'); }
    finally { setBookingBusy(null); }
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAdminError(''); setAdminMessage('');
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
        setAdminMessage('Event updated'); setEditingEvent(null);
      } else {
        setEvents((current) => [...current, savedEvent]); setAdminMessage('Event created'); setShowCreateForm(false); setEventForm(blankEventForm);
      }
    } catch (saveError) { setAdminError(saveError instanceof Error ? saveError.message : 'Unable to save event'); }
  }

  async function deleteEvent(eventItem: EventItem) {
    setAdminError(''); setAdminMessage('');
    try {
      const response = await request(`/events/${eventItem.id}`, { method: 'DELETE' });
      if (response.status === 401) return;
      await ensureApiSuccess(response);
      setEvents((current) => current.filter((item) => item.id !== eventItem.id)); setAdminMessage('Event deleted');
    } catch (deleteError) { setAdminError(deleteError instanceof Error ? deleteError.message : 'Unable to delete event'); }
  }

  async function addEventSeats(eventItem: EventItem) {
    setAdminError(''); setAdminMessage('');
    try {
      const response = await request(`/events/${eventItem.id}/add-seats`, { method: 'POST', body: JSON.stringify({ seats: Number(seatsToAdd[eventItem.id]) }) });
      if (response.status === 401) return;
      const updated = await readApiData<EventItem>(response);
      setEvents((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSeatsToAdd((current) => ({ ...current, [eventItem.id]: '' })); setAdminMessage('Seats added');
    } catch (seatError) { setAdminError(seatError instanceof Error ? seatError.message : 'Unable to add seats'); }
  }

  return <main className="min-h-screen bg-slate-950 text-slate-100"><Header /><section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
    <h1 className="mb-6 text-3xl font-bold">Upcoming Events</h1>
    {!showCreateForm && !editingEvent && <form onSubmit={searchEvents} className="mb-8 grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 lg:grid-cols-4">
      <InputField compact label="Event Name" value={name} onChange={setName} /><InputField compact label="Venue" value={venue} onChange={setVenue} />
      <label className="text-sm">Category<select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2"><option value="">All categories</option><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label>
      <InputField compact label="Date From" type="date" value={dateFrom} onChange={setDateFrom} /><InputField compact label="Date To" type="date" value={dateTo} onChange={setDateTo} /><InputField compact label="Min Price" type="number" min="0" value={minPrice} onChange={setMinPrice} /><InputField compact label="Max Price" type="number" min="0" value={maxPrice} onChange={setMaxPrice} />
      <div className="flex items-end gap-2"><button type="submit" className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Search Events</button>{searching && <button type="button" onClick={resetSearch} className="rounded-lg border border-slate-700 px-4 py-2">Reset</button>}</div>
    </form>}
    {user?.role === 'ADMIN' && <div className="mb-6"><button type="button" onClick={() => { setShowCreateForm((visible) => !visible); setEditingEvent(null); setEventForm(blankEventForm); }} className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Create Event</button>{showCreateForm && <form onSubmit={saveEvent} className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 className="text-xl font-semibold">New Event</h2><EventFormFields value={eventForm} onChange={setEventForm} /><button className="rounded bg-indigo-500 px-4 py-2">Save Event</button><button type="button" onClick={() => setShowCreateForm(false)} className="ml-2 rounded border border-slate-700 px-4 py-2">Cancel</button></form>}</div>}
    {bookingMessage && <p role="status" className="mb-4 text-emerald-300">{bookingMessage}</p>}{bookingError && <p role="alert" className="mb-4 text-rose-300">{bookingError}</p>}{adminMessage && <p role="status" className="mb-4 text-emerald-300">{adminMessage}</p>}{adminError && <p role="alert" className="mb-4 text-rose-300">{adminError}</p>}
    {loading ? <p>Loading upcoming events…</p> : error ? <div role="alert" className="rounded-lg border border-rose-900 p-4 text-rose-200"><p>{error}</p><button onClick={() => void loadEvents(searching, activeSearchQuery ?? undefined)} className="mt-3 rounded border border-rose-700 px-3 py-1">Retry</button></div> : events.length === 0 ? <p>No upcoming events found.</p> : <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{events.map((eventItem) => <article key={eventItem.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><p className="text-sm capitalize text-indigo-300">{eventItem.category}</p><h2 className="mt-2 text-xl font-semibold">{eventItem.name}</h2><p className="mt-2 text-slate-400">{eventItem.venue}</p><p className="mt-2">{new Date(eventItem.dateTime).toLocaleString()}</p><p className="mt-3 font-semibold">${(eventItem.ticketPriceMinor / 100).toFixed(2)}</p><p className="mt-1 text-sm">{eventItem.seatsAvailable > 0 ? `${eventItem.seatsAvailable} seats left` : 'Sold out'}</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:flex sm:items-end"><InputField label="Ticket quantity" type="number" min="1" value={quantities[eventItem.id] ?? '1'} onChange={(value) => setQuantities((current) => ({ ...current, [eventItem.id]: value }))} /><button type="button" disabled={bookingBusy === eventItem.id || eventItem.seatsAvailable < 1} onClick={() => void bookEvent(eventItem)} className="min-h-11 w-full rounded bg-indigo-500 px-3 py-2 disabled:opacity-50 sm:w-auto">Book Tickets</button></div>
      {user?.role === 'ADMIN' && <div className="mt-4 space-y-3 border-t border-slate-700 pt-4"><div className="flex flex-wrap gap-2"><button type="button" aria-label={`Edit ${eventItem.name}`} onClick={() => { setEditingEvent(eventItem); setEventForm(asEventForm(eventItem)); setShowCreateForm(false); }} className="min-h-11 rounded border border-slate-700 px-3 py-2">Edit</button><button type="button" aria-label={`Delete ${eventItem.name}`} onClick={() => void deleteEvent(eventItem)} className="min-h-11 rounded border border-rose-900 px-3 py-2">Delete</button></div><div className="grid grid-cols-1 gap-2 sm:flex sm:items-end"><InputField label="Seats to add" type="number" min="1" value={seatsToAdd[eventItem.id] ?? ''} onChange={(value) => setSeatsToAdd((current) => ({ ...current, [eventItem.id]: value }))} /><button type="button" onClick={() => void addEventSeats(eventItem)} className="min-h-11 w-full rounded border border-slate-700 px-3 py-2 sm:w-auto">Add Seats</button></div>{editingEvent?.id === eventItem.id && <form onSubmit={saveEvent} className="space-y-3 rounded-lg border border-slate-700 p-3"><h3 className="font-semibold">Edit Event</h3><EventFormFields value={eventForm} onChange={setEventForm} /><div className="flex flex-wrap gap-2"><button className="min-h-11 rounded bg-indigo-500 px-4 py-2">Save Changes</button><button type="button" onClick={() => setEditingEvent(null)} className="min-h-11 rounded border border-slate-700 px-4 py-2">Cancel</button></div></form>}</div>}</article>)}</div>}
  </section></main>;
}

function MyBookingsPage() {
  const request = useAuthorizedRequest();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await request('/bookings/me');
      if (response.status === 401) return;
      setBookings(await readApiData<BookingItem[]>(response));
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'Unable to load bookings'); }
    finally { setLoading(false); }
  }, [request]);

  useEffect(() => { void loadBookings(); }, [loadBookings]);

  async function cancelBooking(booking: BookingItem) {
    setCancelError(''); setCancelBusy(booking.id);
    try {
      const response = await request(`/bookings/${booking.id}/cancel`, { method: 'POST' });
      if (response.status === 401) return;
      const cancelled = await readApiData<BookingItem>(response);
      setBookings((current) => current.map((item) => item.id === cancelled.id ? cancelled : item));
    } catch (cancelRequestError) { setCancelError(cancelRequestError instanceof Error ? cancelRequestError.message : 'Unable to cancel booking'); }
    finally { setCancelBusy(null); }
  }

  return <main className="min-h-screen bg-slate-950 text-slate-100"><Header /><section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"><h1 className="mb-6 text-3xl font-bold">My Bookings</h1>{cancelError && <p role="alert" className="mb-4 text-rose-300">{cancelError}</p>}{loading ? <p>Loading bookings…</p> : error ? <div role="alert"><p>{error}</p><button onClick={() => void loadBookings()} className="min-h-11 rounded border border-slate-700 px-3 py-2">Retry</button></div> : bookings.length === 0 ? <p>No bookings yet.</p> : <div className="space-y-4">{bookings.map((booking) => {
    const canCancel = booking.status === 'CONFIRMED' && new Date(booking.event.dateTime).getTime() > Date.now();
    return <article key={booking.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="text-xl font-semibold">{booking.event.name}</h2><p>{booking.event.venue}</p><p>{new Date(booking.event.dateTime).toLocaleString()}</p><p>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</p><p>${(booking.totalPriceMinor / 100).toFixed(2)}</p><p className="capitalize">{booking.status.toLowerCase()}</p>{canCancel && <button type="button" disabled={cancelBusy === booking.id} onClick={() => void cancelBooking(booking)} className="mt-3 rounded border border-rose-800 px-3 py-2">Cancel Booking</button>}</article>;
  })}</div>}</section></main>;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <>{children}</> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export function AppRoutes() {
  return <Routes><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /><Route path="/" element={<RequireAuth><EventsDashboard /></RequireAuth>} /><Route path="/bookings" element={<RequireAuth><MyBookingsPage /></RequireAuth>} /><Route path="*" element={<Navigate to="/" replace />} /></Routes>;
}

export function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>;
}

export default App;
