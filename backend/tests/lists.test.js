const request = require('supertest');
const app = require('../src/app');
const store = require('../src/store');
const lists = require('../src/lists');

beforeEach(() => {
  store.reset();
  lists.reset();
});

const createList = (body) => request(app).post('/api/lists').send(body);
const patchList = (id, body) => request(app).patch(`/api/lists/${id}`).send(body);

describe('lists module', () => {
  it('exists() reflects created and removed lists', () => {
    const list = lists.create({ name: 'Work' });
    expect(lists.exists(list.id)).toBe(true);
    expect(lists.exists('999')).toBe(false);
    lists.remove(list.id);
    expect(lists.exists(list.id)).toBe(false);
  });

  it('returns copies that do not mutate the store', () => {
    const list = lists.create({ name: 'Work' });
    list.name = 'Hacked';
    lists.getAll()[0].name = 'Hacked';
    expect(lists.get(list.id).name).toBe('Work');
  });

  it('reset() clears lists and restarts ids', () => {
    lists.create({ name: 'A' });
    lists.reset();
    expect(lists.getAll()).toEqual([]);
    expect(lists.create({ name: 'B' }).id).toBe('1');
  });
});

describe('POST /api/lists', () => {
  it('creates a list with defaults', async () => {
    const res = await createList({ name: '  Work  ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: '1', name: 'Work', color: '#888888', createdAt: expect.any(String), openCount: 0,
    });
    expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
  });

  it('accepts a color and normalizes it to lowercase', async () => {
    const res = await createList({ name: 'Work', color: '#4F7CFF' });
    expect(res.status).toBe(201);
    expect(res.body.color).toBe('#4f7cff');
  });

  it('assigns string ids', async () => {
    await createList({ name: 'A' });
    const res = await createList({ name: 'B' });
    expect(res.body.id).toBe('2');
  });

  it('accepts a 40-character name', async () => {
    const res = await createList({ name: 'a'.repeat(40) });
    expect(res.status).toBe(201);
  });

  it.each([
    [{}],
    [{ name: '' }],
    [{ name: '   ' }],
    [{ name: 42 }],
    [{ name: null }],
    [{ name: 'a'.repeat(41) }],
    [{ name: 'Work', color: 'red' }],
    [{ name: 'Work', color: '#fff' }],
    [{ name: 'Work', color: '#gggggg' }],
    [{ name: 'Work', color: null }],
  ])('returns 400 for %j', async (body) => {
    const res = await createList(body);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(lists.getAll()).toHaveLength(0);
  });

  it('returns 409 for a duplicate name, case-insensitively and after trimming', async () => {
    await createList({ name: 'Work' });
    for (const name of ['Work', 'work', ' WORK ']) {
      const res = await createList({ name });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'list name already exists' });
    }
    expect(lists.getAll()).toHaveLength(1);
  });
});

describe('GET /api/lists', () => {
  it('returns an empty array initially', async () => {
    const res = await request(app).get('/api/lists');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns lists ordered by createdAt', async () => {
    jest.useFakeTimers({ now: new Date('2026-03-27T10:00:00.000Z') });
    try {
      lists.create({ name: 'First' });
      jest.setSystemTime(new Date('2026-03-27T11:00:00.000Z'));
      lists.create({ name: 'Second' });
      jest.setSystemTime(new Date('2026-03-27T12:00:00.000Z'));
      lists.create({ name: 'Third' });
    } finally {
      jest.useRealTimers();
    }
    const res = await request(app).get('/api/lists');
    expect(res.body.map(l => l.name)).toEqual(['First', 'Second', 'Third']);
    expect(res.body[0].createdAt).toBe('2026-03-27T10:00:00.000Z');
  });

  it('computes openCount from open todos in each list', async () => {
    const work = lists.create({ name: 'Work' });
    const home = lists.create({ name: 'Home' });
    store.create('a', { listId: work.id });
    store.create('b', { listId: work.id });
    const done = store.create('c', { listId: work.id });
    store.toggle(done.id);
    store.create('d', { listId: home.id });
    store.create('inbox');

    const res = await request(app).get('/api/lists');
    expect(res.body.map(l => [l.name, l.openCount])).toEqual([['Work', 2], ['Home', 1]]);
  });

  it('does not store openCount', async () => {
    const work = lists.create({ name: 'Work' });
    store.create('a', { listId: work.id });
    expect(lists.get(work.id)).not.toHaveProperty('openCount');
  });
});

