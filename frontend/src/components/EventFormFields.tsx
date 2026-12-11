import type { EventForm } from '../types';
import { InputField } from './InputField';

export function EventFormFields({ value, onChange }: { value: EventForm; onChange: (next: EventForm) => void }) {
  const set = (key: keyof EventForm) => (fieldValue: string) => onChange({ ...value, [key]: fieldValue });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <InputField label="Event Code" value={value.eventCode} onChange={set('eventCode')} required />
      <InputField label="Name" value={value.name} onChange={set('name')} required />
      <InputField label="Venue" value={value.venue} onChange={set('venue')} required />
      <label className="block text-sm">Category<select aria-label="Event category" required value={value.category} onChange={(event) => set('category')(event.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2"><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label>
      <InputField label="Date and time" type="datetime-local" value={value.dateTime} onChange={set('dateTime')} required />
      <InputField label="Ticket price" type="number" min="0" value={value.ticketPrice} onChange={set('ticketPrice')} required />
      <InputField label="Available seats" type="number" min="0" value={value.seatsAvailable} onChange={set('seatsAvailable')} required />
    </div>
  );
}
