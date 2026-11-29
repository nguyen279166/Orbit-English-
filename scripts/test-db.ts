import { spawnSync } from 'node:child_process';

const mode = process.argv[2];
if (mode !== 'integration' && mode !== 'browser') throw new Error('Expected integration or browser');
const pgPort = mode === 'integration' ? '55433' : '55434';
const env = {
  ...process.env,
  ORBIT_TEST_PG_PORT: pgPort,
  DATABASE_URL: `postgresql://orbit_test:orbit_local_test@127.0.0.1:${pgPort}/orbit_test`,
  API_PORT: '14317', WEB_ORIGIN: 'http://127.0.0.1:15173',
};
function run(file: string, args: string[]) {
  const result = spawnSync(file, args, { env, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${file} failed (${result.status ?? result.error?.message})`);
}
const compose = ['compose', '-p', `orbit-${mode}-test`, '--profile', 'test'];
try {
  run('docker', [...compose, 'up', '-d', '--wait', 'test-db']);
  run(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema', 'apps/api/prisma/schema.prisma']);
  if (mode === 'integration') run(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.db.config.ts']);
  else {
    run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'apps/api/prisma/seed.ts']);
    run(process.execPath, ['node_modules/@playwright/test/cli.js', 'test']);
  }
} finally {
  run('docker', [...compose, 'down']);
}
