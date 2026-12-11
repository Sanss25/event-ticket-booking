import { useState, type FormEvent } from 'react';
import type { EventForm } from '../types';
import { EventFormFields } from './EventFormFields';
import { Modal } from './Modal';

export function EventFormModal({
  title, submitLabel, value, error, onChange, onSubmit, onClose,
}: {
  title: string;
  submitLabel: string;
  value: EventForm;
  error: string;
  onChange: (next: EventForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const [dateError, setDateError] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dateTime = new Date(value.dateTime);
    if (!value.dateTime || Number.isNaN(dateTime.getTime())) {
      setDateError('Date and time are required.');
      return;
    }
    if (dateTime <= new Date()) {
      setDateError('Enter a future date and time.');
      return;
    }
    setDateError('');
    if (!event.currentTarget.checkValidity()) {
      event.currentTarget.reportValidity();
      return;
    }
    onSubmit(event);
  }

  return <Modal title={title} onClose={onClose}><form noValidate onSubmit={handleSubmit} className="space-y-4"><EventFormFields value={value} onChange={onChange} />{dateError && <p role="alert" className="text-rose-300">{dateError}</p>}{error && <p role="alert" className="text-rose-300">{error}</p>}<div className="flex flex-wrap gap-2"><button className="min-h-11 rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-4 py-2 font-semibold">{submitLabel}</button><button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-slate-700 px-4 py-2">Cancel</button></div></form></Modal>;
}
