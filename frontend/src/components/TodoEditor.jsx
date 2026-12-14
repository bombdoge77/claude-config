import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateTodoAttributes } from '../api/todos';
import { request } from '../api/client';
import './TodoEditor.css';

const PRIORITIES = ['none', 'low', 'medium', 'high'];
const TAG_PATTERN = /^[a-z0-9-]{1,30}$/;

// Mirrors the server's normalization: trimmed, lowercased, deduplicated.
// Invalid tags are kept (and flagged) so the server can report the error.
function parseTags(input) {
  const names = input
    .split(',')
    .map(tag => tag.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(names)];
}

const sameArray = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export default function TodoEditor({ todo, onClose }) {
  const queryClient = useQueryClient();
  const id = useId();

  const initial = {
    title: todo.title,
    priority: todo.priority || 'none',
    dueDate: todo.dueDate || '',
    tags: (todo.tags || []).join(', '),
    listId: todo.listId ?? '',
  };
  const [title, setTitle] = useState(initial.title);
  const [priority, setPriority] = useState(initial.priority);
  const [dueDate, setDueDate] = useState(initial.dueDate);
  const [tagsInput, setTagsInput] = useState(initial.tags);
  const [listId, setListId] = useState(initial.listId);

  // Shared with the sidebar (F1). On failure the select offers only Inbox.
  const { data } = useQuery({
    queryKey: ['lists'],
    queryFn: () => request('/api/lists'),
    retry: false,
  });
  const lists = Array.isArray(data) ? data : [];
  // Keep the todo's current list selectable even if lists failed to load,
  // so opening the editor never silently implies a move to Inbox.
  const currentListMissing = todo.listId && !lists.some(l => l.id === todo.listId);

  const tags = parseTags(tagsInput);

  const { mutate: save, isPending, error, reset } = useMutation({
    mutationFn: (fields) => updateTodoAttributes(todo.id, fields),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
      queryClient.invalidateQueries({ queryKey: ['lists'] });
      onClose();
    },
  });

  const changedFields = () => {
    const fields = {};
    if (title.trim() !== todo.title) fields.title = title;
    if (priority !== initial.priority) fields.priority = priority;
    if (dueDate !== initial.dueDate) fields.dueDate = dueDate || null;
    if (!sameArray(tags, todo.tags || [])) fields.tags = tags;
    if (listId !== initial.listId) fields.listId = listId || null;
    return fields;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isPending) return;
    const fields = changedFields();
    if (Object.keys(fields).length === 0) {
      onClose();
      return;
    }
    save(fields);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  // Clear a stale server error as soon as the user edits something.
  const edit = (setter) => (e) => {
    if (error) reset();
    setter(e.target.value);
  };

  return (
    <form
      className="todo-editor"
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      aria-label={`Edit "${todo.title}"`}
    >
      <input
        className="todo-editor-title"
        value={title}
        onChange={edit(setTitle)}
        aria-label="Title"
        autoFocus
      />

      <div className="todo-editor-grid">
        <label className="todo-editor-field" htmlFor={`${id}-priority`}>
          <span className="todo-editor-label">priority</span>
          <select
            id={`${id}-priority`}
            className="todo-editor-control"
            value={priority}
            onChange={edit(setPriority)}
          >
            {PRIORITIES.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>

        <div className="todo-editor-field">
          <label className="todo-editor-label" htmlFor={`${id}-due`}>due</label>
          <div className="todo-editor-due">
            <input
              id={`${id}-due`}
              className="todo-editor-control"
              type="date"
              value={dueDate}
              onChange={edit(setDueDate)}
            />
            <button
              type="button"
              className="todo-editor-clear"
              onClick={() => { if (error) reset(); setDueDate(''); }}
              disabled={!dueDate}
              aria-label="Clear due date"
            >
              ×
            </button>
          </div>
        </div>

        <label className="todo-editor-field" htmlFor={`${id}-list`}>
          <span className="todo-editor-label">list</span>
          <select
            id={`${id}-list`}
            className="todo-editor-control"
            value={listId}
            onChange={edit(setListId)}
          >
            <option value="">Inbox</option>
            {currentListMissing && (
              <option value={todo.listId}>(current list)</option>
            )}
            {lists.map(l => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="todo-editor-field">
        <label className="todo-editor-label" htmlFor={`${id}-tags`}>tags</label>
        <input
          id={`${id}-tags`}
          className="todo-editor-control"
          value={tagsInput}
          onChange={edit(setTagsInput)}
          placeholder="comma, separated, tags"
          aria-describedby={`${id}-tags-preview`}
        />
        <div className="todo-editor-chips" id={`${id}-tags-preview`} aria-live="polite">
          {tags.map(tag => (
            <span
              key={tag}
              className={`todo-editor-chip${TAG_PATTERN.test(tag) ? '' : ' todo-editor-chip--invalid'}`}
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>

      {error && (
        <p className="todo-editor-error" role="alert">
          {error.message}
        </p>
      )}

      <div className="todo-editor-actions">
        <button type="button" className="todo-editor-button" onClick={onClose}>
          cancel
        </button>
        <button
          type="submit"
          className="todo-editor-button todo-editor-button--primary"
          disabled={isPending}
        >
          {isPending ? 'saving…' : 'save'}
        </button>
      </div>
    </form>
  );
}
