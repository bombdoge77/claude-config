const express = require('express');
const { ValidationError } = require('./validation');

const app = express();
app.use(express.json());
app.use('/api/todos', require('./routes/todos'));
app.use('/api/lists', require('./routes/lists'));
app.use('/api/tags', require('./routes/tags'));

// Maps validation errors (from any router) to `400 { error }`.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'invalid JSON body' });
  }
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

module.exports = app;
