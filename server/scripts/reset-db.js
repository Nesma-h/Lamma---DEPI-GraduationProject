// Deletes the local SQLite database so the next server start re-creates it with fresh demo data.
// Stop the server before running this.
import { existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const db = resolve(root, process.env.DB_FILE || 'data/lamma.db');
let n = 0;
for (const f of [db, `${db}-wal`, `${db}-shm`]) {
  if (existsSync(f)) { rmSync(f); n++; }
}
console.log(n ? 'Database removed. Start the server again to get fresh demo data.' : 'No database found. Nothing to reset.');
