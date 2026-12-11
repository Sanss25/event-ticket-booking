import { useState, type FormEvent } from 'react';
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
  filters, onChange, onCategorySelect, onSearch, onReset, searching, resultCount,
}: {
  filters: EventFilters;
  onChange: (field: keyof EventFilters, value: string) => void;
  onCategorySelect: (category: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
  searching: boolean;
  resultCount: number;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const categories = [
    { value: '', label: 'All events' },
    { value: 'concert', label: 'Concert' },
    { value: 'conference', label: 'Conference' },
    { value: 'sports', label: 'Sports' },
    { value: 'theatre', label: 'Theatre' },
  ];

  return (
    <form onSubmit={onSearch} className="mb-8 rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 shadow-xl shadow-indigo-950/20 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <InputField label="Event Name" value={filters.name} onChange={(value) => onChange('name', value)} />
        <button type="submit" className="min-h-11 self-end rounded-xl bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-6 py-2 font-semibold text-white transition hover:brightness-110">Search Events</button>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" aria-label="Event categories">
        {categories.map((category) => <button key={category.value || 'all'} type="button" aria-pressed={filters.category === category.value} onClick={() => onCategorySelect(category.value)} className={`min-h-10 rounded-full border px-4 py-2 text-sm transition ${filters.category === category.value ? 'border-fuchsia-400 bg-fuchsia-500/20 text-white' : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-indigo-400 hover:text-white'}`}>{category.label}</button>)}
      </div>
      <select aria-label="Category" value={filters.category} onChange={(event) => onChange('category', event.target.value)} className="sr-only"><option value="">All categories</option><option value="concert">Concert</option><option value="conference">Conference</option><option value="sports">Sports</option><option value="theatre">Theatre</option></select>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <button type="button" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen((open) => !open)} className="min-h-10 text-sm font-medium text-indigo-200">{advancedOpen ? 'Hide advanced filters' : 'Show advanced filters'}</button>
        <p aria-live="polite" className="text-sm text-slate-400">{resultCount} {resultCount === 1 ? 'event' : 'events'} found</p>
        <div className="flex gap-2">{searching && <button type="button" onClick={onReset} className="min-h-10 rounded-lg border border-slate-700 px-3 py-2 text-sm">Reset</button>}<button type="button" onClick={onReset} className="min-h-10 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:text-white">Clear Filters</button></div>
      </div>
      {advancedOpen && <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <InputField compact label="Venue" value={filters.venue} onChange={(value) => onChange('venue', value)} />
        <InputField compact label="Date From" type="date" value={filters.dateFrom} onChange={(value) => onChange('dateFrom', value)} />
        <InputField compact label="Date To" type="date" value={filters.dateTo} onChange={(value) => onChange('dateTo', value)} />
        <InputField compact label="Min Price" type="number" min="0" value={filters.minPrice} onChange={(value) => onChange('minPrice', value)} />
        <InputField compact label="Max Price" type="number" min="0" value={filters.maxPrice} onChange={(value) => onChange('maxPrice', value)} />
      </div>}
    </form>
  );
}
