import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3179'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm exec vite dev --host 127.0.0.1 --port 3179 --strictPort',
    url: baseURL,
  },
})
