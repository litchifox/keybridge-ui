import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command:
      'pnpm --filter @keybridge/demo preview --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173/demo/',
    reuseExistingServer: false,
  },
})
