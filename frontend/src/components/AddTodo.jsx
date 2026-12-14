import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createTodo } from '../api/todos';
import { useFilters } from '../state/filters';

export default function AddTodo() {
  const [title, setTitle] = useState('');
  const queryClient = useQueryClient();
  const { filters } = useFilters();
  // Add into the selected list; "All" and "Inbox" both create Inbox todos.
  const listId = filters.listId && filters.listId !== 'inbox' ? filters.listId : undefined;

  const { mutate, isPending } = useMutation({
    mutationFn: (newTitle) => createTodo(newTitle, listId ? { listId } : {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
      queryClient.invalidateQueries({ queryKey: ['lists'] });
      setTitle('');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (title.trim()) mutate(title.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="add-form">
      <input
        className="add-input"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="new task..."
      />
      <button type="submit" className="add-button" disabled={isPending} aria-label="Add task">
        {isPending ? '…' : '→'}
      </button>
    </form>
  );
}
