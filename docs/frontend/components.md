# Frontend Components

## api/

All wrappers go through `request(path, { method, body })` in `api/client.js`, which sends JSON, returns parsed JSON (or `null` for an empty body), and throws `ApiError` (`.status`, `.message` = server error) on non-2xx.

| Module | Exports |
|--------|---------|
| `todos.js` | `buildTodoQuery(filters)`, `fetchTodos(filters)`, `createTodo(title, fields)`, `toggleTodo(id)`, `updateTodoAttributes(id, fields)`, `deleteTodo(id)` |
| `lists.js` | `fetchLists()`, `createList({ name, color })`, `updateList(id, fields)`, `deleteList(id)`, `listsQuery` |
| `tags.js` | `fetchTags()`, `renameTag(name, newName)`, `deleteTag(name)`, `tagsQuery` |
| `invalidate.js` | `invalidateTodoData(queryClient)` — invalidates `['todos']`, `['lists']`, `['tags']` |

---

## state/filters.jsx

`FiltersProvider` and `useFilters()` → `{ filters, setFilters }`. `setFilters` takes a value or an updater. The filters shape is `{ listId?, tag?: string[], priority?: string[], status?, due?, q?, sort? }`, matching the `GET /api/todos` params. It is synced to the URL query string; see `frontend/architecture.md`.

---

## App

**File:** `src/App.jsx`. Header, then a two-column layout: `<Sidebar />` on the left; `<FilterBar />`, `<AddTodo />` and `<TodoList />` on the right. Stacks to one column under 720px.

---

## Sidebar

**File:** `src/components/Sidebar.jsx` (+ `Sidebar.css`)

- Entries for All (`listId: undefined`), Inbox (`'inbox'`) and each list with its color dot and `openCount`. The active entry is highlighted and has `aria-current`.
- Create a list inline (name + color swatch), rename by double-click or the ✎ button (Enter saves, Esc or blur cancels), delete with an inline confirm. Deleting the active list switches to All.
- Server errors (e.g. `409` duplicate name) are shown inline.
- If `/api/lists` fails, shows "lists unavailable" and hides the create form; All and Inbox still work.
- Renders `<TagList />` below the lists.

---

## TagList

**File:** `src/components/TagList.jsx` (+ `TagList.css`, reuses `.sidebar-*` styles)

- Lists every tag with its count (`['tags']`). Hidden when there are no tags or the API fails.
- Clicking a tag toggles it in `filters.tag` (`aria-pressed` shows the state).
- Rename via double-click or ✎ (merges into an existing tag server-side); delete with a confirm step. Both keep `filters.tag` pointing at tags that still exist.

---

## FilterBar

**File:** `src/components/FilterBar.jsx` (+ `FilterBar.css`)

- Search box, debounced 250 ms; re-syncs when `q` changes elsewhere (back/forward, Clear).
- Status segmented control (All / Open / Done), priority toggle chips, due select, sort select.
- Active tags as removable chips.
- "Clear filters" resets everything except `listId`; disabled and hidden when nothing else is set.

---

## AddTodo

**File:** `src/components/AddTodo.jsx`

- Controlled input; on submit calls `createTodo(title.trim(), { listId })`, where `listId` is the selected list (none for All or Inbox).
- On success: `invalidateTodoData()` and clears the input.

---

## TodoList

**File:** `src/components/TodoList.jsx`

- `useQuery({ queryKey: ['todos', filters], queryFn: () => fetchTodos(filters) })`.
- Shows "loading...", "backend unreachable" (any error, including a `400` from bad params) or "no tasks yet"; otherwise a `<ul>` of `<TodoItem>`.

---

## TodoItem

**File:** `src/components/TodoItem.jsx` (+ `TodoItem.css`)

**Props:** `{ todo }`

- Checkbox toggles, × deletes; both call `invalidateTodoData()` on success.
- Badges: priority (color-coded, hidden for `none`), due date as relative text ("today", "tomorrow", "in 3 days", "yesterday", "2 days overdue"; red when overdue and not completed, computed from local calendar dates), list name with its color (from `['lists']`), and tags. Clicking a tag adds it to `filters.tag`.
- "edit" swaps the row for `<TodoEditor>`.

---

## TodoEditor

**File:** `src/components/TodoEditor.jsx` (+ `TodoEditor.css`)

**Props:** `{ todo, onClose }`

- Edits title, priority, due date (native date input + clear), tags (comma-separated with a normalized chip preview; invalid tags flagged red) and list (select; Inbox = `null`).
- Save sends only changed fields via `updateTodoAttributes`; with no changes it just closes. Cancel or Esc closes.
- A `400` shows the server's message inline and keeps the editor open. On success: `invalidateTodoData()` and close.
- If lists fail to load, the select offers Inbox plus a "(current list)" option, so saving never moves the todo by accident.
