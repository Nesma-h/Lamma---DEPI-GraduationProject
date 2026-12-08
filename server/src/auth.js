import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { get, json } from './db.js';

let SECRET = process.env.JWT_SECRET;
if (!SECRET || SECRET.length < 24) {
  SECRET = randomBytes(32).toString('hex');
  console.warn('[auth] JWT_SECRET is missing or short: using a temporary one, so everyone is signed out when the server restarts. Set JWT_SECRET in server/.env.');
}

const COOKIE = 'lamma_session';
const MAX_AGE = 1000 * 60 * 60 * 24 * 14; // 14 days
const secure = process.env.NODE_ENV === 'production';

export const hashPassword = (pw) => bcrypt.hash(pw, 11);
export const checkPassword = (pw, hash) => bcrypt.compare(pw, hash);

export function setSession(res, user) {
  const token = jwt.sign({ sub: user.id }, SECRET, { expiresIn: '14d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, maxAge: MAX_AGE, path: '/' });
}
export function clearSession(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, email: u.email, role: u.role, org_name: u.org_name,
    city: u.city, area: u.area, interests: json(u.interests), bio: u.bio, created_at: u.created_at,
  };
}

// Attaches req.user when a valid session cookie is present. Never rejects.
export function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    try {
      const { sub } = jwt.verify(token, SECRET);
      req.user = get('SELECT * FROM users WHERE id = ?', sub) || null;
    } catch { req.user = null; }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth', message: 'Sign in first.' });
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'auth', message: 'Sign in first.' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden', message: 'You do not have access to this.' });
  next();
};

// Very small in-memory limiter for sign-in and AI endpoints.
export function limiter({ windowMs, max }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const t = Date.now();
    const arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'rate', message: 'Too many attempts. Wait a minute and try again.' });
    arr.push(t);
    hits.set(key, arr);
    next();
  };
}
