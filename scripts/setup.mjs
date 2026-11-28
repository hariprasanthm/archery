// One-time (and safe to re-run) setup: installs dependencies, creates server/.env with a
// strong random JWT secret, and builds the app. Works on Windows, macOS and Linux.
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) {
  console.error(`\nArcheryVerse needs Node.js 20 or newer (you have ${process.version}). Download it from https://nodejs.org\n`);
  process.exit(1);
}

console.log('\n[1/3] Installing dependencies (first time can take a few minutes)…');
run('npm install --no-audit --no-fund');

console.log('\n[2/3] Preparing configuration…');
const envPath = path.join(root, 'server', '.env');
const examplePath = path.join(root, 'server', '.env.example');
let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : fs.readFileSync(examplePath, 'utf8');
const secret = crypto.randomBytes(48).toString('hex');
if (/^JWT_SECRET=(change-me.*)?$/m.test(env)) {
  env = env.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`);
  console.log('      Generated a new random JWT_SECRET (login signing key).');
} else {
  console.log('      Existing JWT_SECRET kept.');
}
fs.writeFileSync(envPath, env);

console.log('\n[3/3] Building the app…');
run('npm run build --workspace client');

console.log('\nSetup complete. Start ArcheryVerse with:  npm start   →  http://localhost:4000\n');
