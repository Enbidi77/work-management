import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 75000,
  expect: { timeout: 8000 },
  reporter: 'list',
})
