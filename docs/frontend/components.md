# Frontend Components

## api/todos.js

Fetch wrappers for all backend endpoints. All functions use a `checkOk` helper that throws on non-2xx responses.

| Export | Method | Endpoint |
|--------|--------|----------|
| `fetchTodos()` | GET | `/api/todos` |
| `createTodo(title)` | POST | `/api/todos` |
| `toggleTodo(id)` | PATCH | `/api/todos/:id` |
| `deleteTodo(id)` | DELETE | `/api/todos/:id` |

---

## AddTodo

**File:** `src/components/AddTodo.jsx`

**Responsibility:** Render a form to create a new todo.

**Behaviour:**
- Controlled `<input>` bound to local `title` state
- On submit: calls `createTodo(title.trim())` via `useMutation`
- On success: invalidates `['todos']` query, clears the input
- Button shows "Adding..." and is disabled while the mutation is pending

---

## TodoList

**File:** `src/components/TodoList.jsx`

**Responsibility:** Fetch and render the full list of todos.

**Behaviour:**
- `useQuery({ queryKey: ['todos'], queryFn: fetchTodos })`
- Renders `<p>Loading...</p>` while loading
- Renders `<p>Error loading todos. Is the backend running?</p>` on error
- Renders `<p>No todos yet. Add one above!</p>` when the list is empty
- Renders a `<ul>` of `<TodoItem>` components otherwise

---

## TodoItem

**File:** `src/components/TodoItem.jsx`

**Props:** `{ todo: { id, title, completed, createdAt } }`

**Responsibility:** Render a single todo row with toggle and delete controls.

**Behaviour:**
- Checkbox calls `toggleTodo(todo.id)` via `useMutation`, invalidates `['todos']` on success
- Delete button calls `deleteTodo(todo.id)` via `useMutation`, invalidates `['todos']` on success
- Title has `text-decoration: line-through` when `todo.completed` is true
- Card colour is a `todo-item--{amber|sage|slate|mauve}` class chosen by `id % 4`; colours come from theme CSS variables

---

## ThemeToggle

**File:** `src/components/ThemeToggle.jsx`

**Responsibility:** Switch between light and dark mode.

**Behaviour:**
- Initial state from `getInitialTheme()` (`src/theme.js`): stored preference, else OS `prefers-color-scheme`
- On change: `applyTheme()` sets `document.documentElement.dataset.theme` and saves to `localStorage['theme']`
- Shows ☀ in dark mode (switch to light) and ☾ in light mode; `aria-label` describes the target mode
