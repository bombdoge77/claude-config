const request = require('supertest');
const app = require('../src/app');
const store = require('../src/store');
const lists = require('../src/lists');

beforeEach(() => store.reset());
afterEach(() => jest.restoreAllMocks());

const patch = (id, body) => request(app).patch(`/api/todos/${id}/attributes`).send(body);

describe('POST /api/todos with attributes', () => {
  it('defaults the new fields', async () => {
    const res = await request(app).post('/api/todos').send({ title: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ listId: null, tags: [], priority: 'none', dueDate: null });
  });

  it('accepts and normalizes optional fields', async () => {
    jest.spyOn(lists, 'exists').mockReturnValue(true);
    const res = await request(app).post('/api/todos').send({
      title: ' Buy milk ', listId: '1', tags: ['Errands', 'errands'], priority: 'high', dueDate: '2026-03-27',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Buy milk', listId: '1', tags: ['errands'], priority: 'high', dueDate: '2026-03-27',
    });
  });

  it.each([
    [{ title: 'x', listId: '42' }],
    [{ title: 'x', tags: ['bad tag'] }],
    [{ title: 'x', priority: 'urgent' }],
    [{ title: 'x', dueDate: '2026-02-30' }],
  ])('returns 400 for %j', async (body) => {
    const res = await request(app).post('/api/todos').send(body);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(store.getAll()).toHaveLength(0);
  });

  it('ignores unknown fields', async () => {
    const res = await request(app).post('/api/todos').send({ title: 'x', completed: true, id: '99' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: '1', completed: false });
  });
});

describe('PATCH /api/todos/:id/attributes', () => {
  it('updates the given fields and returns the todo', async () => {
    const todo = store.create('Old');
    const res = await patch(todo.id, { title: ' New ', priority: 'medium', tags: ['A'], dueDate: '2026-12-31' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: todo.id, title: 'New', priority: 'medium', tags: ['a'], dueDate: '2026-12-31', completed: false,
    });
    expect(store.getAll()[0]).toEqual(res.body);
  });

  it('leaves fields not in the body unchanged', async () => {
    const todo = store.create('Keep', { priority: 'high', tags: ['x'] });
    const res = await patch(todo.id, { dueDate: '2026-01-01' });
    expect(res.body).toMatchObject({ title: 'Keep', priority: 'high', tags: ['x'], dueDate: '2026-01-01' });
  });

  it('clears listId and dueDate with null', async () => {
    jest.spyOn(lists, 'exists').mockReturnValue(true);
    const todo = store.create('x', { listId: '1', dueDate: '2026-01-01' });
    const res = await patch(todo.id, { listId: null, dueDate: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ listId: null, dueDate: null });
  });

  it('sets listId to an existing list', async () => {
    jest.spyOn(lists, 'exists').mockReturnValue(true);
    const todo = store.create('x');
    const res = await patch(todo.id, { listId: '7' });
    expect(res.body.listId).toBe('7');
  });

  it('ignores unknown fields', async () => {
    const todo = store.create('x');
    const res = await patch(todo.id, { priority: 'low', completed: true, createdAt: 'nope' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ priority: 'low', completed: false, createdAt: todo.createdAt });
  });

  it('returns 400 for an empty body', async () => {
    const todo = store.create('x');
    const res = await patch(todo.id, {});
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });

  it('returns 400 when the body has only unknown fields', async () => {
    const todo = store.create('x');
    expect((await patch(todo.id, { completed: true })).status).toBe(400);
  });

  it.each([
    [{ title: '  ' }],
    [{ listId: '42' }],
    [{ tags: 'errands' }],
    [{ priority: 'urgent' }],
    [{ dueDate: '27/03/2026' }],
  ])('returns 400 and does not modify the todo for %j', async (body) => {
    const todo = store.create('x');
    const res = await patch(todo.id, { priority: 'high', ...body });
    expect(res.status).toBe(400);
    expect(store.getAll()[0]).toEqual(todo);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await patch('999', { priority: 'low' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not found' });
  });
});

describe('GET /api/todos query hook', () => {
  it('passes req.query to applyQuery and maps ValidationError to 400', async () => {
    const query = require('../src/query');
    const { ValidationError } = require('../src/validation');
    const spy = jest.spyOn(query, 'applyQuery').mockImplementation(() => {
      throw new ValidationError('bad status');
    });
    const res = await request(app).get('/api/todos?status=nope&tag=a&tag=b');
    expect(spy).toHaveBeenCalledWith([], { status: 'nope', tag: ['a', 'b'] });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad status' });
  });
});

describe('error handling', () => {
  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/todos').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});
