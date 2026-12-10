// Copies placeholder images and the MSW service worker into the app's public/.
// Runs from each app's `predev`/`prebuild` scripts (cwd = app dir). Shared by all three apps.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const appDir = process.cwd();
const pub = resolve(appDir, 'public');
mkdirSync(pub, { recursive: true });

cpSync(resolve(appDir, '../../packages/data/assets'), resolve(pub, 'placeholders'), {
  recursive: true,
});

const require = createRequire(resolve(appDir, 'package.json'));
const worker = resolve(dirname(require.resolve('msw/package.json')), 'lib/mockServiceWorker.js');
if (existsSync(worker)) cpSync(worker, resolve(pub, 'mockServiceWorker.js'));
else process.stderr.write('MSW worker not found. Run `npx msw init public`.\n');
process.stdout.write('Prepared public assets\n');
