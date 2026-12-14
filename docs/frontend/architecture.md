# Frontend Architecture

## Stack

- **Bundler:** Vite
- **Framework:** React 19
- **Data fetching / server state:** @tanstack/react-query v5
- **UI state:** a small React context for filters (`state/filters.jsx`), mirrored to the URL
- **Styling:** global tokens and layout in `index.css`; one CSS file per component next to it

## Structure

```
frontend/
├── src/
│   ├── main.jsx               — QueryClientProvider + FiltersProvider + App
│   ├── App.jsx                — Layout: sidebar | filter bar, add form, todo list
│   ├── index.css              — CSS variables, base styles, two-column layout
│   ├── api/
│   │   ├── client.js          — request() helper, ApiError
│   │   ├── todos.js           — todo endpoints, buildTodoQuery()
│   │   ├── lists.js           — list endpoints, listsQuery
│   │   ├── tags.js            — tag endpoints, tagsQuery
│   │   └── invalidate.js      — invalidateTodoData()
│   ├── state/
│   │   └── filters.jsx        — FiltersProvider / useFilters, URL sync
│   └── components/
│       ├── Sidebar.jsx/.css   — All / Inbox / lists, list CRUD, hosts TagList
│       ├── TagList.jsx/.css   — tags with counts: filter, rename, delete
│       ├── FilterBar.jsx/.css — search, status, priority, due, sort, tag chips
│       ├── AddTodo.jsx        — create a todo in the selected list
│       ├── TodoList.jsx       — fetches todos for the current filters
│       ├── TodoItem.jsx/.css  — one todo with badges, toggle, edit, delete
│       └── TodoEditor.jsx/.css — inline attribute editor
└── vite.config.js             — /api proxy (default http://localhost:3001, override with API_URL)
```

## Key Design Decisions

**React Query holds all server state.** There are three query roots: `['todos', filters]`, `['lists']` and `['tags']`. Shared query options (`listsQuery`, `tagsQuery`) are exported from the api modules so every observer of a key uses the same fetcher and retry rules.

**One invalidation rule.** Any todo, list or tag change can alter list `openCount`s and tag counts, so every mutation calls `invalidateTodoData(queryClient)`, which invalidates all three roots.

**Filters are UI state, kept in the URL.** `useFilters()` returns `{ filters, setFilters }`. The filters object has the same shape as the `GET /api/todos` params and is normalized on every write: empty values and defaults are dropped, and an unchanged result keeps the same object so `['todos', filters]` stays stable. Changes are pushed to history; typing in search replaces the entry. `popstate` restores filters on back/forward.

**Errors carry the server's message.** `request()` throws an `ApiError` with `status` and the server's `error` text, so forms can show validation messages inline.

**Degrades without the optional APIs.** If `/api/lists` or `/api/tags` fail, the sidebar keeps All and Inbox, the tag section is hidden, and the editor's list select offers only Inbox. A `404` is not retried.

**Vite proxy eliminates CORS.** The frontend uses relative `/api/...` paths. Set `API_URL` to run against a backend on another port (e.g. `PORT=3101` for the backend and `API_URL=http://localhost:3101` for Vite).

## Data Flow

```
User action
  → setFilters (Sidebar / FilterBar / tag badge / TagList)
      → URL updated, ['todos', filters] refetches
  → useMutation (AddTodo / TodoItem / TodoEditor / Sidebar / TagList)
      → api/* → backend
        → onSuccess: invalidateTodoData() → todos, lists, tags refetch → re-render
```
