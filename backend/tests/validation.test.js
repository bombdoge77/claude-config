const lists = require('../src/lists');
const v = require('../src/validation');

afterEach(() => jest.restoreAllMocks());

const expectInvalid = (fn) => expect(fn).toThrow(v.ValidationError);

describe('validateTitle', () => {
  test('trims', () => expect(v.validateTitle('  hi ')).toBe('hi'));
  test.each([undefined, null, '', '   ', 42])('rejects %p', (t) => expectInvalid(() => v.validateTitle(t)));
});

describe('validateListId', () => {
  test('accepts null', () => expect(v.validateListId(null)).toBeNull());

  test('accepts an existing list id', () => {
    jest.spyOn(lists, 'exists').mockReturnValue(true);
    expect(v.validateListId('1')).toBe('1');
    expect(lists.exists).toHaveBeenCalledWith('1');
  });

  test('rejects an unknown list id', () => expectInvalid(() => v.validateListId('1')));
  test.each([1, '', {}, []])('rejects non-string %p', (id) => expectInvalid(() => v.validateListId(id)));
});

describe('validateTags', () => {
  test('lowercases, trims and dedupes', () => {
    expect(v.validateTags([' Errands ', 'errands', 'HOME', 'a-1'])).toEqual(['errands', 'home', 'a-1']);
  });

  test('accepts an empty array', () => expect(v.validateTags([])).toEqual([]));

  test('accepts 10 tags and 30-char tags', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`);
    expect(v.validateTags(ten)).toHaveLength(10);
    expect(v.validateTags(['a'.repeat(30)])).toEqual(['a'.repeat(30)]);
  });

  test('counts the limit after deduplication', () => {
    const tags = [...Array.from({ length: 10 }, (_, i) => `t${i}`), 'T0'];
    expect(v.validateTags(tags)).toHaveLength(10);
  });

  test.each([
    ['not an array', 'errands'],
    ['non-string', [1]],
    ['empty', ['  ']],
    ['too long', ['a'.repeat(31)]],
    ['bad chars', ['hello world']],
    ['underscore', ['a_b']],
    ['too many', Array.from({ length: 11 }, (_, i) => `t${i}`)],
  ])('rejects %s', (_, tags) => expectInvalid(() => v.validateTags(tags)));
});

describe('validatePriority', () => {
  test.each(['none', 'low', 'medium', 'high'])('accepts %s', (p) => expect(v.validatePriority(p)).toBe(p));
  test.each(['urgent', 'HIGH', '', null, 1])('rejects %p', (p) => expectInvalid(() => v.validatePriority(p)));
});

describe('validateDueDate', () => {
  test('accepts null', () => expect(v.validateDueDate(null)).toBeNull());
  test.each(['2026-03-27', '2024-02-29', '2026-12-31'])('accepts %s', (d) => expect(v.validateDueDate(d)).toBe(d));
  test.each([
    '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-3-27',
    '2026-03-27T10:00:00Z', 'tomorrow', '', 20260327,
  ])('rejects %p', (d) => expectInvalid(() => v.validateDueDate(d)));
});

describe('validateTodoFields', () => {
  test('returns only known, present fields, normalized', () => {
    expect(v.validateTodoFields({ title: ' a ', tags: ['B'], extra: 1, priority: undefined }))
      .toEqual({ title: 'a', tags: ['b'] });
  });

  test('returns an empty object for an empty body', () => {
    expect(v.validateTodoFields({})).toEqual({});
  });

  test('throws on the first invalid field', () => {
    expectInvalid(() => v.validateTodoFields({ title: 'ok', priority: 'nope' }));
  });
});
