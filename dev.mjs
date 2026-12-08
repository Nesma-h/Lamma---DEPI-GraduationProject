// Runs the API (port 4000) and the React dev server (port 5173) together.
// Open http://localhost:5173 in the browser. Ctrl+C stops both.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (name, args) => {
  const p = spawn(npm, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  const tag = (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`[${name}] ${l}`));
  p.stdout.on('data', tag);
  p.stderr.on('data', tag);
  p.on('exit', (code) => { console.log(`[${name}] stopped (${code})`); process.exit(code ?? 0); });
  return p;
};

const kids = [run('api', ['--prefix', 'server', 'run', 'dev']), run('web', ['--prefix', 'client', 'run', 'dev'])];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
console.log('Lamma is starting… open http://localhost:5173');
