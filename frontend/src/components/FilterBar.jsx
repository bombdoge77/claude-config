import { useEffect, useState } from 'react';
import { useFilters } from '../state/filters';
import './FilterBar.css';

const SEARCH_DEBOUNCE_MS = 250;

const STATUS_OPTIONS = [
  { value: undefined, label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Done' },
];

const PRIORITY_OPTIONS = ['high', 'medium', 'low', 'none'];

const DUE_OPTIONS = [
  { value: '', label: 'any' },
  { value: 'overdue', label: 'overdue' },
  { value: 'today', label: 'today' },
  { value: 'week', label: 'this week' },
  { value: 'none', label: 'no date' },
];

const SORT_OPTIONS = [
  { value: '', label: 'created' },
  { value: 'due', label: 'due' },
  { value: 'priority', label: 'priority' },
];

export default function FilterBar() {
  const { filters, setFilters } = useFilters();
  const [search, setSearch] = useState(filters.q ?? '');
  const [syncedQ, setSyncedQ] = useState(filters.q);

  // When q changes from outside (back/forward, Clear), mirror it into the box,
  // unless it's just the debounced echo of what the user typed.
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q);
    if ((filters.q ?? '') !== (search.trim() ? search : '')) setSearch(filters.q ?? '');
  }

  useEffect(() => {
    const id = setTimeout(() => {
      setFilters(f => ({ ...f, q: search || undefined }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [search, setFilters]);

  const set = (key, value) => setFilters(f => ({ ...f, [key]: value || undefined }));

  const togglePriority = (p) =>
    setFilters(f => {
      const current = f.priority ?? [];
      const next = current.includes(p) ? current.filter(x => x !== p) : [...current, p];
      return { ...f, priority: next.length ? next : undefined };
    });

  const removeTag = (tag) =>
    setFilters(f => ({ ...f, tag: (f.tag ?? []).filter(t => t !== tag) }));

  const hasActiveFilters = Object.keys(filters).some(k => k !== 'listId');
  const clearFilters = () => {
    setSearch('');
    setFilters(f => ({ listId: f.listId }));
  };

  const tags = filters.tag ?? [];
  const priorities = filters.priority ?? [];

  return (
    <section className="filter-bar" aria-label="Filters">
      <div className="filter-search">
        <input
          type="search"
          className="filter-search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="search..."
          aria-label="Search tasks"
        />
      </div>

      <div className="filter-row">
        <div className="filter-segmented" role="group" aria-label="Status">
          {STATUS_OPTIONS.map(({ value, label }) => (
            <button
              key={label}
              type="button"
              className="filter-segment"
              aria-pressed={filters.status === value}
              onClick={() => set('status', value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="filter-chips" role="group" aria-label="Priority">
          {PRIORITY_OPTIONS.map(p => (
            <button
              key={p}
              type="button"
              className={`filter-chip filter-chip--${p}`}
              aria-pressed={priorities.includes(p)}
              onClick={() => togglePriority(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-row">
        <label className="filter-select">
          <span className="filter-select-label">due</span>
          <select value={filters.due ?? ''} onChange={(e) => set('due', e.target.value)}>
            {DUE_OPTIONS.map(({ value, label }) => (
              <option key={label} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <label className="filter-select">
          <span className="filter-select-label">sort</span>
          <select value={filters.sort ?? ''} onChange={(e) => set('sort', e.target.value)}>
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={label} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="filter-clear"
          onClick={clearFilters}
          disabled={!hasActiveFilters}
        >
          clear filters
        </button>
      </div>

      {tags.length > 0 && (
        <ul className="filter-tags" aria-label="Active tags">
          {tags.map(tag => (
            <li key={tag} className="filter-tag">
              <span>#{tag}</span>
              <button
                type="button"
                className="filter-tag-remove"
                onClick={() => removeTag(tag)}
                aria-label={`Remove tag ${tag}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
