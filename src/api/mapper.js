/**
 * Wire-format key mappers between Python backend (`snake_case`) and React frontend (`camelCase`).
 * Preserves primitives, Dates, null, and undefined; recursively transforms plain objects and arrays.
 */

const isPlainObject = (val) =>
  val !== null &&
  typeof val === 'object' &&
  !Array.isArray(val) &&
  Object.getPrototypeOf(val) === Object.prototype;

export function toCamelKey(key) {
  return key.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

export function toSnakeKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toLowerCase();
}

export function snakeToCamel(value) {
  if (Array.isArray(value)) return value.map(snakeToCamel);
  if (!isPlainObject(value)) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[toCamelKey(k)] = snakeToCamel(v);
  }
  return out;
}

export function camelToSnake(value) {
  if (Array.isArray(value)) return value.map(camelToSnake);
  if (!isPlainObject(value)) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[toSnakeKey(k)] = camelToSnake(v);
  }
  return out;
}
