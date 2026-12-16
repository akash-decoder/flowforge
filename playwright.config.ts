import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const baseURL = 'http://127.0.0.1:3198'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: { baseURL, launchOptions: { executablePath: process.env.CHROME_PATH || undefined } },
  webServer: {
    command: 'npm start -- -p 3198',
    url: baseURL,
    env: {
      FLOWFORGE_DIR: mkdtempSync(join(tmpdir(), 'flowforge-e2e-')),
      FLOWFORGE_WEBHOOK_KEY: 'test-fixture-key',
    },
  },
})
