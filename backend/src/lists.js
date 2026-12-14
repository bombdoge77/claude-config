// STUB (Foundation). B1 replaces this with the in-memory lists store.
// The exported API must stay the same: validation.js relies on `exists`.

const exists = () => false;
const getAll = () => [];
const create = () => null;
const update = () => null;
const remove = () => false;
const reset = () => {};

module.exports = { exists, getAll, create, update, remove, reset };
