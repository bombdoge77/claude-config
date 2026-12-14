import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildTodoQuery } from '../api/todos';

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
 *
 * The state is mirrored to the URL query string (same format as the API), so
 * reload and back/forward preserve it. Values are normalized on every write:
 * empty values and defaults (`status: 'all'`, `sort: 'created'`) are dropped,
 * unknown enum values are ignored, tags are lowercased and deduplicated.
 */

const PRIORITIES = ['high', 'medium', 'low', 'none'];
const STATUSES = ['open', 'done'];
const DUES = ['overdue', 'today', 'week', 'none'];
const SORTS = ['due', 'priority'];
const TAG_RE = /^[a-z0-9-]{1,30}$/;

const oneOf = (value, allowed) => (allowed.includes(value) ? value : undefined);

// Returns a clean Filters object with keys in a fixed order, so equal filters
// always serialize to the same string.
function normalize(raw) {
  const f = raw && typeof raw === 'object' ? raw : {};
  const out = {};

  if (typeof f.listId === 'string' && f.listId.trim()) out.listId = f.listId.trim();

  const tags = [...new Set(
    [].concat(f.tag ?? [])
      .filter(t => typeof t === 'string')
      .map(t => t.trim().toLowerCase())
      .filter(t => TAG_RE.test(t))
  )];
  if (tags.length) out.tag = tags;

  const priority = [].concat(f.priority ?? []);
  const priorities = PRIORITIES.filter(p => priority.includes(p));
  if (priorities.length) out.priority = priorities;

  const status = oneOf(f.status, STATUSES);
  if (status) out.status = status;

  const due = oneOf(f.due, DUES);
  if (due) out.due = due;

  // q is kept untrimmed so the search box can echo it back while typing.
  if (typeof f.q === 'string' && f.q.trim()) out.q = f.q;

  const sort = oneOf(f.sort, SORTS);
  if (sort) out.sort = sort;

  return out;
}

function parseSearch(search) {
  const params = new URLSearchParams(search);
  const split = (value) => (value ? value.split(',') : []);
  return normalize({
    listId: params.get('listId') ?? undefined,
    tag: params.getAll('tag').flatMap(split),
    priority: split(params.get('priority')),
    status: params.get('status') ?? undefined,
    due: params.get('due') ?? undefined,
    q: params.get('q') ?? undefined,
    sort: params.get('sort') ?? undefined,
  });
}

// Same as the API query string, but with readable commas in `priority`.
const toSearch = (filters) => buildTodoQuery(filters).replace(/%2C/gi, ',');

// True when the only difference between a and b is the search text.
function onlyQueryChanged(a, b) {
  return toSearch({ ...a, q: undefined }) === toSearch({ ...b, q: undefined }) && a.q !== b.q;
}

const FiltersContext = createContext(null);

export function FiltersProvider({ children }) {
  const [filters, setRawFilters] = useState(() => parseSearch(window.location.search));
  // Filters as of the previous URL write, to decide between push and replace.
  const lastWritten = useRef(null);

  // Accepts a value or an updater, like useState. Keeps the previous object
  // when nothing actually changed, so ['todos', filters] stays stable.
  const setFilters = useCallback((update) => {
    setRawFilters(prev => {
      const next = normalize(typeof update === 'function' ? update(prev) : update);
      return toSearch(next) === toSearch(prev) ? prev : next;
    });
  }, []);

  useEffect(() => {
    const onPopState = () => setFilters(parseSearch(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setFilters]);

  useEffect(() => {
    const prev = lastWritten.current;
    lastWritten.current = filters;

    const search = toSearch(filters);
    if (search === window.location.search) return;
    // The URL already means these filters (initial load, back/forward) but is
    // spelled differently, e.g. has unknown params: canonicalize it in place.
    const canonicalize = toSearch(parseSearch(window.location.search)) === search;

    const { pathname, hash } = window.location;
    const url = `${pathname}${search}${hash}`;
    // Refining an existing search replaces the entry, so each keystroke
    // doesn't add to history. Starting a search or any other change pushes.
    if (canonicalize || (prev && prev.q && onlyQueryChanged(prev, filters))) {
      window.history.replaceState(window.history.state, '', url);
    } else {
      window.history.pushState(null, '', url);
    }
  }, [filters]);

  const value = useMemo(() => ({ filters, setFilters }), [filters, setFilters]);
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

// Returns { filters, setFilters }. setFilters accepts a value or an updater function.
// eslint-disable-next-line react-refresh/only-export-components
export function useFilters() {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error('useFilters must be used inside <FiltersProvider>');
  return ctx;
}
