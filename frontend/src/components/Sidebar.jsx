import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createList, deleteList, fetchLists, updateList } from '../api/lists';
import { useFilters } from '../state/filters';
import './Sidebar.css';

const MAX_NAME = 40;
const PALETTE = ['#c9a24a', '#6f9a6a', '#5b7fa8', '#9a6fa8', '#b0644f', '#4f9a96'];

// Invalidates everything a list mutation can change: the lists themselves and
// any todo query (deleting a list moves its todos to Inbox).
function useInvalidateListsAndTodos() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['lists'] });
    queryClient.invalidateQueries({ queryKey: ['todos'] });
  };
}

export default function Sidebar() {
  const queryClient = useQueryClient();
  const { filters, setFilters } = useFilters();

  const { data: lists = [], isError } = useQuery({
    queryKey: ['lists'],
    queryFn: fetchLists,
    // A 404 means the Lists API isn't there; don't keep hammering it.
    retry: (failureCount, error) => error?.status !== 404 && failureCount < 2,
  });

  // openCount changes whenever a todo is toggled, deleted or moved, but not every
  // todo mutation invalidates ['lists']. Refresh lists after any successful mutation.
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type === 'updated' && event.action?.type === 'success') {
          queryClient.invalidateQueries({ queryKey: ['lists'] });
        }
      }),
    [queryClient],
  );

  const select = (listId) => setFilters((f) => ({ ...f, listId }));
  const activeId = filters.listId;

  return (
    <nav className="sidebar" aria-label="Lists">
      <h2 className="sidebar-heading">lists</h2>
      <ul className="sidebar-list">
        <li className="sidebar-row">
          <SidebarEntry label="All" active={activeId === undefined} onSelect={() => select(undefined)} />
        </li>
        <li className="sidebar-row">
          <SidebarEntry label="Inbox" active={activeId === 'inbox'} onSelect={() => select('inbox')} />
        </li>
        {lists.map((list) => (
          <ListRow
            key={list.id}
            list={list}
            active={activeId === list.id}
            onSelect={() => select(list.id)}
            onDeleted={() => setFilters((f) => (f.listId === list.id ? { ...f, listId: undefined } : f))}
          />
        ))}
      </ul>

      {isError ? (
        <p className="sidebar-note" role="status">lists unavailable</p>
      ) : (
        <CreateListForm nextColor={PALETTE[lists.length % PALETTE.length]} />
      )}
    </nav>
  );
}

function SidebarEntry({ label, color, count, active, onSelect, onDoubleClick }) {
  return (
    <button
      type="button"
      className={`sidebar-entry${active ? ' sidebar-entry--active' : ''}`}
      aria-current={active ? 'true' : undefined}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
    >
      <span
        className={`sidebar-dot${color ? '' : ' sidebar-dot--system'}`}
        style={color ? { background: color } : undefined}
        aria-hidden="true"
      />
      <span className="sidebar-name">{label}</span>
      {count !== undefined && (
        <span className="sidebar-count" aria-label={`${count} open`}>
          {count}
        </span>
      )}
    </button>
  );
}

function ListRow({ list, active, onSelect, onDeleted }) {
  const [mode, setMode] = useState('view'); // 'view' | 'rename' | 'confirm'
  const invalidate = useInvalidateListsAndTodos();

  const remove = useMutation({
    mutationFn: () => deleteList(list.id),
    onSuccess: () => {
      onDeleted();
      invalidate();
    },
  });

  if (mode === 'rename') {
    return (
      <li className="sidebar-row">
        <RenameForm list={list} onDone={() => setMode('view')} />
      </li>
    );
  }

  if (mode === 'confirm') {
    return (
      <li className="sidebar-row sidebar-row--confirm">
        <p className="sidebar-confirm-text" id={`confirm-${list.id}`}>
          delete <strong>{list.name}</strong>? its tasks move to Inbox.
        </p>
        <div className="sidebar-confirm-actions" role="group" aria-labelledby={`confirm-${list.id}`}>
          <button
            type="button"
            className="sidebar-btn sidebar-btn--danger"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            {remove.isPending ? 'deleting…' : 'delete'}
          </button>
          <button
            type="button"
            className="sidebar-btn"
            onClick={() => {
              remove.reset();
              setMode('view');
            }}
            autoFocus
          >
            cancel
          </button>
        </div>
        {remove.isError && (
          <p className="sidebar-error" role="alert">{remove.error.message}</p>
        )}
      </li>
    );
  }

  return (
    <li className="sidebar-row">
      <SidebarEntry
        label={list.name}
        color={list.color}
        count={list.openCount}
        active={active}
        onSelect={onSelect}
        onDoubleClick={() => setMode('rename')}
      />
      <div className="sidebar-actions">
        <button
          type="button"
          className="sidebar-icon"
          onClick={() => setMode('rename')}
          aria-label={`Rename list "${list.name}"`}
          title="Rename"
        >
          ✎
        </button>
        <button
          type="button"
          className="sidebar-icon sidebar-icon--danger"
          onClick={() => setMode('confirm')}
          aria-label={`Delete list "${list.name}"`}
          title="Delete"
        >
          ×
        </button>
      </div>
    </li>
  );
}

