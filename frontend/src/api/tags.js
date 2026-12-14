import { request } from './client';

// Wrappers for the Tags API. A tag is { name, count }, sorted by count desc, then name.
export const fetchTags = () => request('/api/tags');

// Renames (merging into an existing tag if needed) on every todo. Resolves to { name, count }.
export const renameTag = (name, newName) =>
  request(`/api/tags/${encodeURIComponent(name)}`, { method: 'PATCH', body: { name: newName } });

export const deleteTag = (name) =>
  request(`/api/tags/${encodeURIComponent(name)}`, { method: 'DELETE' });

export const tagsQuery = {
  queryKey: ['tags'],
  queryFn: fetchTags,
  retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
};
