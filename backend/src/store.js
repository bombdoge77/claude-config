let todos = [];
let nextId = 1;

const DEFAULTS = { listId: null, tags: [], priority: 'none', dueDate: null };

const copy = (todo) => ({ ...todo, tags: [...todo.tags] });

const getAll = () => todos.map(copy);

// `fields` is expected to be already validated (see validation.js).
const create = (title, fields = {}) => {
  const todo = {
    id: String(nextId++),
    title,
    completed: false,
    createdAt: new Date().toISOString(),
    ...DEFAULTS,
    ...fields,
  };
  todo.tags = [...todo.tags];
  todos.push(todo);
  return copy(todo);
};

const toggle = (id) => {
  const todo = todos.find(t => t.id === id);
  if (!todo) return null;
  todo.completed = !todo.completed;
  return copy(todo);
};

// Shallow-merges already-validated `fields` into the todo. Returns a copy, or null if not found.
const update = (id, fields) => {
  const todo = todos.find(t => t.id === id);
  if (!todo) return null;
  Object.assign(todo, fields);
  if (fields.tags) todo.tags = [...fields.tags];
  return copy(todo);
};

const remove = (id) => {
  const idx = todos.findIndex(t => t.id === id);
  if (idx === -1) return false;
  todos.splice(idx, 1);
  return true;
};

const reset = () => { todos = []; nextId = 1; };

module.exports = { getAll, create, toggle, update, remove, reset };
