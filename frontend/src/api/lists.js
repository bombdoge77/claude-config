import { request } from './client';

// Wrappers for the Lists API (#13, B1). A List is
// { id, name, color, createdAt, openCount }.

export const fetchLists = () => request('/api/lists');

// `color` is optional (#rrggbb); the server defaults it to #888888.
export const createList = ({ name, color }) =>
  request('/api/lists', { method: 'POST', body: color ? { name, color } : { name } });

// Partial update of { name, color }.
export const updateList = (id, fields) =>
  request(`/api/lists/${id}`, { method: 'PATCH', body: fields });

// Todos in the deleted list move to Inbox server-side. Resolves to null (204).
export const deleteList = (id) => request(`/api/lists/${id}`, { method: 'DELETE' });
