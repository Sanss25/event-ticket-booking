import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

const existingEvent = {
  id: 'event-1',
  eventCode: 'EXISTING-1',
  name: 'Existing Event',
  venue: 'Main Hall',
  category: 'concert',
  dateTime: '2031-08-20T19:30:00.000Z',
  ticketPriceMinor: 2500,
  seatsAvailable: 100,
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

function renderAdmin() {
  sessionStorage.setItem('stagepass_token', 'admin-token');
  sessionStorage.setItem('stagepass_user', JSON.stringify({ id: 'admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' }));
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/events?page=1&limit=')) {
      return Promise.resolve(jsonResponse({ items: [existingEvent], total: 1, page: 1, limit: 100, totalPages: 1 }));
    }
    return Promise.resolve(jsonResponse(existingEvent));
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<MemoryRouter initialEntries={['/admin']}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>);
  return fetchMock;
}

async function openCreateForm(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByText('Existing Event');
  await user.click(screen.getByRole('button', { name: /new event/i }));
}

async function fillEventFieldsExceptDate(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/event code/i), 'NEW-1');
  await user.type(screen.getByLabelText(/^name$/i), 'New Event');
  await user.type(screen.getByLabelText(/venue/i), 'Main Hall');
  await user.type(screen.getByLabelText(/ticket price/i), '25');
  await user.type(screen.getByLabelText(/available seats/i), '100');
}

function localDateTime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

describe('event form date and time', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults a new event to tomorrow at 18:00', async () => {
    const user = userEvent.setup();
    renderAdmin();
    await openCreateForm(user);

    const tomorrowAtSix = new Date();
    tomorrowAtSix.setDate(tomorrowAtSix.getDate() + 1);
    tomorrowAtSix.setHours(18, 0, 0, 0);
    expect(screen.getByLabelText(/date and time/i)).toHaveValue(localDateTime(tomorrowAtSix));
  });

  it('shows an inline validation message when the date and time are incomplete', async () => {
    const fetchMock = renderAdmin();
    const user = userEvent.setup();
    await openCreateForm(user);
    await fillEventFieldsExceptDate(user);
    await user.clear(screen.getByLabelText(/date and time/i));
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/date and time/i);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/events') && url !== undefined)).toBe(false);
  });

  it('shows an inline validation message when the date and time are in the past', async () => {
    const fetchMock = renderAdmin();
    const user = userEvent.setup();
    await openCreateForm(user);
    await fillEventFieldsExceptDate(user);
    const dateTimeField = screen.getByLabelText(/date and time/i);
    await user.clear(dateTimeField);
    await user.type(dateTimeField, '2020-01-01T18:00');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/future date and time/i);
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/events'))).toHaveLength(0));
  });
});
