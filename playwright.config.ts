import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const baseURL = 'http://127.0.0.1:3188';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL,
    channel: existsSync('/usr/bin/google-chrome') ? 'chrome' : undefined,
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3188',
    url: baseURL,
    env: { DAYFLOW_DATA_DIR: './data/test' },
  },
});
