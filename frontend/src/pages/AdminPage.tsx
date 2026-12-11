import { EventsPage } from './EventsPage';

// The current event-management panel is shared with the dashboard while its
// route remains available for the dedicated administration layout.
export function AdminPage() {
  return <EventsPage />;
}
