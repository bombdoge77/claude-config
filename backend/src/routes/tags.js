// Tags are derived from todos: there is no separate tag store. Every handler
// reads the todos from the store and writes changes back via `store.update`.
const express = require('express');
const store = require('../store');
const { ValidationError, validateTag } = require('../validation');

const router = express.Router();

const NOT_FOUND = { error: 'not found' };

// Normalizes a `:name` param with the same rules as stored tags (trim + lowercase).
const normalizeParam = (name) => name.trim().toLowerCase();

const todosWithTag = (name) => store.getAll().filter(todo => todo.tags.includes(name));

// GET /api/tags -> [{ name, count }], count descending, then name ascending.
router.get('/', (req, res) => {
  const counts = new Map();
  for (const todo of store.getAll()) {
    for (const tag of todo.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  const tags = [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  res.json(tags);
});

// PATCH /api/tags/:name with { name } renames the tag on every todo that has it.
// The tag keeps its position; if a todo already carries the new name, the old
// one is dropped instead (merge, no duplicates). Renaming to the same name is a
// no-op that still returns 200 with the current count (or 404 if unused).
router.patch('/:name', (req, res, next) => {
  try {
    const newName = (req.body || {}).name;
    if (newName === undefined || newName === null) throw new ValidationError('name is required');
    const to = validateTag(newName);
    const from = normalizeParam(req.params.name);

    const affected = todosWithTag(from);
    if (affected.length === 0) return res.status(404).json(NOT_FOUND);

    if (to !== from) {
      for (const todo of affected) {
        const tags = todo.tags.includes(to)
          ? todo.tags.filter(tag => tag !== from)
          : todo.tags.map(tag => (tag === from ? to : tag));
        store.update(todo.id, { tags });
      }
    }

    res.json({ name: to, count: todosWithTag(to).length });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tags/:name removes the tag from every todo.
router.delete('/:name', (req, res) => {
  const name = normalizeParam(req.params.name);
  const affected = todosWithTag(name);
  if (affected.length === 0) return res.status(404).json(NOT_FOUND);
  for (const todo of affected) {
    store.update(todo.id, { tags: todo.tags.filter(tag => tag !== name) });
  }
  res.status(204).end();
});

module.exports = router;
