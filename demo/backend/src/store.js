let todos = [];
let nextId = 1;

const getAll = () => [...todos];

const create = (title) => {
  const todo = { id: String(nextId++), title, completed: false, notes: '', createdAt: new Date().toISOString() };
  todos.push(todo);
  return todo;
};

const toggle = (id) => {
  const todo = todos.find(t => t.id === id);
  if (!todo) return null;
  todo.completed = !todo.completed;
  return { ...todo };
};

const updateNotes = (id, notes) => {
  const todo = todos.find(t => t.id === id);
  if (!todo) return null;
  todo.notes = notes;
  return { ...todo };
};

const remove = (id) => {
  const idx = todos.findIndex(t => t.id === id);
  if (idx === -1) return false;
  todos.splice(idx, 1);
  return true;
};

const reset = () => { todos = []; nextId = 1; };

module.exports = { getAll, create, toggle, updateNotes, remove, reset };
