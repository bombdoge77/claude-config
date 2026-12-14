const request = require('supertest');
const app = require('../src/app');
const store = require('../src/store');

beforeEach(() => store.reset());

const tagsOf = (id) => store.getAll().find(todo => todo.id === id).tags;
const rename = (name, body) => request(app).patch(`/api/tags/${encodeURIComponent(name)}`).send(body);

describe('GET /api/tags', () => {
  it('returns an empty array when no todo has tags', async () => {
    store.create('No tags');
    const res = await request(app).get('/api/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('counts tags and sorts by count descending, then name ascending', async () => {
    store.create('a', { tags: ['work', 'urgent'] });
    store.create('b', { tags: ['home', 'work'] });
    store.create('c', { tags: ['errands', 'work', 'home'] });
    store.create('d', { tags: ['alpha'] });

    const res = await request(app).get('/api/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { name: 'work', count: 3 },
      { name: 'home', count: 2 },
      { name: 'alpha', count: 1 },
      { name: 'errands', count: 1 },
      { name: 'urgent', count: 1 },
    ]);
  });
});

describe('PATCH /api/tags/:name', () => {
  it('renames the tag on every todo, keeping its position', async () => {
    const a = store.create('a', { tags: ['x', 'work', 'y'] });
    const b = store.create('b', { tags: ['work'] });
    const c = store.create('c', { tags: ['other'] });

    const res = await rename('work', { name: 'job' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'job', count: 2 });
    expect(tagsOf(a.id)).toEqual(['x', 'job', 'y']);
    expect(tagsOf(b.id)).toEqual(['job']);
    expect(tagsOf(c.id)).toEqual(['other']);
  });

  it('normalizes the new name', async () => {
    const a = store.create('a', { tags: ['work'] });
    const res = await rename('work', { name: '  Job ' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'job', count: 1 });
    expect(tagsOf(a.id)).toEqual(['job']);
  });

  it('normalizes the :name param', async () => {
    const a = store.create('a', { tags: ['work'] });
    const res = await rename(' WORK ', { name: 'job' });
    expect(res.status).toBe(200);
    expect(tagsOf(a.id)).toEqual(['job']);
  });

  it('merges into an existing tag without duplicates', async () => {
    const a = store.create('a', { tags: ['job', 'x', 'work'] });
    const b = store.create('b', { tags: ['work', 'y'] });
    const c = store.create('c', { tags: ['job'] });

    const res = await rename('work', { name: 'job' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'job', count: 3 });
    expect(tagsOf(a.id)).toEqual(['job', 'x']);
    expect(tagsOf(b.id)).toEqual(['job', 'y']);
    expect(tagsOf(c.id)).toEqual(['job']);

    const list = await request(app).get('/api/tags');
    expect(list.body.find(t => t.name === 'work')).toBeUndefined();
  });

  it('treats renaming to the same name as a no-op', async () => {
    const a = store.create('a', { tags: ['x', 'work'] });
    store.create('b', { tags: ['work'] });
    const res = await rename('work', { name: 'WORK' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'work', count: 2 });
    expect(tagsOf(a.id)).toEqual(['x', 'work']);
  });

  it('returns 404 when no todo has the tag', async () => {
    store.create('a', { tags: ['work'] });
    const res = await rename('missing', { name: 'job' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not found' });
  });

  it('returns 404 for a same-name rename of an unused tag', async () => {
    const res = await rename('missing', { name: 'missing' });
    expect(res.status).toBe(404);
  });

  it.each([
    ['missing name', {}],
    ['null name', { name: null }],
    ['non-string name', { name: 42 }],
    ['empty name', { name: '   ' }],
    ['invalid characters', { name: 'no spaces' }],
    ['too long', { name: 'a'.repeat(31) }],
  ])('returns 400 for %s', async (_label, body) => {
    const a = store.create('a', { tags: ['work'] });
    const res = await rename('work', body);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(tagsOf(a.id)).toEqual(['work']);
  });
});

describe('DELETE /api/tags/:name', () => {
  it('removes the tag from every todo', async () => {
    const a = store.create('a', { tags: ['x', 'work', 'y'] });
    const b = store.create('b', { tags: ['work'] });
    const c = store.create('c', { tags: ['other'] });

    const res = await request(app).delete('/api/tags/work');
    expect(res.status).toBe(204);
    expect(tagsOf(a.id)).toEqual(['x', 'y']);
    expect(tagsOf(b.id)).toEqual([]);
    expect(tagsOf(c.id)).toEqual(['other']);

    const list = await request(app).get('/api/tags');
    expect(list.body).toEqual([
      { name: 'other', count: 1 },
      { name: 'x', count: 1 },
      { name: 'y', count: 1 },
    ]);
  });

  it('normalizes the :name param', async () => {
    const a = store.create('a', { tags: ['work'] });
    const res = await request(app).delete('/api/tags/WORK');
    expect(res.status).toBe(204);
    expect(tagsOf(a.id)).toEqual([]);
  });

  it('returns 404 when no todo has the tag', async () => {
    store.create('a', { tags: ['work'] });
    const res = await request(app).delete('/api/tags/missing');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not found' });
  });
});
