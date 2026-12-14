// Field validators for todos. Each validator returns the normalized value or
// throws a ValidationError, which routes map to `400 { error }`.

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}

const PRIORITIES = ['none', 'low', 'medium', 'high'];
const TAG_PATTERN = /^[a-z0-9-]+$/;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const validateTitle = (title) => {
  if (typeof title !== 'string' || !title.trim()) {
    throw new ValidationError('title is required');
  }
  return title.trim();
};

const validateListId = (listId) => {
  if (listId === null) return null;
  if (typeof listId !== 'string' || !listId) {
    throw new ValidationError('listId must be a string or null');
  }
  // Required lazily so tests (and B1) can swap the lists implementation.
  if (!require('./lists').exists(listId)) {
    throw new ValidationError('listId does not reference an existing list');
  }
  return listId;
};

const validateTag = (tag) => {
  if (typeof tag !== 'string') throw new ValidationError('tags must be strings');
  const name = tag.trim().toLowerCase();
  if (name.length < 1 || name.length > MAX_TAG_LENGTH) {
    throw new ValidationError(`tags must be 1-${MAX_TAG_LENGTH} characters`);
  }
  if (!TAG_PATTERN.test(name)) {
    throw new ValidationError('tags may only contain a-z, 0-9 and -');
  }
  return name;
};

const validateTags = (tags) => {
  if (!Array.isArray(tags)) throw new ValidationError('tags must be an array');
  const unique = [...new Set(tags.map(validateTag))];
  if (unique.length > MAX_TAGS) {
    throw new ValidationError(`at most ${MAX_TAGS} tags are allowed`);
  }
  return unique;
};

const validatePriority = (priority) => {
  if (!PRIORITIES.includes(priority)) {
    throw new ValidationError(`priority must be one of ${PRIORITIES.join(', ')}`);
  }
  return priority;
};

const isRealDate = (value) => {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
};

const validateDueDate = (dueDate) => {
  if (dueDate === null) return null;
  if (typeof dueDate !== 'string' || !isRealDate(dueDate)) {
    throw new ValidationError('dueDate must be a real date in YYYY-MM-DD format, or null');
  }
  return dueDate;
};

const FIELD_VALIDATORS = {
  title: validateTitle,
  listId: validateListId,
  tags: validateTags,
  priority: validatePriority,
  dueDate: validateDueDate,
};

// Validates every known field present in `body` (undefined counts as absent)
// and returns the normalized subset. Unknown fields are dropped.
const validateTodoFields = (body = {}) => {
  const result = {};
  for (const [field, validate] of Object.entries(FIELD_VALIDATORS)) {
    if (body[field] !== undefined) result[field] = validate(body[field]);
  }
  return result;
};

module.exports = {
  ValidationError,
  PRIORITIES,
  isRealDate,
  validateTitle,
  validateListId,
  validateTag,
  validateTags,
  validatePriority,
  validateDueDate,
  validateTodoFields,
};
