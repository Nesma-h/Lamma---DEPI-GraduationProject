import express from 'express';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadUser } from './auth.js';
import { AppError } from './logic.js';
import { meta } from './constants.js';
import { aiEnabled } from './ai.js';
import { ensureAdmin, seedDemoIfEmpty } from './seed.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import teamRoutes from './routes/teams.js';
import organizerRoutes from './routes/organizer.js';
import adminRoutes from './routes/admin.js';
import aiRoutes from './routes/ai.js';
import { runImport } from './importers.js';

const here = dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use('/api', loadUser);

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/meta', (req, res) => res.json({ ...meta(), ai: aiEnabled() }));
app.use('/api', authRoutes, eventRoutes, teamRoutes, organizerRoutes, adminRoutes, aiRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found', message: 'No such API route.' }));

// In production the built React app is served from the same server.
const dist = resolve(here, '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => res.sendFile(resolve(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.code, message: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'json', message: 'Invalid request body.' });
  if (String(err?.message).includes('UNIQUE constraint')) return res.status(409).json({ error: 'duplicate', message: 'That already exists.' });
  console.error(err);
  res.status(500).json({ error: 'server', message: 'Something went wrong on our side. Try again.' });
});

await ensureAdmin();
await seedDemoIfEmpty();

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`Lamma API on http://localhost:${port}`));

// Optional: refresh Devpost hackathons on a timer (hours). Off when 0 or unset.
const every = Number(process.env.IMPORT_EVERY_HOURS || 0);
if (every > 0) {
  const tick = () => runImport('devpost').then((r) => console.log('[import] devpost', r)).catch(() => {});
  setTimeout(tick, 5000);
  setInterval(tick, every * 3600e3).unref();
}