describe('PATCH /api/lists/:id', () => {
  it('renames a list and changes its color', async () => {
    const { body: list } = await createList({ name: 'Work' });
    const res = await patchList(list.id, { name: ' Job ', color: '#112233' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...list, name: 'Job', color: '#112233', openCount: 0 });
  });

  it('updates only the given field', async () => {
    const { body: list } = await createList({ name: 'Work', color: '#112233' });
    const res = await patchList(list.id, { color: '#445566' });
    expect(res.body).toMatchObject({ name: 'Work', color: '#445566' });
  });

  it('includes openCount', async () => {
    const work = lists.create({ name: 'Work' });
    store.create('a', { listId: work.id });
    const res = await patchList(work.id, { name: 'Job' });
    expect(res.body.openCount).toBe(1);
  });

  it('allows renaming a list to a different case of its own name', async () => {
    const { body: list } = await createList({ name: 'Work' });
    const res = await patchList(list.id, { name: 'WORK' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('WORK');
  });

  it('returns 409 when renaming to another list\'s name (case-insensitive)', async () => {
    await createList({ name: 'Work' });
    const { body: home } = await createList({ name: 'Home' });
    const res = await patchList(home.id, { name: 'work' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'list name already exists' });
    expect(lists.get(home.id).name).toBe('Home');
  });

  it.each([
    [{}],
    [{ name: '' }],
    [{ name: 'a'.repeat(41) }],
    [{ color: 'blue' }],
    [{ name: 'Valid', color: 'blue' }],
  ])('returns 400 for %j and leaves the list unchanged', async (body) => {
    const { body: list } = await createList({ name: 'Work' });
    const res = await patchList(list.id, body);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(lists.get(list.id)).toMatchObject({ name: 'Work', color: '#888888' });
  });

  it('returns 404 for an unknown id', async () => {
    const res = await patchList('999', { name: 'x' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not found' });
  });
});

describe('DELETE /api/lists/:id', () => {
  it('deletes the list and returns 204', async () => {
    const { body: list } = await createList({ name: 'Work' });
    const res = await request(app).delete(`/api/lists/${list.id}`);
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(lists.exists(list.id)).toBe(false);
    expect((await request(app).get('/api/lists')).body).toEqual([]);
  });

  it('moves the list\'s todos to Inbox and leaves other todos alone', async () => {
    const work = lists.create({ name: 'Work' });
    const home = lists.create({ name: 'Home' });
    const a = store.create('a', { listId: work.id });
    const b = store.create('b', { listId: work.id });
    store.toggle(b.id);
    const c = store.create('c', { listId: home.id });
    const d = store.create('d');

    await request(app).delete(`/api/lists/${work.id}`).expect(204);

    const byId = Object.fromEntries(store.getAll().map(t => [t.id, t]));
    expect(byId[a.id]).toMatchObject({ listId: null, completed: false });
    expect(byId[b.id]).toMatchObject({ listId: null, completed: true });
    expect(byId[c.id].listId).toBe(home.id);
    expect(byId[d.id].listId).toBeNull();
  });

  it('frees the name for reuse', async () => {
    const { body: list } = await createList({ name: 'Work' });
    await request(app).delete(`/api/lists/${list.id}`).expect(204);
    const res = await createList({ name: 'work' });
    expect(res.status).toBe(201);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).delete('/api/lists/999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not found' });
  });
});

describe('todos referencing lists', () => {
  it('POST /api/todos rejects an unknown listId', async () => {
    const res = await request(app).post('/api/todos').send({ title: 'x', listId: '42' });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(store.getAll()).toHaveLength(0);
  });

  it('POST /api/todos accepts an existing listId', async () => {
    const { body: list } = await createList({ name: 'Work' });
    const res = await request(app).post('/api/todos').send({ title: 'x', listId: list.id });
    expect(res.status).toBe(201);
    expect(res.body.listId).toBe(list.id);
  });

  it('POST /api/todos rejects the id of a deleted list', async () => {
    const { body: list } = await createList({ name: 'Work' });
    await request(app).delete(`/api/lists/${list.id}`).expect(204);
    const res = await request(app).post('/api/todos').send({ title: 'x', listId: list.id });
    expect(res.status).toBe(400);
  });

  it('PATCH /api/todos/:id/attributes moves a todo between lists', async () => {
    const work = lists.create({ name: 'Work' });
    const todo = store.create('x');
    const res = await request(app).patch(`/api/todos/${todo.id}/attributes`).send({ listId: work.id });
    expect(res.status).toBe(200);
    expect(res.body.listId).toBe(work.id);
    const unknown = await request(app).patch(`/api/todos/${todo.id}/attributes`).send({ listId: '999' });
    expect(unknown.status).toBe(400);
  });
});
