import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3179'

export default defineConfig({
  testDir: './tests',
  // the software renderer uses every core for one 3D test, so tests in parallel time each other out
  workers: 1,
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
