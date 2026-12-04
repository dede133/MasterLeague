import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const database =
  process.argv[2] === 'test'
    ? await (await import('../tests/e2e/database.ts')).prepareBrowserDatabase()
    : null;
try {
  const result = spawnSync(
    process.execPath,
    [require.resolve('@playwright/test/cli'), ...process.argv.slice(2)],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH ?? '0',
        ...(database ? { DATABASE_URL: database.url } : {}),
      },
    },
  );
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
} finally {
  if (database) await database.cleanup();
}
