import type { FormEvent } from 'react';
import { InputField } from './InputField';

export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
}

export function FilterBar({
  filters, onChange, onSearch, onReset, searching,
}: {
  filters: EventFilters;
  onChange: (field: keyof EventFilters, value: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
  searching: boolean;
}) {
  return (
    <form onSubmit={onSearch} className="mb-8 grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 lg:grid-cols-4">
      <InputField compact label="Event Name" value={filters.name} onChange={(value) => onChange('name', value)} />
      <InputField compact label="Venue" value={filters.venue} onChange={(value) => onChange('venue', value)} />
      <label className="text-sm">Category<select aria-label="Category" value={filters.category} onChange={(event) => onChange('category', event.target.value)} className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2"><option value="">All categories</option><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select></label>
      <InputField compact label="Date From" type="date" value={filters.dateFrom} onChange={(value) => onChange('dateFrom', value)} />
      <InputField compact label="Date To" type="date" value={filters.dateTo} onChange={(value) => onChange('dateTo', value)} />
      <InputField compact label="Min Price" type="number" min="0" value={filters.minPrice} onChange={(value) => onChange('minPrice', value)} />
      <InputField compact label="Max Price" type="number" min="0" value={filters.maxPrice} onChange={(value) => onChange('maxPrice', value)} />
      <div className="flex items-end gap-2"><button type="submit" className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold">Search Events</button>{searching && <button type="button" onClick={onReset} className="rounded-lg border border-slate-700 px-4 py-2">Reset</button>}</div>
    </form>
  );
}
