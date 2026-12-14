// Filtering and sorting for GET /api/todos.
//
// applyQuery(todos, query) receives `req.query` (parsed by Express with `qs`,
// so a value may be a string, an array or an object) and returns a new array
// of the matching todos in the requested order. The input is not mutated.
// Invalid params throw a ValidationError, which app.js maps to a 400.
// Unknown params are ignored.

const { ValidationError, PRIORITIES, validateTag } = require('./validation');

const STATUSES = ['open', 'done', 'all'];
const DUES = ['overdue', 'today', 'week', 'none'];
const SORTS = ['created', 'due', 'priority'];
const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 };
const WEEK_DAYS = 7; // today through today + 6

// Returns the param as a string, or undefined if absent. Anything else
// (a repeated param, or a nested `a[b]=c` object) is a 400.
const single = (query, name) => {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new ValidationError(`${name} must be a single value`);
  }
  return value;
};

const oneOf = (query, name, allowed) => {
  const value = single(query, name);
  if (value !== undefined && !allowed.includes(value)) {
    throw new ValidationError(`${name} must be one of ${allowed.join(', ')}`);
  }
  return value;
};

const parseTags = (query) => {
  const value = query.tag;
  if (value === undefined) return [];
  const values = Array.isArray(value) ? value : [value];
  if (!values.every(v => typeof v === 'string')) {
    throw new ValidationError('tag must be a string');
  }
  return values.map(validateTag);
};

const parsePriorities = (query) => {
  const value = single(query, 'priority');
  if (value === undefined) return undefined;
  const items = value.split(',').map(p => p.trim());
  if (!items.every(p => PRIORITIES.includes(p))) {
    throw new ValidationError(`priority must be a comma list of ${PRIORITIES.join(', ')}`);
  }
  return new Set(items);
};

const parseListId = (query) => {
  const value = single(query, 'listId');
  if (value === '') throw new ValidationError('listId must not be empty');
  return value;
};

// Local calendar date as YYYY-MM-DD (not toISOString, which is UTC).
const localDate = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days); // rolls over months and years
  return result;
};

const dueMatcher = (due) => {
  if (due === undefined) return null;
  if (due === 'none') return (t) => t.dueDate === null;
  const now = new Date();
  const today = localDate(now);
  if (due === 'today') return (t) => t.dueDate === today;
  if (due === 'overdue') return (t) => t.dueDate !== null && t.dueDate < today && !t.completed;
  const last = localDate(addDays(now, WEEK_DAYS - 1));
  return (t) => t.dueDate !== null && t.dueDate >= today && t.dueDate <= last;
};

const byCreated = (a, b) => {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return Number(a.id) - Number(b.id);
};

const byDue = (a, b) => {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return byCreated(a, b);
};

const byPriority = (a, b) =>
  (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) || byCreated(a, b);

const COMPARATORS = { created: byCreated, due: byDue, priority: byPriority };

const applyQuery = (todos, query = {}) => {
  // Parse everything up front so an invalid param is a 400 even if an
  // earlier filter would already have produced an empty result.
  const listId = parseListId(query);
  const tags = parseTags(query);
  const priorities = parsePriorities(query);
  const status = oneOf(query, 'status', STATUSES) || 'all';
  const matchesDue = dueMatcher(oneOf(query, 'due', DUES));
  const q = single(query, 'q');
  const needle = q === undefined ? '' : q.toLowerCase();
  const sort = oneOf(query, 'sort', SORTS) || 'created';

  const filters = [];
  if (listId !== undefined) {
    const wanted = listId === 'inbox' ? null : listId;
    filters.push((t) => t.listId === wanted);
  }
  if (tags.length) filters.push((t) => tags.every(tag => t.tags.includes(tag)));
  if (priorities) filters.push((t) => priorities.has(t.priority));
  if (status === 'open') filters.push((t) => !t.completed);
  if (status === 'done') filters.push((t) => t.completed);
  if (matchesDue) filters.push(matchesDue);
  if (needle) filters.push((t) => t.title.toLowerCase().includes(needle));

  return todos
    .filter(t => filters.every(f => f(t)))
    .sort(COMPARATORS[sort]);
};

module.exports = { applyQuery };
