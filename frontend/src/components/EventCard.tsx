import type { EventForm, EventItem } from '../types';
import { EventFormFields } from './EventFormFields';
import { InputField } from './InputField';

export function EventCard({
  event, quantity, onQuantityChange, onBook, bookingBusy, isAdmin, seatsToAdd, onSeatsChange,
  onAddSeats, onEdit, onDelete, editing, eventForm, onEventFormChange, onSaveEvent, onCancelEdit,
}: {
  event: EventItem;
  quantity: string;
  onQuantityChange: (value: string) => void;
  onBook: () => void;
  bookingBusy: boolean;
  isAdmin: boolean;
  seatsToAdd: string;
  onSeatsChange: (value: string) => void;
  onAddSeats: () => void;
  onEdit: () => void;
  onDelete: () => void;
  editing: boolean;
  eventForm: EventForm;
  onEventFormChange: (form: EventForm) => void;
  onSaveEvent: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancelEdit: () => void;
}) {
  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-sm capitalize text-indigo-300">{event.category}</p>
      <h2 className="mt-2 text-xl font-semibold">{event.name}</h2>
      <p className="mt-2 text-slate-400">{event.venue}</p>
      <p className="mt-2">{new Date(event.dateTime).toLocaleString()}</p>
      <p className="mt-3 font-semibold">${(event.ticketPriceMinor / 100).toFixed(2)}</p>
      <p className="mt-1 text-sm">{event.seatsAvailable > 0 ? `${event.seatsAvailable} seats left` : 'Sold out'}</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:flex sm:items-end">
        <InputField label="Ticket quantity" type="number" min="1" value={quantity} onChange={onQuantityChange} />
        <button type="button" disabled={bookingBusy || event.seatsAvailable < 1} onClick={onBook} className="min-h-11 w-full rounded bg-indigo-500 px-3 py-2 disabled:opacity-50 sm:w-auto">Book Tickets</button>
      </div>
      {isAdmin && <div className="mt-4 space-y-3 border-t border-slate-700 pt-4">
        <div className="flex flex-wrap gap-2"><button type="button" aria-label={`Edit ${event.name}`} onClick={onEdit} className="min-h-11 rounded border border-slate-700 px-3 py-2">Edit</button><button type="button" aria-label={`Delete ${event.name}`} onClick={onDelete} className="min-h-11 rounded border border-rose-900 px-3 py-2">Delete</button></div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:items-end"><InputField label="Seats to add" type="number" min="1" value={seatsToAdd} onChange={onSeatsChange} /><button type="button" onClick={onAddSeats} className="min-h-11 w-full rounded border border-slate-700 px-3 py-2 sm:w-auto">Add Seats</button></div>
        {editing && <form onSubmit={onSaveEvent} className="space-y-3 rounded-lg border border-slate-700 p-3"><h3 className="font-semibold">Edit Event</h3><EventFormFields value={eventForm} onChange={onEventFormChange} /><div className="flex flex-wrap gap-2"><button className="min-h-11 rounded bg-indigo-500 px-4 py-2">Save Changes</button><button type="button" onClick={onCancelEdit} className="min-h-11 rounded border border-slate-700 px-4 py-2">Cancel</button></div></form>}
      </div>}
    </article>
  );
}
