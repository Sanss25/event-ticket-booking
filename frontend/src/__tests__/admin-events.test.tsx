import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

const sampleEvent = {
  id: 'evt-admin-1',
  eventCode: 'ROCK-2030',
  name: 'Midnight Rock Live',
  venue: 'Wembley Stadium',
  category: 'concert',
  dateTime: '2030-08-20T19:30:00.000Z',
  ticketPriceMinor: 7500,
  seatsAvailable: 500,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function seedSession(role: 'USER' | 'ADMIN') {
  sessionStorage.setItem('stagepass_token', 'admin-test-token');
  sessionStorage.setItem(
    'stagepass_user',
    JSON.stringify({
      id: 'admin-test-user',
      name: 'Morgan Admin',
      email: 'morgan@example.com',
      role,
    }),
  );
}

function renderDashboard(path = '/admin') {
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

function mockEventsAndMutation(mutationResponse: Response) {
  const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
    const url = String(input);
    if (url.includes('/events?page=1&limit=')) return Promise.resolve(eventsResponse());
    if (url.endsWith('/events')) return Promise.resolve(mutationResponse);
    if (url.includes('/events/evt-admin-1/')) return Promise.resolve(mutationResponse);
    return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('Admin event management', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    seedSession('ADMIN');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows event creation, editing, deletion, and seat controls to ADMIN users', async () => {
    mockEventsAndMutation(jsonResponse(sampleEvent));
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new event/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit midnight rock live/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete midnight rock live/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add seats for midnight rock live/i })).toBeInTheDocument();
  });

  it('creates an event with the backend event payload and reports success', async () => {
    const fetchMock = mockEventsAndMutation(jsonResponse({ ...sampleEvent, id: 'evt-created' }, 201));
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'NEW-2030');
    await user.type(screen.getByLabelText(/^name$/i), 'Summer Finale');
    await user.type(screen.getByLabelText(/venue/i), 'Central Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    const dateTimeField = screen.getByLabelText(/date and time/i);
    await user.clear(dateTimeField);
    await user.type(dateTimeField, '2030-08-20T19:30');
    await user.type(screen.getByLabelText(/ticket price/i), '75');
    await user.type(screen.getByLabelText(/available seats/i), '500');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/events$/),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ Authorization: 'Bearer admin-test-token' }),
          body: expect.any(String),
        }),
      );
      const request = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/events'));
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({
        eventCode: 'NEW-2030',
        name: 'Summer Finale',
        venue: 'Central Arena',
        category: 'concert',
        ticketPriceMinor: 7500,
        seatsAvailable: 500,
      });
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/event created/i);
  });

  it('shows an API validation error when event creation fails', async () => {
    mockEventsAndMutation(jsonResponse({ error: 'An event with eventCode already exists' }, 409));
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'ROCK-2030');
    await user.type(screen.getByLabelText(/^name$/i), 'Duplicate Event');
    await user.type(screen.getByLabelText(/venue/i), 'Central Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    const dateTimeField = screen.getByLabelText(/date and time/i);
    await user.clear(dateTimeField);
    await user.type(dateTimeField, '2030-08-20T19:30');
    await user.type(screen.getByLabelText(/ticket price/i), '20');
    await user.type(screen.getByLabelText(/available seats/i), '10');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/eventCode already exists/i);
  });

  it('edits an event using PUT with only changed event fields', async () => {
    const updatedEvent = { ...sampleEvent, name: 'Updated Midnight Rock' };
    const fetchMock = mockEventsAndMutation(jsonResponse(updatedEvent));
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit midnight rock live/i }));
    const nameField = screen.getByLabelText(/^name$/i);
    await user.clear(nameField);
    await user.type(nameField, 'Updated Midnight Rock');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events/evt-admin-1'),
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ name: 'Updated Midnight Rock' }) }),
    );
    expect(await screen.findByText('Updated Midnight Rock')).toBeInTheDocument();
  });

  it('deletes an event and removes it after the API confirms deletion', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL): Promise<Response> => {
      const url = String(input);
      if (url.includes('/events?page=1&limit=')) return Promise.resolve(eventsResponse());
      if (url.endsWith('/events/evt-admin-1')) return Promise.resolve(jsonResponse({ message: 'Event deleted' }));
      return Promise.resolve(jsonResponse({ error: 'Unexpected request' }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /delete midnight rock live/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events/evt-admin-1'),
      expect.objectContaining({ method: 'DELETE', headers: expect.objectContaining({ Authorization: 'Bearer admin-test-token' }) }),
    );
    expect(await screen.findByText(/event deleted/i)).toBeInTheDocument();
    expect(screen.queryByText('Midnight Rock Live')).not.toBeInTheDocument();
  });

  it('adds seats with a positive integer and updates the event availability', async () => {
    const updatedEvent = { ...sampleEvent, seatsAvailable: 515 };
    const fetchMock = mockEventsAndMutation(jsonResponse(updatedEvent));
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add seats for midnight rock live/i }));
    await user.type(screen.getByLabelText(/seats to add/i), '15');
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events/evt-admin-1/add-seats'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-test-token' }),
        body: JSON.stringify({ seats: 15 }),
      }),
    );
    expect(await screen.findByText(/515 seats left/i)).toBeInTheDocument();
  });

  it('does not show admin controls or issue mutations for a USER account', async () => {
    seedSession('USER');
    const fetchMock = mockEventsAndMutation(jsonResponse(sampleEvent));
    renderDashboard('/');

    expect(await screen.findByText('Midnight Rock Live')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new event/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit midnight rock live/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete midnight rock live/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add seats/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows event loading and empty states in the ADMIN dashboard', async () => {
    let resolveEvents!: (response: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { resolveEvents = resolve; }));
    vi.stubGlobal('fetch', fetchMock);
    renderDashboard();

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/events?page=1&limit=100'),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer admin-test-token' }) }),
    );
    resolveEvents(eventsResponse([]));
    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
  });
});
