export interface InputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: string;
  required?: boolean;
  compact?: boolean;
}

export function InputField({ label, value, onChange, type = 'text', min, required = false, compact = false }: InputFieldProps) {
  const inputClass = compact
    ? 'mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2'
    : 'mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2';

  return (
    <label className="block text-sm">
      {label}
      <input aria-label={label} type={type} min={min} required={required} value={value} onChange={(event) => onChange(event.target.value)} className={inputClass} />
    </label>
  );
}
