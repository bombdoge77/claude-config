# Backend API Reference

Base URL: `http://localhost:3001` (override with the `PORT` env var).

All request and response bodies are JSON. Errors share two shapes:

- `400 Bad Request` — `{ "error": "<message>" }` for any validation failure (including malformed JSON)
- `404 Not Found` — `{ "error": "not found" }` for unknown ids

---

## Data shapes

### Todo

```json
{
  "id": "1",
  "title": "Buy milk",
  "completed": false,
  "createdAt": "2026-03-27T10:00:00.000Z",
  "listId": null,
  "tags": ["errands"],
  "priority": "none",
  "dueDate": null
}
```

| Field | Type | Rules |
|-------|------|-------|
| `id` | string | Auto-incremented, assigned by the server |
| `title` | string | Required, trimmed, non-empty |
| `completed` | boolean | Changed only via the toggle endpoint |
| `createdAt` | string | ISO 8601 timestamp |
| `listId` | string \| null | `null` = Inbox. Must reference an existing list |
| `tags` | string[] | Trimmed, lowercased, deduplicated. Each 1–30 chars of `[a-z0-9-]`. Max 10 |
| `priority` | `"none"` \| `"low"` \| `"medium"` \| `"high"` | Default `"none"` |
| `dueDate` | string \| null | Calendar date `YYYY-MM-DD`, must be a real date |

### List

```json
{ "id": "1", "name": "Work", "color": "#4f7cff", "createdAt": "2026-03-27T10:00:00.000Z", "openCount": 3 }
```

| Field | Rules |
|-------|-------|
| `name` | Trimmed, 1–40 chars, unique case-insensitively |
| `color` | `#rrggbb` (stored lowercase). Defaults to `#888888` when omitted; `null` is a 400 |
| `openCount` | Number of todos in the list with `completed: false`. Computed on read |

### Tag

```json
{ "name": "errands", "count": 3 }
```

Tags are derived from todos; there is no separate tag store.

---

## Todos

### GET /api/todos

Returns todos, optionally filtered and sorted. All params are optional and combined with AND. Any invalid value (unknown enum, empty value, a non-`tag` param repeated) returns `400`. Unknown params are ignored.

| Param | Values | Meaning |
|-------|--------|---------|
| `listId` | list id or `inbox` | `inbox` = `listId === null`. An unknown id matches nothing |
| `tag` | tag, repeatable (`?tag=a&tag=b`) | Todo has **all** given tags |
| `priority` | comma list, e.g. `high,medium` | Todo priority is in the set |
| `status` | `open` \| `done` \| `all` (default) | |
| `due` | `overdue` \| `today` \| `week` \| `none` | `overdue` = before today and not completed; `week` = today through 6 days later; `none` = no due date. "Today" is the server's local date |
| `q` | string | Case-insensitive substring of `title`. Empty matches everything |
| `sort` | `created` (default) \| `due` \| `priority` | `due`: ascending, nulls last. `priority`: high → none. Ties broken by `createdAt`, then id |

**Response** `200 OK` — `Todo[]`

### POST /api/todos

**Request body** — `{ "title": "Buy milk", "listId"?, "tags"?, "priority"?, "dueDate"? }`. Unknown fields are ignored.

**Response** `201 Created` — the new `Todo`. **Errors:** `400` (e.g. `{ "error": "title is required" }`).

### PATCH /api/todos/:id

Toggles `completed`. No body.

**Response** `200 OK` — the updated `Todo`. **Errors:** `404`.

### PATCH /api/todos/:id/attributes

Partial update of `{ title?, listId?, tags?, priority?, dueDate? }`. Send `null` to clear `listId` or `dueDate`. Unknown fields are ignored; a body with no known fields is a `400`.

**Response** `200 OK` — the updated `Todo`. **Errors:** `400`, `404`.

### DELETE /api/todos/:id

**Response** `204 No Content`. **Errors:** `404`.

---

## Lists

### GET /api/lists

**Response** `200 OK` — `List[]`, ordered by `createdAt`.

### POST /api/lists

**Request body** — `{ "name": "Work", "color"?: "#4f7cff" }`

**Response** `201 Created` — the new `List`. **Errors:** `400`; `409 { "error": "list name already exists" }`.

### PATCH /api/lists/:id

**Request body** — `{ "name"?, "color"? }`; at least one is required. Renaming a list to a different casing of its own name is allowed.

**Response** `200 OK` — the updated `List`. **Errors:** `400`, `404`, `409`.

### DELETE /api/lists/:id

Deletes the list and moves its todos to Inbox (`listId: null`).

**Response** `204 No Content`. **Errors:** `404`.

---

## Tags

The `:name` path param is trimmed and lowercased before matching.

### GET /api/tags

**Response** `200 OK` — `Tag[]`, sorted by `count` descending, then `name`.

### PATCH /api/tags/:name

Renames the tag on every todo that has it, keeping its position. If a todo already has the new name, the two are merged (no duplicates). Renaming to the same name is a no-op.

**Request body** — `{ "name": "customer" }`

**Response** `200 OK` — `{ "name": "<new>", "count": n }`. **Errors:** `400` for a missing or invalid name (checked first); `404` if no todo has the tag.

### DELETE /api/tags/:name

Removes the tag from every todo.

**Response** `204 No Content`. **Errors:** `404` if no todo has the tag.
