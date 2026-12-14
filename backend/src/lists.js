// In-memory lists store. Names are unique case-insensitively; validation
// errors throw ValidationError (400) and duplicate names throw ConflictError (409).
const { ValidationError } = require('./validation');

class ConflictError extends Error {
  constructor(message = 'list name already exists') {
    super(message);
    this.name = 'ConflictError';
    this.status = 409;
  }
}

const MAX_NAME_LENGTH = 40;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const DEFAULT_COLOR = '#888888';

let lists = [];
let nextId = 1;

const copy = (list) => ({ ...list });

const validateName = (name) => {
  if (typeof name !== 'string') throw new ValidationError('name is required');
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_NAME_LENGTH) {
    throw new ValidationError(`name must be 1-${MAX_NAME_LENGTH} characters`);
  }
  return trimmed;
};

const validateColor = (color) => {
  if (typeof color !== 'string' || !COLOR_PATTERN.test(color)) {
    throw new ValidationError('color must be a hex color like #rrggbb');
  }
  return color.toLowerCase();
};

const assertUniqueName = (name, ignoreId) => {
  const lower = name.toLowerCase();
  if (lists.some(l => l.id !== ignoreId && l.name.toLowerCase() === lower)) {
    throw new ConflictError();
  }
};

const exists = (id) => lists.some(l => l.id === id);

const get = (id) => {
  const list = lists.find(l => l.id === id);
  return list ? copy(list) : null;
};

// Ordered by createdAt; ids break ties for lists created in the same millisecond.
const getAll = () => [...lists]
  .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || Number(a.id) - Number(b.id))
  .map(copy);

const create = ({ name, color } = {}) => {
  const list = {
    id: String(nextId++),
    name: validateName(name),
    color: color === undefined ? DEFAULT_COLOR : validateColor(color),
    createdAt: new Date().toISOString(),
  };
  assertUniqueName(list.name);
  lists.push(list);
  return copy(list);
};

// Partial update of { name?, color? }. Returns a copy, or null if not found.
const update = (id, { name, color } = {}) => {
  const list = lists.find(l => l.id === id);
  if (!list) return null;
  const fields = {};
  if (name !== undefined) fields.name = validateName(name);
  if (color !== undefined) fields.color = validateColor(color);
  if (Object.keys(fields).length === 0) {
    throw new ValidationError('no fields to update');
  }
  if (fields.name !== undefined) assertUniqueName(fields.name, id);
  Object.assign(list, fields);
  return copy(list);
};

const remove = (id) => {
  const idx = lists.findIndex(l => l.id === id);
  if (idx === -1) return false;
  lists.splice(idx, 1);
  return true;
};

const reset = () => { lists = []; nextId = 1; };

module.exports = {
  ConflictError, DEFAULT_COLOR, exists, get, getAll, create, update, remove, reset,
};
