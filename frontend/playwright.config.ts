import { defineConfig, devices } from '@playwright/test'

import {
  backendDir,
  backendEnv,
  backendPython,
  E2E_BACKEND_PORT,
  E2E_FRONTEND_PORT,
} from './e2e/env'

const baseURL = `http://localhost:${E2E_FRONTEND_PORT}`

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // Tests share one seeded database, so run them one at a time for determinism.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'on-first-retry', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec/ },
    {
      name: 'mobile',
      use: { ...devices['iPhone 13'], browserName: 'chromium' },
      testMatch: /mobile\.spec/,
    },
  ],
  // Separate ports from the dev servers (8000/5173), so a running dev stack doesn't collide.
  webServer: [
    {
      command: `"${backendPython()}" manage.py runserver 127.0.0.1:${E2E_BACKEND_PORT} --noreload`,
      cwd: backendDir,
      env: backendEnv,
      url: `http://127.0.0.1:${E2E_BACKEND_PORT}/api/health/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx vite',
      env: {
        VITE_PORT: String(E2E_FRONTEND_PORT),
        VITE_API_PROXY_TARGET: `http://127.0.0.1:${E2E_BACKEND_PORT}`,
      },
      url: baseURL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
