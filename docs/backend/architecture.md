# Backend Architecture

## Stack

- **Runtime:** Node.js
- **Framework:** Express 4.x
- **Testing:** Jest + Supertest
- **Storage:** In-memory (no database)

## Structure

```
backend/
├── src/
│   ├── app.js            — Express app, route mounting, error handler (no listen)
│   ├── index.js          — Imports app, listens on PORT (default 3001)
│   ├── store.js          — In-memory todo store
│   ├── lists.js          — In-memory list store (names, colors, uniqueness)
│   ├── validation.js     — Field validators and ValidationError
│   ├── query.js          — applyQuery(): filtering and sorting for GET /api/todos
│   └── routes/
│       ├── todos.js      — /api/todos
│       ├── lists.js      — /api/lists (adds openCount, cascades delete to todos)
│       └── tags.js       — /api/tags (derived from todos)
└── tests/
    ├── store.test.js       — store unit tests
    ├── validation.test.js  — validator unit tests
    ├── todos.test.js       — todo CRUD endpoints
    ├── attributes.test.js  — POST with attributes, PATCH /:id/attributes
    ├── lists.test.js       — Lists API
    ├── query.test.js       — GET /api/todos filtering and sorting
    └── tags.test.js        — Tags API
```

## Key Design Decisions

**app.js exports without listening.** `index.js` does the listen, so tests import the app through supertest without binding a port.

**In-memory stores.** `store.js` (todos) and `lists.js` (lists) keep module-scoped arrays. State is lost on restart. Both export `reset()`, which tests call in `beforeEach`.

**Stores return copies.** Every read and write returns copies (including the `tags` array), so callers can't mutate internal state.

**Validation lives in one place.** `validation.js` normalizes and checks every todo field. Validators throw `ValidationError`; the error handler in `app.js` turns it into `400 { error }`. `lists.js` and `query.js` throw the same error. `validateListId` calls `require('./lists').exists(id)` at request time.

**Derived data is computed on read.** A list's `openCount` and the tag list with counts are computed from the todos on every request, so there is nothing to keep in sync. Deleting a list and renaming or deleting a tag rewrite the affected todos through `store.update`.

**Query is a pure function.** `applyQuery(todos, query)` validates every param first, then filters and sorts a copy. `routes/todos.js` calls it as `query.applyQuery(...)` so tests can spy on it. "Today" for `due` filters is the server's local date.

## Request Flow

```
HTTP Request
  → express.json()
    → router (todos / lists / tags)
      → validation.js  ── throws ValidationError ──┐
      → store.js / lists.js / query.js             │
        → JSON response                            │
  → error handler (app.js): ValidationError → 400 ◄┘, malformed JSON → 400, else 500
```
