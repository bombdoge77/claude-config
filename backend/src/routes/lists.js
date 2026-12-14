const express = require('express');
const store = require('../store');
const lists = require('../lists');

const router = express.Router();

// Adds the computed `openCount` (open todos in the list) to each list.
const withOpenCounts = (items) => {
  const todos = store.getAll();
  return items.map(list => ({
    ...list,
    openCount: todos.filter(t => t.listId === list.id && !t.completed).length,
  }));
};

const handle = (fn) => (req, res, next) => {
  try {
    fn(req, res);
  } catch (err) {
    if (err instanceof lists.ConflictError) {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
};

router.get('/', handle((req, res) => {
  res.json(withOpenCounts(lists.getAll()));
}));

router.post('/', handle((req, res) => {
  const list = lists.create(req.body || {});
  res.status(201).json(withOpenCounts([list])[0]);
}));

router.patch('/:id', handle((req, res) => {
  if (!lists.exists(req.params.id)) return res.status(404).json({ error: 'not found' });
  const list = lists.update(req.params.id, req.body || {});
  res.json(withOpenCounts([list])[0]);
}));

router.delete('/:id', handle((req, res) => {
  const { id } = req.params;
  if (!lists.remove(id)) return res.status(404).json({ error: 'not found' });
  for (const todo of store.getAll()) {
    if (todo.listId === id) store.update(todo.id, { listId: null });
  }
  res.status(204).end();
}));

module.exports = router;
