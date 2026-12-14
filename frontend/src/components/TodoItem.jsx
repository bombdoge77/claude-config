import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toggleTodo, deleteTodo } from '../api/todos';
import { request } from '../api/client';
import { useFilters } from '../state/filters';
import TodoEditor from './TodoEditor';
import './TodoItem.css';

const CARD_COLORS = [
  { bg: '#1f1a0e', border: '#302610' }, // amber
  { bg: '#0f1a11', border: '#152817' }, // sage
  { bg: '#0e1219', border: '#142030' }, // slate
  { bg: '#160f1d', border: '#23182d' }, // mauve
];

const DAY_MS = 24 * 60 * 60 * 1000;

// Days from today (local calendar) to a `YYYY-MM-DD` date, parsed as a local
// date. `new Date('YYYY-MM-DD')` would parse as UTC and drift by a day.
function daysUntil(dueDate) {
  const [year, month, day] = dueDate.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Round to absorb DST shifts in the millisecond difference.
  return Math.round((due - today) / DAY_MS);
}

function describeDue(days) {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days > 1) return `in ${days} days`;
  if (days === -1) return 'yesterday';
  return `${-days} days overdue`;
}

export default function TodoItem({ todo }) {
  const queryClient = useQueryClient();
  const { setFilters } = useFilters();
  const [editing, setEditing] = useState(false);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['todos'] });

  // Shared with the sidebar (F1). Failure just means no list badge.
  const { data: lists } = useQuery({
    queryKey: ['lists'],
    queryFn: () => request('/api/lists'),
    retry: false,
  });

  const { mutate: toggle } = useMutation({
    mutationFn: () => toggleTodo(todo.id),
    onSuccess: invalidate,
  });

  const { mutate: remove } = useMutation({
    mutationFn: () => deleteTodo(todo.id),
    onSuccess: invalidate,
  });

  const addTagFilter = (name) =>
    setFilters(f => ({ ...f, tag: [...new Set([...(f.tag || []), name])] }));

  const { bg, border } = CARD_COLORS[parseInt(todo.id) % CARD_COLORS.length];

  const priority = todo.priority || 'none';
  const tags = todo.tags || [];
  const list = todo.listId && Array.isArray(lists)
    ? lists.find(l => l.id === todo.listId)
    : undefined;
  const dueDays = todo.dueDate ? daysUntil(todo.dueDate) : null;
  const overdue = dueDays !== null && dueDays < 0 && !todo.completed;
  const hasBadges = priority !== 'none' || dueDays !== null || tags.length > 0 || list;

  if (editing) {
    return (
      <li className="todo-item todo-item--editing" style={{ background: bg, borderColor: border }}>
        <TodoEditor todo={todo} onClose={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="todo-item" style={{ background: bg, borderColor: border }}>
      <input
        className="todo-checkbox"
        type="checkbox"
        checked={todo.completed}
        onChange={() => toggle()}
        aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
      />
      <div className="todo-body">
        <span className={`todo-title${todo.completed ? ' todo-title--done' : ''}`}>
          {todo.title}
        </span>
        {hasBadges && (
          <div className="todo-badges">
            {priority !== 'none' && (
              <span
                className={`todo-badge todo-badge--priority todo-badge--${priority}`}
                title={`${priority} priority`}
              >
                {priority}
              </span>
            )}
            {dueDays !== null && (
              <span
                className={`todo-badge todo-badge--due${overdue ? ' todo-badge--overdue' : ''}`}
                title={`Due ${todo.dueDate}`}
              >
                {describeDue(dueDays)}
              </span>
            )}
            {list && (
              <span className="todo-badge todo-badge--list" title={`List: ${list.name}`}>
                <span className="todo-badge-dot" style={{ background: list.color }} />
                {list.name}
              </span>
            )}
            {tags.map(tag => (
              <button
                key={tag}
                type="button"
                className="todo-badge todo-badge--tag"
                onClick={() => addTagFilter(tag)}
                aria-label={`Filter by tag "${tag}"`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        className="todo-edit"
        onClick={() => setEditing(true)}
        aria-label={`Edit "${todo.title}"`}
      >
        edit
      </button>
      <button
        className="todo-delete"
        onClick={() => remove()}
        aria-label={`Delete "${todo.title}"`}
      >
        ×
      </button>
    </li>
  );
}
