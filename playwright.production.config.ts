import { defineConfig } from '@playwright/test';
import development from './playwright.config';

/** Same tests and isolated database, against the already-built SSR application. */
export default defineConfig({
  ...development,
  workers: 2,
  webServer: {
    ...development.webServer,
    command:
      'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3107',
    url: 'http://127.0.0.1:3107',
    reuseExistingServer: false,
  },
});
