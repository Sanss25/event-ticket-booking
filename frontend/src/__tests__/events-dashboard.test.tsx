import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

function seedAuthenticatedSession() {
  sessionStorage.setItem('stagepass_token', 'test-jwt-token');
  sessionStorage.setItem(
    'stagepass_user',
    JSON.stringify({
      id: 'u-1',
      name: 'Taylor Swift',
      email: 'taylor@example.com',
      role: 'USER',
    }),
  );
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'CON-2030-01',
    name: 'Neon Horizon Live',
    venue: 'Grand Arena',
    category: 'concert',
    dateTime: '2030-06-15T19:00:00.000Z',
    ticketPriceMinor: 4500,
    seatsAvailable: 120,
  },
  {
    id: 'evt-2',
    eventCode: 'THE-2030-02',
    name: 'Hamlet Modern',
    venue: 'Royal Theatre',
    category: 'theatre',
    dateTime: '2030-07-20T18:30:00.000Z',
    ticketPriceMinor: 3000,
    seatsAvailable: 0,
  },
];

describe('Upcoming Events Dashboard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    seedAuthenticatedSession();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows a loading state while fetching upcoming events and attaches Authorization header', async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderDashboard();

    expect(screen.getByText(/loading upcoming events/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events?page=1&limit=9'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-jwt-token',
        }),
      }),
    );

    resolveFetch(
      new Response(
        JSON.stringify({
          items: sampleEvents,
          total: 2,
          page: 1,
          limit: 9,
          totalPages: 1,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    expect(await screen.findByText('Neon Horizon Live')).toBeInTheDocument();
    expect(screen.getByText('Grand Arena')).toBeInTheDocument();
    expect(screen.getByText('₹45.00')).toBeInTheDocument();
    expect(screen.getByText(/120 seats left/i)).toBeInTheDocument();
    expect(screen.getByText('Hamlet Modern')).toBeInTheDocument();
    expect(screen.getByText(/sold out/i)).toBeInTheDocument();
  });

  it('renders an empty state when no upcoming events are returned', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ items: [], total: 0, page: 1, limit: 9, totalPages: 0 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    renderDashboard();

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
  });

  it('renders an error state and retries loading events on Retry click', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Database unavailable' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [sampleEvents[0]],
            total: 1,
            page: 1,
            limit: 9,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent(/database unavailable/i);
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('Neon Horizon Live')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('clears auth session and redirects to /login when events API returns 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Invalid or expired token' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    renderDashboard();

    await waitFor(() => {
      expect(sessionStorage.getItem('stagepass_token')).toBeNull();
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    });
  });

  it('searches events via /api/events/search with filters and resets back to upcoming events', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/events/search')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [sampleEvents[0]],
              total: 1,
              page: 1,
              limit: 9,
              totalPages: 1,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: sampleEvents,
            total: 2,
            page: 1,
            limit: 9,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();
    expect(await screen.findByText('Hamlet Modern')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Neon');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([u]) =>
        String(u).includes('/events/search'),
      );
      expect(searchCall).toBeDefined();
      const calledUrl = String(searchCall?.[0]);
      expect(calledUrl).toContain('name=Neon');
      expect(calledUrl).toContain('category=concert');
      expect(calledUrl).toContain('minPrice=2000');
    });

    expect(screen.getByText('Neon Horizon Live')).toBeInTheDocument();
    expect(screen.queryByText('Hamlet Modern')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset/i }));
    expect(await screen.findByText('Hamlet Modern')).toBeInTheDocument();
  });

  it('filters events by venue using the venue query parameter', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: sampleEvents,
            total: 2,
            page: 1,
            limit: 9,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();
    await screen.findByText('Hamlet Modern');
    await user.type(screen.getByLabelText(/venue/i), 'Grand Arena');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/events/search'));
      expect(searchCall).toBeDefined();
      expect(new URL(String(searchCall?.[0])).searchParams.get('venue')).toBe('Grand Arena');
    });
  });

  it('filters events by the dateFrom and dateTo query parameters', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: sampleEvents,
            total: 2,
            page: 1,
            limit: 9,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();
    await screen.findByText('Hamlet Modern');
    await user.type(screen.getByLabelText(/date from/i), '2030-06-01');
    await user.type(screen.getByLabelText(/date to/i), '2030-06-30');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/events/search'));
      expect(searchCall).toBeDefined();
      const params = new URL(String(searchCall?.[0])).searchParams;
      expect(params.get('dateFrom')).toBe('2030-06-01');
      expect(params.get('dateTo')).toBe('2030-06-30');
    });
  });

  it('filters events by maximum price in minor currency units', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: sampleEvents,
            total: 2,
            page: 1,
            limit: 9,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();
    await screen.findByText('Hamlet Modern');
    await user.type(screen.getByLabelText(/max price/i), '60');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    await waitFor(() => {
      const searchCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/events/search'));
      expect(searchCall).toBeDefined();
      expect(new URL(String(searchCall?.[0])).searchParams.get('maxPrice')).toBe('6000');
    });
  });

  it('preserves active search filters when retrying a failed filtered search', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: sampleEvents, total: 2, page: 1, limit: 9, totalPages: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Search temporarily unavailable' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [sampleEvents[0]], total: 1, page: 1, limit: 9, totalPages: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    renderDashboard();
    await screen.findByText('Hamlet Modern');

    await user.type(screen.getByLabelText(/event name/i), 'Neon');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.click(screen.getByRole('button', { name: /search events/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/search temporarily unavailable/i);
    await user.click(screen.getByRole('button', { name: /retry/i }));
    await screen.findByText('Neon Horizon Live');

    const searchCalls = fetchMock.mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.includes('/events/search'));
    expect(searchCalls).toHaveLength(2);

    const originalParams = new URL(searchCalls[0]).searchParams;
    const retryParams = new URL(searchCalls[1]).searchParams;
    expect(retryParams.get('name')).toBe(originalParams.get('name'));
    expect(retryParams.get('category')).toBe(originalParams.get('category'));
    expect(retryParams.get('minPrice')).toBe(originalParams.get('minPrice'));
    expect(retryParams.get('name')).toBe('Neon');
    expect(retryParams.get('category')).toBe('concert');
    expect(retryParams.get('minPrice')).toBe('2000');
  });

});
