import { InputField } from './InputField';
import { Modal } from './Modal';

export function AddSeatsModal({
  eventName, value, onChange, error, onSubmit, onClose,
}: {
  eventName: string;
  value: string;
  onChange: (value: string) => void;
  error: string;
  onSubmit: () => void;
  onClose: () => void;
}) {
  return <Modal title={`Add seats · ${eventName}`} onClose={onClose}><div className="space-y-4"><InputField label="Seats to add" type="number" min="1" value={value} onChange={onChange} required />{error && <p role="alert" className="text-rose-300">{error}</p>}<div className="flex gap-2"><button type="button" onClick={onSubmit} className="min-h-11 rounded-xl bg-indigo-500 px-4 py-2 font-semibold">Add Seats</button><button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-slate-700 px-4 py-2">Cancel</button></div></div></Modal>;
}
