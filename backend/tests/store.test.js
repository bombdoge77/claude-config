const store = require('../src/store');

beforeEach(() => store.reset());

test('getAll returns empty array initially', () => {
  expect(store.getAll()).toEqual([]);
});

test('create adds a todo with expected shape', () => {
  const todo = store.create('Buy milk');
  expect(todo).toMatchObject({ title: 'Buy milk', completed: false });
  expect(typeof todo.id).toBe('string');
  expect(typeof todo.createdAt).toBe('string');
  expect(store.getAll()).toHaveLength(1);
});

test('toggle flips completed and returns the todo', () => {
  const todo = store.create('Test');
  expect(store.toggle(todo.id).completed).toBe(true);
  expect(store.toggle(todo.id).completed).toBe(false);
});

test('toggle returns null for unknown id', () => {
  expect(store.toggle('999')).toBeNull();
});

test('remove deletes the todo and returns true', () => {
  const todo = store.create('Test');
  expect(store.remove(todo.id)).toBe(true);
  expect(store.getAll()).toHaveLength(0);
});

test('remove returns false for unknown id', () => {
  expect(store.remove('999')).toBe(false);
});

describe('new fields', () => {
  test('create applies defaults for list, tags, priority and dueDate', () => {
    expect(store.create('Test')).toMatchObject({
      listId: null, tags: [], priority: 'none', dueDate: null,
    });
  });

  test('create accepts provided fields', () => {
    const todo = store.create('Test', { listId: '1', tags: ['a'], priority: 'high', dueDate: '2026-03-27' });
    expect(todo).toMatchObject({ listId: '1', tags: ['a'], priority: 'high', dueDate: '2026-03-27' });
  });

  test('returned todos do not share the tags array with the store', () => {
    const todo = store.create('Test', { tags: ['a'] });
    todo.tags.push('b');
    store.getAll()[0].tags.push('c');
    expect(store.getAll()[0].tags).toEqual(['a']);
  });
});

describe('update', () => {
  test('merges fields and returns a copy', () => {
    const todo = store.create('Test');
    const updated = store.update(todo.id, { priority: 'low', tags: ['x'] });
    expect(updated).toMatchObject({ id: todo.id, title: 'Test', priority: 'low', tags: ['x'] });
    updated.title = 'mutated';
    expect(store.getAll()[0].title).toBe('Test');
  });

  test('leaves unspecified fields untouched', () => {
    const todo = store.create('Test', { dueDate: '2026-01-01' });
    store.toggle(todo.id);
    const updated = store.update(todo.id, { title: 'Renamed' });
    expect(updated).toMatchObject({ title: 'Renamed', dueDate: '2026-01-01', completed: true });
  });

  test('returns null for unknown id', () => {
    expect(store.update('999', { title: 'x' })).toBeNull();
  });
});
