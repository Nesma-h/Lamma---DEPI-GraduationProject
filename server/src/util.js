import { fail } from './logic.js';

// Wraps a handler so thrown errors (sync or async) reach the error middleware.
export const h = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res, next);
    if (out && typeof out.catch === 'function') out.catch(next);
  } catch (e) { next(e); }
};

export function str(v, { max = 500, min = 0, name = 'field', required = false } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') fail(400, 'invalid', `${name} must be text.`);
  v = v.trim();
  if (required && !v) fail(400, 'invalid', `${name} is required.`);
  if (v && v.length < min) fail(400, 'invalid', `${name} is too short.`);
  if (v.length > max) fail(400, 'invalid', `${name} is too long.`);
  return v;
}

export function int(v, { min = -Infinity, max = Infinity, name = 'number', fallback } = {}) {
  if ((v === undefined || v === null || v === '') && fallback !== undefined) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, 'invalid', `${name} must be a whole number between ${min} and ${max}.`);
  return n;
}

export function oneOf(v, list, name = 'value') {
  if (!list.includes(v)) fail(400, 'invalid', `${name} is not valid.`);
  return v;
}

export function list(v, allowed, { max = 20, name = 'list' } = {}) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) fail(400, 'invalid', `${name} must be a list.`);
  const out = [...new Set(v.map(String))].filter((x) => !allowed || allowed.includes(x));
  return out.slice(0, max);
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

export function isoDate(v, name = 'date') {
  const d = new Date(v);
  if (!v || Number.isNaN(d.getTime())) fail(400, 'invalid', `${name} is not a valid date.`);
  return d.toISOString();
}
