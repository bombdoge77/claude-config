const request = require('supertest');
const app = require('../src/app');
const store = require('../src/store');
const { applyQuery } = require('../src/query');

beforeEach(() => store.reset());
afterEach(() => jest.useRealTimers());

// Dates are built with the local-time constructor so "today" is the same
// calendar day regardless of the machine's timezone.
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h);

const get = (qs = '') => request(app).get(`/api/todos${qs}`);
const titles = (res) => res.body.map(t => t.title);

// Seeds todos with strictly increasing createdAt (one minute apart).
const seed = (specs, start = at(2026, 3, 27, 9)) => {
  jest.useFakeTimers();
  specs.forEach(([title, fields = {}, completed = false], i) => {
    jest.setSystemTime(new Date(start.getTime() + i * 60_000));
    const todo = store.create(title, fields);
    if (completed) store.toggle(todo.id);
  });
};

describe('GET /api/todos (no params)', () => {
  it('returns every todo sorted by createdAt', async () => {
    seed([['a'], ['b'], ['c']]);
    const res = await get();
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['a', 'b', 'c']);
  });
});

describe('listId', () => {
  beforeEach(() => seed([
    ['inbox1'],
    ['work', { listId: '1' }],
    ['home', { listId: '2' }],
    ['inbox2'],
  ]));

  it('filters by an exact list id', async () => {
    expect(titles(await get('?listId=1'))).toEqual(['work']);
  });

  it('treats inbox as listId === null', async () => {
    expect(titles(await get('?listId=inbox'))).toEqual(['inbox1', 'inbox2']);
  });

  it('returns nothing for an unknown list id', async () => {
    const res = await get('?listId=99');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('tag', () => {
  beforeEach(() => seed([
    ['a', { tags: ['errands'] }],
    ['b', { tags: ['errands', 'urgent'] }],
    ['c', { tags: ['urgent'] }],
    ['d'],
  ]));

  it('filters by a single tag', async () => {
    expect(titles(await get('?tag=errands'))).toEqual(['a', 'b']);
  });

  it('requires all repeated tags', async () => {
    expect(titles(await get('?tag=errands&tag=urgent'))).toEqual(['b']);
  });

  it('normalizes tags like stored tags', async () => {
    expect(titles(await get('?tag=%20URGENT%20'))).toEqual(['b', 'c']);
  });
});

describe('priority', () => {
  beforeEach(() => seed([
    ['n', { priority: 'none' }],
    ['l', { priority: 'low' }],
    ['m', { priority: 'medium' }],
    ['h', { priority: 'high' }],
  ]));

  it('filters by one priority', async () => {
    expect(titles(await get('?priority=low'))).toEqual(['l']);
  });

  it('filters by a comma list', async () => {
    expect(titles(await get('?priority=high,medium'))).toEqual(['m', 'h']);
  });

  it('accepts none', async () => {
    expect(titles(await get('?priority=none'))).toEqual(['n']);
  });
});

describe('status', () => {
  beforeEach(() => seed([['open1'], ['done1', {}, true], ['open2']]));

  it('open returns incomplete todos', async () => {
    expect(titles(await get('?status=open'))).toEqual(['open1', 'open2']);
  });

  it('done returns completed todos', async () => {
    expect(titles(await get('?status=done'))).toEqual(['done1']);
  });

  it('all returns everything', async () => {
    expect(titles(await get('?status=all'))).toEqual(['open1', 'done1', 'open2']);
  });
});

describe('due', () => {
  const seedDue = (now) => {
    seed([
      ['past', { dueDate: '2026-03-14' }],
      ['past-done', { dueDate: '2026-03-14' }, true],
      ['yesterday', { dueDate: '2026-03-26' }],
      ['today', { dueDate: '2026-03-27' }],
      ['today-done', { dueDate: '2026-03-27' }, true],
      ['plus6', { dueDate: '2026-04-02' }],
      ['plus7', { dueDate: '2026-04-03' }],
      ['none'],
    ]);
    jest.setSystemTime(now);
  };

  it('overdue: before today and not completed', async () => {
    seedDue(at(2026, 3, 27));
    expect(titles(await get('?due=overdue'))).toEqual(['past', 'yesterday']);
  });

  it('today: due today, completed or not', async () => {
    seedDue(at(2026, 3, 27));
    expect(titles(await get('?due=today'))).toEqual(['today', 'today-done']);
  });

  it('week: today through today + 6, across a month boundary', async () => {
    seedDue(at(2026, 3, 27));
    expect(titles(await get('?due=week'))).toEqual(['today', 'today-done', 'plus6']);
  });

  it('none: no due date', async () => {
    seedDue(at(2026, 3, 27));
    expect(titles(await get('?due=none'))).toEqual(['none']);
  });

  it('uses the local date, not UTC, just before and after midnight', async () => {
    seedDue(at(2026, 3, 27, 0));
    jest.setSystemTime(new Date(2026, 2, 27, 0, 5));
    expect(titles(await get('?due=today'))).toEqual(['today', 'today-done']);
    jest.setSystemTime(new Date(2026, 2, 27, 23, 55));
    expect(titles(await get('?due=today'))).toEqual(['today', 'today-done']);
  });

  it('week rolls over the year', async () => {
    seed([
      ['dec30', { dueDate: '2026-12-30' }],
      ['dec31', { dueDate: '2026-12-31' }],
      ['jan5', { dueDate: '2027-01-05' }],
      ['jan6', { dueDate: '2027-01-06' }],
    ]);
    jest.setSystemTime(at(2026, 12, 30));
    expect(titles(await get('?due=week'))).toEqual(['dec30', 'dec31', 'jan5']);
  });
});

describe('q', () => {
  beforeEach(() => seed([['Buy milk'], ['Call MOM'], ['buy bread']]));

  it('matches a case-insensitive substring of the title', async () => {
    expect(titles(await get('?q=BUY'))).toEqual(['Buy milk', 'buy bread']);
    expect(titles(await get('?q=mom'))).toEqual(['Call MOM']);
  });

  it('an empty q matches everything', async () => {
    expect(titles(await get('?q='))).toHaveLength(3);
  });
});

describe('sort', () => {
  it('created (default) is createdAt ascending', async () => {
    seed([['first'], ['second'], ['third']]);
    expect(titles(await get('?sort=created'))).toEqual(['first', 'second', 'third']);
  });

  it('due is ascending with nulls last, ties by createdAt', async () => {
    seed([
      ['none1'],
      ['late', { dueDate: '2026-05-01' }],
      ['early', { dueDate: '2026-04-01' }],
      ['late2', { dueDate: '2026-05-01' }],
      ['none2'],
    ]);
    expect(titles(await get('?sort=due'))).toEqual(['early', 'late', 'late2', 'none1', 'none2']);
  });

  it('priority is high, medium, low, none, ties by createdAt', async () => {
    seed([
      ['n', { priority: 'none' }],
      ['l', { priority: 'low' }],
      ['h1', { priority: 'high' }],
      ['m', { priority: 'medium' }],
      ['h2', { priority: 'high' }],
    ]);
    expect(titles(await get('?sort=priority'))).toEqual(['h1', 'h2', 'm', 'l', 'n']);
  });

  it('breaks equal createdAt ties by numeric id', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(at(2026, 3, 27));
    for (let i = 1; i <= 11; i++) store.create(`t${i}`, { priority: 'high' });
    const expected = Array.from({ length: 11 }, (_, i) => `t${i + 1}`);
    expect(titles(await get())).toEqual(expected);
    expect(titles(await get('?sort=priority'))).toEqual(expected);
    expect(titles(await get('?sort=due'))).toEqual(expected);
  });
});

describe('combined params', () => {
  it('ANDs every filter and applies the sort', async () => {
    seed([
      ['match-late', { listId: '1', tags: ['work', 'q1'], priority: 'high', dueDate: '2026-03-30' }],
      ['match-early', { listId: '1', tags: ['work'], priority: 'medium', dueDate: '2026-03-28' }],
      ['wrong-list', { listId: '2', tags: ['work'], priority: 'high', dueDate: '2026-03-28' }],
      ['wrong-priority', { listId: '1', tags: ['work'], priority: 'low', dueDate: '2026-03-28' }],
      ['wrong-tag', { listId: '1', tags: ['home'], priority: 'high', dueDate: '2026-03-28' }],
      ['done', { listId: '1', tags: ['work'], priority: 'high', dueDate: '2026-03-28' }, true],
      ['too-far', { listId: '1', tags: ['work'], priority: 'high', dueDate: '2026-04-10' }],
      ['title-miss', { listId: '1', tags: ['work'], priority: 'high', dueDate: '2026-03-29' }],
    ]);
    jest.setSystemTime(at(2026, 3, 27));
    const res = await get('?listId=1&tag=work&priority=high,medium&status=open&due=week&q=MATCH-&sort=due');
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['match-early', 'match-late']);
  });

  it('ignores unknown params', async () => {
    seed([['a'], ['b']]);
    expect(titles(await get('?foo=bar&page=2'))).toEqual(['a', 'b']);
  });
});

describe('invalid values return 400', () => {
  it.each([
    ['status=closed'],
    ['status='],
    ['due=tomorrow'],
    ['due='],
    ['sort=title'],
    ['sort=Due'],
    ['priority=urgent'],
    ['priority=high,urgent'],
    ['priority=high,'],
    ['priority='],
    ['listId='],
    ['tag='],
    ['tag=a%20b'],
    ['tag=ok&tag=bad!'],
    ['tag[a]=b'],
    ['status=open&status=done'],
    ['sort=due&sort=priority'],
    ['priority=high&priority=low'],
    ['listId=1&listId=2'],
    ['due=today&due=week'],
    ['q=a&q=b'],
    ['q[a]=b'],
  ])('?%s', async (qs) => {
    const res = await get(`?${qs}`);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });
});

describe('applyQuery', () => {
  it('does not mutate the input array', () => {
    seed([['b', { priority: 'low' }], ['a', { priority: 'high' }]]);
    const todos = store.getAll();
    const snapshot = JSON.parse(JSON.stringify(todos));
    const result = applyQuery(todos, { sort: 'priority' });
    expect(result.map(t => t.title)).toEqual(['a', 'b']);
    expect(result).not.toBe(todos);
    expect(todos).toEqual(snapshot);
  });
});
