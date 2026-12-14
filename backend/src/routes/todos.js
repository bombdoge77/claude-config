const express = require('express');
const store = require('../store');
const query = require('../query');
const { ValidationError, validateTitle, validateTodoFields } = require('../validation');
const router = express.Router();

router.get('/', (req, res, next) => {
  try {
    res.json(query.applyQuery(store.getAll(), req.query));
  } catch (err) {
    next(err);
  }
});

router.post('/', (req, res, next) => {
  try {
    const body = req.body || {};
    const title = validateTitle(body.title);
    const fields = validateTodoFields({ ...body, title: undefined });
    res.status(201).json(store.create(title, fields));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', (req, res) => {
  const todo = store.toggle(req.params.id);
  if (!todo) return res.status(404).json({ error: 'not found' });
  res.json(todo);
});

router.patch('/:id/attributes', (req, res, next) => {
  try {
    const fields = validateTodoFields(req.body || {});
    if (Object.keys(fields).length === 0) {
      throw new ValidationError('no attributes to update');
    }
    const todo = store.update(req.params.id, fields);
    if (!todo) return res.status(404).json({ error: 'not found' });
    res.json(todo);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res) => {
  const ok = store.remove(req.params.id);
  if (!ok) return res.status(404).json({ error: 'not found' });
  res.status(204).end();
});

module.exports = router;
