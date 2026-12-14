import { request } from './client';

// Serializes a filters object (see state/filters.jsx) into the GET /api/todos
// query string. Empty values are omitted; `tag` repeats, `priority` is a comma list.
export function buildTodoQuery(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'tag') {
      [].concat(value).forEach(tag => params.append('tag', tag));
    } else if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(','));
    } else {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const fetchTodos = (filters) => request(`/api/todos${buildTodoQuery(filters)}`);

// `fields` may include listId, tags, priority and dueDate.
export const createTodo = (title, fields = {}) =>
  request('/api/todos', { method: 'POST', body: { title, ...fields } });

export const toggleTodo = (id) => request(`/api/todos/${id}`, { method: 'PATCH' });

// Partial update of { title, listId, tags, priority, dueDate }.
export const updateTodoAttributes = (id, fields) =>
  request(`/api/todos/${id}/attributes`, { method: 'PATCH', body: fields });

export const deleteTodo = (id) => request(`/api/todos/${id}`, { method: 'DELETE' });
