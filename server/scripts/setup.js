// Creates server/.env on first run with random secrets, so the app works right away.
// Leaves an existing .env untouched.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(root, '.env');
const examplePath = resolve(root, '.env.example');

if (existsSync(envPath)) {
  console.log('server/.env already exists. Nothing to do.');
  process.exit(0);
}

const pw = () => randomBytes(9).toString('base64url');
const values = {
  JWT_SECRET: randomBytes(48).toString('base64url'),
  ADMIN_EMAIL: 'admin@lamma.local',
  ADMIN_PASSWORD: pw(),
  DEMO_ORGANIZER_EMAIL: 'organizer@lamma.local',
  DEMO_ORGANIZER_PASSWORD: pw(),
};

const out = readFileSync(examplePath, 'utf8').split(/\r?\n/).map((line) => {
  const k = line.slice(0, line.indexOf('='));
  return values[k] !== undefined ? `${k}=${values[k]}` : line;
}).join('\n');
writeFileSync(envPath, out);

console.log('\nCreated server/.env with fresh passwords. Sign in with:');
console.log(`  Admin:     ${values.ADMIN_EMAIL}  /  ${values.ADMIN_PASSWORD}`);
console.log(`  Organizer: ${values.DEMO_ORGANIZER_EMAIL}  /  ${values.DEMO_ORGANIZER_PASSWORD}`);
console.log('You can always find them again in server/.env\n');
