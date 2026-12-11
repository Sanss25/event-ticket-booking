import type { FormEvent } from 'react';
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
  return <Modal title={title} onClose={onClose}><form onSubmit={onSubmit} className="space-y-4"><EventFormFields value={value} onChange={onChange} />{error && <p role="alert" className="text-rose-300">{error}</p>}<div className="flex flex-wrap gap-2"><button className="min-h-11 rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-4 py-2 font-semibold">{submitLabel}</button><button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-slate-700 px-4 py-2">Cancel</button></div></form></Modal>;
}
