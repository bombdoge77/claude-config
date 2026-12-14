import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateTodoData } from '../api/invalidate';
import { deleteTag, renameTag, tagsQuery } from '../api/tags';
import { useFilters } from '../state/filters';
import './TagList.css';

const MAX_TAG = 30;

// Sidebar section listing every tag with its usage count. Clicking a tag
// toggles it in the tag filter; tags can be renamed (merging) or deleted.
export default function TagList() {
  const { filters, setFilters } = useFilters();
  const { data: tags = [], isError } = useQuery(tagsQuery);

  if (isError || tags.length === 0) return null;

  const active = filters.tag ?? [];
  const toggle = (name) =>
    setFilters(f => {
      const current = f.tag ?? [];
      return { ...f, tag: current.includes(name) ? current.filter(t => t !== name) : [...current, name] };
    });

  // Keep the tag filter pointing at tags that still exist.
  const replaceInFilter = (oldName, newName) =>
    setFilters(f => ({
      ...f,
      tag: (f.tag ?? []).flatMap(t => (t === oldName ? (newName ? [newName] : []) : [t])),
    }));

  return (
    <section className="tag-list" aria-labelledby="tag-list-heading">
      <h2 className="sidebar-heading" id="tag-list-heading">tags</h2>
      <ul className="sidebar-list">
        {tags.map(tag => (
          <TagRow
            key={tag.name}
            tag={tag}
            active={active.includes(tag.name)}
            onToggle={() => toggle(tag.name)}
            onRenamed={(newName) => replaceInFilter(tag.name, newName)}
            onDeleted={() => replaceInFilter(tag.name, null)}
          />
        ))}
      </ul>
    </section>
  );
}

function TagRow({ tag, active, onToggle, onRenamed, onDeleted }) {
  const [mode, setMode] = useState('view'); // 'view' | 'rename' | 'confirm'
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => deleteTag(tag.name),
    onSuccess: () => {
      onDeleted();
      invalidateTodoData(queryClient);
    },
  });

  if (mode === 'rename') {
    return (
      <li className="sidebar-row">
        <RenameTagForm
          tag={tag}
          onRenamed={(newName) => { onRenamed(newName); setMode('view'); }}
          onCancel={() => setMode('view')}
        />
      </li>
    );
  }

  if (mode === 'confirm') {
    const textId = `tag-confirm-${tag.name}`;
    return (
      <li className="sidebar-row sidebar-row--confirm">
        <p className="sidebar-confirm-text" id={textId}>
          remove <strong>#{tag.name}</strong> from {tag.count} {tag.count === 1 ? 'task' : 'tasks'}?
        </p>
        <div className="sidebar-confirm-actions" role="group" aria-labelledby={textId}>
          <button
            type="button"
            className="sidebar-btn sidebar-btn--danger"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            {remove.isPending ? 'removing…' : 'remove'}
          </button>
          <button
            type="button"
            className="sidebar-btn"
            onClick={() => { remove.reset(); setMode('view'); }}
            autoFocus
          >
            cancel
          </button>
        </div>
        {remove.isError && <p className="sidebar-error" role="alert">{remove.error.message}</p>}
      </li>
    );
  }

  return (
    <li className="sidebar-row">
      <button
        type="button"
        className={`sidebar-entry${active ? ' sidebar-entry--active' : ''}`}
        aria-pressed={active}
        onClick={onToggle}
        onDoubleClick={() => setMode('rename')}
      >
        <span className="sidebar-name">{tag.name}</span>
        <span className="sidebar-count" aria-label={`${tag.count} tasks`}>{tag.count}</span>
      </button>
      <div className="sidebar-actions">
        <button
          type="button"
          className="sidebar-icon"
          onClick={() => setMode('rename')}
          aria-label={`Rename tag "${tag.name}"`}
          title="Rename"
        >
          ✎
        </button>
        <button
          type="button"
          className="sidebar-icon sidebar-icon--danger"
          onClick={() => setMode('confirm')}
          aria-label={`Delete tag "${tag.name}"`}
          title="Delete"
        >
          ×
        </button>
      </div>
    </li>
  );
}

function RenameTagForm({ tag, onRenamed, onCancel }) {
  const [name, setName] = useState(tag.name);
  const queryClient = useQueryClient();

  const rename = useMutation({
    mutationFn: (newName) => renameTag(tag.name, newName),
    onSuccess: (result) => {
      invalidateTodoData(queryClient);
      onRenamed(result.name);
    },
  });

  const submit = (e) => {
    e.preventDefault();
    const trimmed = name.trim().toLowerCase();
    if (trimmed === tag.name) {
      onCancel();
      return;
    }
    // Empty and malformed names are left to the server, which explains what's wrong.
    rename.mutate(trimmed);
  };

  const error = rename.isError ? rename.error.message : null;
  const errorId = `tag-rename-error-${tag.name}`;

  return (
    <form className="sidebar-form" onSubmit={submit}>
      <input
        className="sidebar-input"
        value={name}
        maxLength={MAX_TAG}
        onChange={(e) => { setName(e.target.value); rename.reset(); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        onBlur={() => { if (!error && !rename.isPending) onCancel(); }}
        disabled={rename.isPending}
        aria-label={`New name for tag "${tag.name}"`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        autoFocus
      />
      {error && <p className="sidebar-error" id={errorId} role="alert">{error}</p>}
    </form>
  );
}
