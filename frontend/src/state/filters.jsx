import { createContext, useContext, useMemo, useState } from 'react';

/**
 * Filters mirror the GET /api/todos query params. Every key is optional;
 * `undefined` means "no filter".
 *
 * @typedef {Object} Filters
 * @property {string}   [listId]   list id, or 'inbox'. undefined = All.
 * @property {string[]} [tag]      todo must have all of these tags
 * @property {string[]} [priority] subset of 'none' | 'low' | 'medium' | 'high'
 * @property {'open'|'done'|'all'} [status]
 * @property {'overdue'|'today'|'week'|'none'} [due]
 * @property {string}   [q]        title substring
 * @property {'created'|'due'|'priority'} [sort]
 */

const FiltersContext = createContext(null);

export function FiltersProvider({ children }) {
  const [filters, setFilters] = useState({});
  const value = useMemo(() => ({ filters, setFilters }), [filters]);
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

// Returns { filters, setFilters }. setFilters accepts a value or an updater function.
// eslint-disable-next-line react-refresh/only-export-components
export function useFilters() {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error('useFilters must be used inside <FiltersProvider>');
  return ctx;
}
