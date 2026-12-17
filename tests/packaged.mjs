// Run after pnpm build:win on an interactive Windows desktop.
import { _electron } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const profile = mkdtempSync(join(tmpdir(), 'devdesk-packaged-'))
const executablePath = resolve('release/win-unpacked/DevDesk.exe')
const app = await _electron.launch({ executablePath, args: ['--user-data-dir=' + profile] })
try {
  const page = await app.firstWindow()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  assert.equal(await app.evaluate(({ app }) => app.isPackaged), true)
  assert.equal(await app.evaluate(({ app }) => app.getPath('userData')), profile)
  await page.locator('.today-head').waitFor()
  const input = page.locator('.quick input')
  const title = 'Packaged SQLite write'
  await input.fill(title)
  await input.press('Enter')
  await page.getByText(title, { exact: true }).waitFor()
  await page.reload()
  await page.getByText(title, { exact: true }).waitFor()
  assert.ok(existsSync(join(profile, 'demo.sqlite')))
  await page.setViewportSize({ width: 960, height: 680 })
  await page.locator('nav').getByTitle('Settings', { exact: true }).click()
  await page.getByLabel('Appearance').selectOption('Dark')
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await page.locator('html.dark').waitFor()
  await page.reload()
  await page.locator('html.dark').waitFor()
  assert.deepEqual(errors, [])
  console.log('Packaged DevDesk verified in an isolated profile.')
} finally {
  await app.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 4 })
}