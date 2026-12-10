import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { apiFetch, readApiError } from './api';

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

type InputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: string;
  compact?: boolean;
};

function InputField({ label, value, onChange, type = 'text', min, compact = false }: InputFieldProps) {
  const inputClass = compact
    ? 'mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2'
    : 'mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2';

  return (
    <label className="block text-sm">
      {label}
      <input
        aria-label={label}
        type={type}
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </label>
  );
}

function FormFeedback({ errors, serverError }: { errors: string[]; serverError: string }) {
  return (
    <>
      {errors.map((error) => <p key={error} className="text-sm text-rose-300">{error}</p>)}
      {serverError && <p role="alert" className="text-sm text-rose-300">{serverError}</p>}
    </>
  );
}

function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <Link to="/" className="mb-6 block text-center text-3xl font-bold tracking-tight">StagePass</Link>
        {children}
      </section>
    </main>
  );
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
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="mb-6 text-2xl font-semibold">Sign In</h1>
      <form onSubmit={submit} noValidate className="space-y-4">
        <InputField label="Email" type="email" value={email} onChange={setEmail} />
        <InputField label="Password" type="password" value={password} onChange={setPassword} />
        <FormFeedback errors={errors} serverError={serverError} />
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Sign In</button>
      </form>
      <p className="mt-5 text-sm text-slate-400">New here? <Link className="text-indigo-300" to="/register">Create an account</Link></p>
    </AuthLayout>
  );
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
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to create account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="mb-6 text-2xl font-semibold">Create Account</h1>
      <form onSubmit={submit} noValidate className="space-y-4">
        <InputField label="Full Name" value={name} onChange={setName} />
        <InputField label="Email" type="email" value={email} onChange={setEmail} />
        <InputField label="Password" type="password" value={password} onChange={setPassword} />
        <FormFeedback errors={errors} serverError={serverError} />
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Create Account</button>
      </form>
      <p className="mt-5 text-sm text-slate-400">Already registered? <Link className="text-indigo-300" to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}

function EventsDashboard() {
  const { user, token, logout } = useAuth();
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

  const loadEvents = useCallback(async (search: boolean, query?: URLSearchParams) => {
    setLoading(true);
    setError('');
    try {
      const suffix = search ? `/events/search?${query?.toString() ?? ''}` : '/events?page=1&limit=9';
      const response = await apiFetch(suffix, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        logout();
        return;
      }
      if (!response.ok) throw new Error(await readApiError(response));
      const result = (await response.json()) as EventsResponse;
      setEvents(result.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, [logout, token]);

  useEffect(() => {
    void loadEvents(false);
  }, [loadEvents]);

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
    query.set('page', '1');
    query.set('limit', '9');
    setSearching(true);
    setActiveSearchQuery(query);
    void loadEvents(true, query);
  }

  function resetSearch() {
    setName(''); setVenue(''); setCategory(''); setMinPrice(''); setMaxPrice(''); setDateFrom(''); setDateTo('');
    setSearching(false);
    setActiveSearchQuery(null);
    void loadEvents(false);
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link to="/" className="text-2xl font-bold">StagePass</Link>
          <div className="flex items-center gap-4"><span>{user?.name}</span><button onClick={logout} className="rounded-lg border border-slate-700 px-3 py-2">Log Out</button></div>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 text-3xl font-bold">Upcoming Events</h1>
        <form onSubmit={searchEvents} className="mb-8 grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <InputField compact label="Event Name" value={name} onChange={setName} />
          <InputField compact label="Venue" value={venue} onChange={setVenue} />
          <label className="text-sm">Category<select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2"><option value="">All categories</option><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label>
          <InputField compact label="Date From" type="date" value={dateFrom} onChange={setDateFrom} />
          <InputField compact label="Date To" type="date" value={dateTo} onChange={setDateTo} />
          <InputField compact label="Min Price" type="number" min="0" value={minPrice} onChange={setMinPrice} />
          <InputField compact label="Max Price" type="number" min="0" value={maxPrice} onChange={setMaxPrice} />
          <div className="flex items-end gap-2"><button type="submit" className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Search Events</button>{searching && <button type="button" onClick={resetSearch} className="rounded-lg border border-slate-700 px-4 py-2">Reset</button>}</div>
        </form>
        {loading ? <p>Loading upcoming events…</p> : error ? <div role="alert" className="rounded-lg border border-rose-900 p-4 text-rose-200"><p>{error}</p><button onClick={() => void loadEvents(searching, activeSearchQuery ?? undefined)} className="mt-3 rounded border border-rose-700 px-3 py-1">Retry</button></div> : events.length === 0 ? <p>No upcoming events found.</p> : <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{events.map((event) => <article key={event.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><p className="text-sm capitalize text-indigo-300">{event.category}</p><h2 className="mt-2 text-xl font-semibold">{event.name}</h2><p className="mt-2 text-slate-400">{event.venue}</p><p className="mt-2">{new Date(event.dateTime).toLocaleString()}</p><p className="mt-3 font-semibold">${(event.ticketPriceMinor / 100).toFixed(2)}</p><p className="mt-1 text-sm">{event.seatsAvailable > 0 ? `${event.seatsAvailable} seats left` : 'Sold out'}</p></article>)}</div>}
      </section>
    </main>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <>{children}</> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<RequireAuth><EventsDashboard /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>;
}

export default App;
