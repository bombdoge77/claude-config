# Frontend Architecture

## Stack

- **Bundler:** Vite 5+
- **Framework:** React 18
- **Data fetching / state:** @tanstack/react-query v5
- **Styling:** Plain CSS in `src/index.css` driven by CSS custom properties (theme tokens)

## Structure

```
frontend/
├── src/
│   ├── main.jsx              — Entry point, mounts QueryClientProvider + App
│   ├── App.jsx               — Root layout: renders header (title + ThemeToggle), AddTodo, TodoList
│   ├── theme.js              — Theme helpers: initial theme resolution + apply/persist
│   ├── api/
│   │   └── todos.js          — fetch wrappers for all backend endpoints
│   └── components/
│       ├── AddTodo.jsx       — Form to create a new todo
│       ├── TodoList.jsx      — Fetches and renders the list of todos
│       ├── TodoItem.jsx      — Single todo row with toggle + delete
│       └── ThemeToggle.jsx   — Light/dark mode switch button
└── vite.config.js            — Vite config with /api proxy to localhost:3001
```

## Key Design Decisions

**React Query as sole state manager.** There is no Redux, Context API, or local state beyond the input field in AddTodo. The React Query cache at queryKey `['todos']` is the single source of truth. All mutations call `queryClient.invalidateQueries({ queryKey: ['todos'] })` on success to trigger a refetch.

**Vite proxy eliminates CORS.** `vite.config.js` proxies all `/api` requests to `http://localhost:3001`. The frontend uses relative paths (e.g. `/api/todos`) and never hard-codes a backend URL.

**HTTP errors are explicit.** The `checkOk` helper in `api/todos.js` throws on non-2xx responses so React Query correctly enters the error state rather than silently rendering error JSON as todo data.

**Theming via `data-theme`.** All colours are CSS custom properties on `:root` (dark, the default) and overridden under `:root[data-theme="light"]`. The active theme is resolved from `localStorage['theme']`, falling back to the OS `prefers-color-scheme`. An inline script in `index.html` sets `data-theme` before first paint to avoid a flash of the wrong theme; `ThemeToggle` then owns the value and persists changes.

## Data Flow

```
User action (form submit / checkbox / delete button)
  → useMutation (AddTodo / TodoItem)
    → api/todos.js fetch wrapper
      → backend REST API
        → onSuccess: invalidateQueries(['todos'])
          → useQuery refetch (TodoList)
            → re-render
```
