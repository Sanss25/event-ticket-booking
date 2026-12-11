import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
const sampleEvent = {
  id: 'evt-ui-1',
  eventCode: 'UI-2030',
  name: 'Aurora Live',
  venue: 'Harbour Hall',
  category: 'concert',
  dateTime: futureDate,
  ticketPriceMinor: 1250,
  seatsAvailable: 3,
};
const sampleBooking = {
  id: 'booking-ui-1',
  userId: 'ui-user',
  eventId: sampleEvent.id,
  tickets: 1,
  totalPriceMinor: sampleEvent.ticketPriceMinor,
  bookedAt: new Date().toISOString(),
  status: 'CONFIRMED',
  event: sampleEvent,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function seedUser() {
  sessionStorage.setItem('stagepass_token', 'ui-test-token');
  sessionStorage.setItem('stagepass_user', JSON.stringify({ id: 'ui-user', name: 'Riya Demo', email: 'riya@example.com', role: 'USER' }));
}

function renderAt(path = '/') {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>);
}

function eventsResponse(events = [sampleEvent]) {
  return jsonResponse({ items: events, total: events.length, page: 1, limit: 9, totalPages: events.length ? 1 : 0 });
}

describe('event page booking and filter interactions', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    seedUser();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('opens a booking dialog with a bounded ticket stepper and live INR total', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input).endsWith('/events?page=1&limit=9')) return Promise.resolve(eventsResponse());
      return Promise.resolve(jsonResponse(sampleBooking, 201));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt();

    expect(await screen.findByText('Aurora Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('₹12.50');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/book'))).toBe(false);
    const decrement = screen.getByRole('button', { name: /decrease tickets/i });
    const increment = screen.getByRole('button', { name: /increase tickets/i });
    expect(decrement).toBeDisabled();
    await user.click(increment);
    expect(dialog).toHaveTextContent('₹25.00');
    await user.click(increment);
    expect(dialog).toHaveTextContent('₹37.50');
    expect(increment).toBeDisabled();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/book'))).toBe(false);
  });

  it('disables booking for sold-out and already-started events', async () => {
    const soldOutEvent = { ...sampleEvent, id: 'evt-sold', name: 'Sold Out Show', seatsAvailable: 0 };
    const pastEvent = { ...sampleEvent, id: 'evt-past', name: 'Yesterday’s Show', dateTime: new Date(Date.now() - 60_000).toISOString() };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(eventsResponse([soldOutEvent, pastEvent])));
    renderAt();

    expect(await screen.findByText('Sold Out Show')).toBeInTheDocument();
    const soldOutButton = screen.getByRole('button', { name: /book tickets for sold out show/i });
    const startedButton = screen.getByRole('button', { name: /book tickets for yesterday’s show/i });
    expect(soldOutButton).toBeDisabled();
    expect(soldOutButton).toHaveAttribute('title', 'This event is sold out');
    expect(startedButton).toBeDisabled();
    expect(startedButton).toHaveAttribute('title', 'This event has already started');
  });

  it('filters by clicking a category chip and shows a clear-filters control', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/events/search')) return Promise.resolve(eventsResponse());
      return Promise.resolve(eventsResponse());
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt();

    await screen.findByText('Aurora Live');
    await user.click(screen.getByRole('button', { name: /^concert$/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events/search?category=concert'),
      expect.anything(),
    ));
    expect(screen.getByRole('button', { name: /clear filters/i })).toBeInTheDocument();
  });
});

describe('booking cancellation confirmation', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    seedUser();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('asks for confirmation before sending a cancellation request', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input).endsWith('/bookings/me')) return Promise.resolve(jsonResponse([sampleBooking]));
      if (String(input).endsWith('/bookings/booking-ui-1/cancel')) return Promise.resolve(jsonResponse({ ...sampleBooking, status: 'CANCELLED' }));
      return Promise.resolve(eventsResponse());
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/bookings');

    expect(await screen.findByText('Aurora Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    expect(await screen.findByRole('dialog')).toHaveTextContent(/cancel this booking/i);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/bookings/booking-ui-1/cancel'))).toBe(false);
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/bookings/booking-ui-1/cancel'))).toBe(true));
  });
});
