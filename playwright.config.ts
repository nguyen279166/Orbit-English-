import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts', workers: 1,
  use: { baseURL: 'http://127.0.0.1:15173', launchOptions: { executablePath: process.env.ORBIT_CHROME_PATH } },
  webServer: [
    { command: 'node node_modules/tsx/dist/cli.mjs apps/api/src/server.ts', url: 'http://127.0.0.1:14317/api/ready' },
    { command: 'node ../../node_modules/vite/bin/vite.js --host 127.0.0.1 --port 15173 --strictPort', cwd: './apps/web', url: 'http://127.0.0.1:15173/' },
  ],
});
