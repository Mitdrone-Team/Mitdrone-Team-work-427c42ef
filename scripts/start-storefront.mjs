import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const next = resolve(root, 'node_modules/next/dist/bin/next');
const port = process.env.PORT ?? '3000';

const servers = [
  ['vendor-dashboard', '127.0.0.1', '3001'],
  ['marketplace-web', '0.0.0.0', port],
].map(([app, hostname, port]) =>
  spawn(process.execPath, [next, 'start', '--hostname', hostname, '--port', port], {
    cwd: resolve(root, 'apps', app),
    stdio: 'inherit',
  }),
);

let stopping = false;
function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const server of servers) server.kill('SIGTERM');
}

for (const server of servers) {
  server.on('error', (error) => {
    console.error('Could not start the frontend server.', error);
    stop(1);
  });
  server.on('exit', (code) => stop(code || 1));
}

process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