function RenameForm({ list, onDone }) {
  const [name, setName] = useState(list.name);
  const [localError, setLocalError] = useState(null);
  const invalidate = useInvalidateListsAndTodos();

  const rename = useMutation({
    mutationFn: (newName) => updateList(list.id, { name: newName }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
  });

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError('name is required');
      return;
    }
    if (trimmed === list.name) {
      onDone();
      return;
    }
    rename.mutate(trimmed);
  };

  const error = localError || (rename.isError ? rename.error.message : null);
  const errorId = `rename-error-${list.id}`;

  return (
    <form
      className="sidebar-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <span className="sidebar-dot" style={{ background: list.color }} aria-hidden="true" />
      <input
        className="sidebar-input"
        value={name}
        maxLength={MAX_NAME}
        onChange={(e) => {
          setName(e.target.value);
          setLocalError(null);
          rename.reset();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onDone();
          }
        }}
        // Leaving the field cancels, unless an error is showing that the user should read.
        onBlur={() => {
          if (!error && !rename.isPending) onDone();
        }}
        disabled={rename.isPending}
        aria-label={`New name for list "${list.name}"`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        autoFocus
      />
      {error && (
        <p className="sidebar-error" id={errorId} role="alert">{error}</p>
      )}
    </form>
  );
}

function CreateListForm({ nextColor }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(null);
  const [localError, setLocalError] = useState(null);
  const invalidate = useInvalidateListsAndTodos();

  const create = useMutation({
    mutationFn: createList,
    onSuccess: () => {
      invalidate();
      close();
    },
  });

  function close() {
    setOpen(false);
    setName('');
    setColor(null);
    setLocalError(null);
    create.reset();
  }

  if (!open) {
    return (
      <button type="button" className="sidebar-new" onClick={() => setOpen(true)}>
        + new list
      </button>
    );
  }

  const error = localError || (create.isError ? create.error.message : null);
  const chosenColor = color ?? nextColor;

  return (
    <form
      className="sidebar-form sidebar-form--create"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
          setLocalError('name is required');
          return;
        }
        create.mutate({ name: trimmed, color: chosenColor });
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }}
    >
      <label className="sidebar-swatch" style={{ background: chosenColor }}>
        <span className="visually-hidden">List color</span>
        <input type="color" value={chosenColor} onChange={(e) => setColor(e.target.value)} />
      </label>
      <input
        className="sidebar-input"
        value={name}
        maxLength={MAX_NAME}
        placeholder="list name"
        onChange={(e) => {
          setName(e.target.value);
          setLocalError(null);
          create.reset();
        }}
        disabled={create.isPending}
        aria-label="New list name"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? 'create-list-error' : undefined}
        autoFocus
      />
      <button type="submit" className="sidebar-icon" disabled={create.isPending} aria-label="Create list">
        {create.isPending ? '…' : '→'}
      </button>
      <button type="button" className="sidebar-icon" onClick={close} aria-label="Cancel new list">
        ×
      </button>
      {error && (
        <p className="sidebar-error" id="create-list-error" role="alert">{error}</p>
      )}
    </form>
  );
}
