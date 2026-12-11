import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

const sampleEvent = {
  id: 'evt-1',
  eventCode: 'JAZZ-2030',
  name: 'Summer Jazz Festival',
  venue: 'City Pavilion',
  category: 'concert',
  dateTime: '2030-08-15T19:00:00.000Z',
  ticketPriceMinor: 4999,
  seatsAvailable: 50,
};

const sampleBooking = {
  id: 'bkg-1',
  userId: 'user-1',
  eventId: sampleEvent.id,
  tickets: 2,
  totalPriceMinor: 9998,
  bookedAt: '2030-01-01T10:00:00.000Z',
  status: 'CONFIRMED',
  event: sampleEvent,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function seedUserSession() {
  sessionStorage.setItem('stagepass_token', 'booking-test-token');
  sessionStorage.setItem(
    'stagepass_user',
    JSON.stringify({ id: 'user-1', name: 'Casey User', email: 'casey@example.com', role: 'USER' }),
  );
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function eventsResponse(items = [sampleEvent]) {
  return jsonResponse({ items, total: items.length, page: 1, limit: 9, totalPages: items.length ? 1 : 0 });
}

function mockDashboardAndBooking(bookingResponse: Response) {
  const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
    const url = String(input);
    if (url.endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
    if (url.includes(`/events/${sampleEvent.id}/book`)) return Promise.resolve(bookingResponse);
    return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function mockBookingsPage(bookingsResponse: Response) {
  const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
    const url = String(input);
    if (url.endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
    if (url.endsWith('/bookings/me')) return Promise.resolve(bookingsResponse);
    return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('Bookings and booking history', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    seedUserSession();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('books the selected ticket quantity and shows the confirmed booking', async () => {
    const fetchMock = mockDashboardAndBooking(jsonResponse(sampleBooking, 201));
    const user = userEvent.setup();
    renderAt('/');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/events/evt-1/book'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer booking-test-token',
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({ tickets: 2 }),
        }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
  });

  it('shows an insufficient-seats booking error', async () => {
    mockDashboardAndBooking(jsonResponse({ error: 'Not enough seats available' }, 409));
    const user = userEvent.setup();
    renderAt('/');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough seats available/i);
  });

  it('shows the past-event booking error returned by the API', async () => {
    mockDashboardAndBooking(jsonResponse({ error: 'Past events cannot be booked' }, 409));
    const user = userEvent.setup();
    renderAt('/');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/past events cannot be booked/i);
  });

  it('shows loading feedback while booking history is fetched with authorization', async () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    renderAt('/bookings');

    expect(screen.getByText(/loading bookings/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/bookings/me'),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer booking-test-token' }) }),
    );
  });

  it('shows an empty state when the authenticated user has no bookings', async () => {
    mockBookingsPage(jsonResponse([]));
    renderAt('/bookings');

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it('renders booking history details returned by the API', async () => {
    mockBookingsPage(jsonResponse([sampleBooking]));
    renderAt('/bookings');

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText('₹99.98')).toBeInTheDocument();
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
  });

  it('shows a booking-history API error and retries the history request', async () => {
    let bookingRequestCount = 0;
    const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
      const url = String(input);
      if (url.endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
      if (url.endsWith('/bookings/me')) {
        bookingRequestCount += 1;
        return Promise.resolve(
          bookingRequestCount === 1
            ? jsonResponse({ error: 'Bookings unavailable' }, 500)
            : jsonResponse([sampleBooking]),
        );
      }
      return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/bookings');

    expect(await screen.findByRole('alert')).toHaveTextContent(/bookings unavailable/i);
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('cancels an owned confirmed booking and updates its status', async () => {
    const cancelledBooking = { ...sampleBooking, status: 'CANCELLED' };
    const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
      const url = String(input);
      if (url.endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
      if (url.endsWith('/bookings/me')) return Promise.resolve(jsonResponse([sampleBooking]));
      if (url.endsWith('/bookings/bkg-1/cancel')) return Promise.resolve(jsonResponse(cancelledBooking));
      return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/bookings');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(/cancel this booking/i);
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(await screen.findByText(/cancelled/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/bookings/bkg-1/cancel'),
      expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer booking-test-token' }) }),
    );
  });

  it('shows the server ownership error when cancellation is forbidden', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
      const url = String(input);
      if (url.endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
      if (url.endsWith('/bookings/me')) return Promise.resolve(jsonResponse([sampleBooking]));
      return Promise.resolve(jsonResponse({ error: 'You do not have permission to cancel this booking' }, 403));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/bookings');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not have permission/i);
  });

  it('does not offer cancellation for an event that has already started', async () => {
    const pastBooking = {
      ...sampleBooking,
      event: { ...sampleEvent, dateTime: '2020-01-01T10:00:00.000Z' },
    };
    mockBookingsPage(jsonResponse([pastBooking]));
    renderAt('/bookings');

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});
