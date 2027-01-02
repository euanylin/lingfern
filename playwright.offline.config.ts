import { defineConfig } from '@playwright/test';
import { fixtureDist } from './scripts/fixture-paths';
export default defineConfig({
  testDir: './tests/offline', outputDir: './output/offline-test-results',
  timeout: 120_000, fullyParallel: false, workers: 1,
  use: { baseURL: 'http://127.0.0.1:8788', browserName: 'chromium', channel: process.env.CI ? undefined : 'chrome', locale: 'zh-CN', colorScheme: 'light' },
  webServer: { command: `wrangler dev --env local --local --ip 127.0.0.1 --port 8788 --assets ${fixtureDist}`, url: 'http://127.0.0.1:8788', reuseExistingServer: false, timeout: 30_000 },
});
