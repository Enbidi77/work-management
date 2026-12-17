import { test, expect, _electron, type ElectronApplication, type Page } from '@playwright/test'
import { existsSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
let app: ElectronApplication, w: Page, home: string
const errors: string[] = []
async function launch() {
  app = await _electron.launch({ args: ['.'], env: { ...process.env, DEVDESK_TEST_DIR: home } })
  w = await app.firstWindow()
  w.on('pageerror', (e) => errors.push(e.message))
  await expect(w.locator('.today-head')).toBeVisible()
}
test.beforeEach(async () => {
  errors.length = 0
  home = mkdtempSync(join(tmpdir(), 'devdesk-e2e-'))
  await launch()
})
test.afterEach(async () => {
  await app.close()
  rmSync(home, { recursive: true, force: true, maxRetries: 4 })
  expect(errors).toEqual([])
})
const nav = (page: string) => w.locator('nav').getByTitle(page, { exact: true }).click()
const button = (name: string) => w.getByRole('button', { name, exact: true })
test('creates, searches, times, restarts, archives and restores', async () => {
  await nav('Settings')
  await button('Open personal workspace').click()
  await expect(w.locator('.profile')).toContainText('Personal workspace')
  await w.keyboard.press('Control+n')
  await w.getByLabel('Title', { exact: true }).fill('Parser regression')
  await w.getByLabel('Planned date').fill('2026-12-17')
  await w.getByLabel('Deadline').fill('2026-12-21')
  await button('Create task').click()
  await nav('Inbox')
  await expect(w.getByText('Parser regression', { exact: true })).toBeVisible()
  await w.keyboard.press('Control+k')
  await w.getByPlaceholder('Search workspace or run a command…').fill('Start timer · Parser')
  await w.keyboard.press('Enter')
  await expect(w.locator('.activeclock span')).toBeVisible()
  await app.close()
  await launch()
  await expect(w.locator('.activeclock span')).toBeVisible()
  await w.keyboard.press('Escape')
  await nav('Time Tracking')
  await expect(button('Pause')).toBeVisible()
  await button('Pause').click()
  await button('Resume').click()
  await button('Stop').click()
  await nav('All Tasks')
  await w.getByTitle('Task menu').click()
  await button('Archive').click()
  await nav('Archive')
  await button('Restore').click()
  await nav('Inbox')
  await expect(w.getByText('Parser regression', { exact: true })).toBeVisible()
})
test('switches views, saves a technical note, and uses quick capture', async () => {
  for (const page of [
    'Today',
    'Upcoming',
    'Projects',
    'Bugs',
    'Code Snippets',
    'Kanban',
    'Calendar',
    'Daily Journal',
    'Reports',
    'Trash',
    'Technical Notes',
  ]) {
    await nav(page)
    await expect(w.locator('main')).not.toBeEmpty()
    await expect(w.locator('header strong')).toHaveText(page)
  }
  await button('New note').click()
  await w.getByLabel('Title', { exact: true }).fill('SQL migration')
  await w.locator('.ProseMirror').fill('Prepare rollback')
  await button('Create note').click()
  await expect(button('SQL migration')).toBeVisible()
  await nav('Settings')
  const wait = app.waitForEvent('window')
  await button('Quick capture').click()
  const quick = await wait
  await quick.getByPlaceholder('Add a task to Inbox…').fill('Check pipeline')
  const closed = quick.waitForEvent('close')
  await quick.keyboard.down('Enter')
  await closed
  await nav('Inbox')
  await expect(w.getByText('Check pipeline', { exact: true })).toBeVisible()
})
test('moves a bug through the board and retains both scheduling fields', async () => {
  await nav('Bugs')
  await button('Add bug').click()
  await w.getByLabel('Title', { exact: true }).fill('Offline payment error')
  await w.getByLabel('Severity').selectOption('Critical')
  await w.getByLabel('Steps to reproduce').fill('Disconnect the network')
  await w.getByLabel('Deadline').fill('2027-06-20')
  await w.getByLabel('Planned date').fill('2027-06-14')
  await button('Create task').click()
  await expect(button('Offline payment error')).toBeVisible()
  await nav('Kanban')
  const card = w.locator('.boardcard').filter({ hasText: 'Offline payment error' })
  await card.locator('select').selectOption('Testing')
  await expect(card.locator('select')).toHaveValue('Testing')
  await w.reload()
  await expect(card.locator('select')).toHaveValue('Testing')
  await card.getByText('Offline payment error').click()
  await expect(w.getByLabel('Severity')).toHaveValue('Critical')
  await expect(w.getByLabel('Steps to reproduce')).toHaveValue('Disconnect the network')
  await expect(w.getByLabel('Deadline')).toHaveValue('2027-06-20')
  await expect(w.getByLabel('Planned date')).toHaveValue('2027-06-14')
  await w.keyboard.press('Escape')
  await expect(w.getByRole('dialog')).toHaveCount(0)
})
test('exports a saved report to Markdown, CSV and a real PDF', async () => {
  await nav('Reports')
  await w.getByLabel('Draft').fill('Daily Work Report\nCompleted\n- Validate purchase totals')
  await button('Save report').click()
  await nav('Dashboard')
  await nav('Reports')
  await expect(w.getByLabel('Draft')).toHaveValue(/Validate purchase totals/)
  for (const format of ['md', 'csv', 'pdf']) {
    const target = join(home, 'test.' + format)
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath })
    }, target)
    await button('Export ' + format.toUpperCase()).click()
    await expect
      .poll(() => (existsSync(target) ? readFileSync(target).toString('utf8').slice(0, 200) : ''))
      .toContain(format === 'pdf' ? '%PDF' : 'Validate purchase totals')
  }
})
test('keeps Quick Add drafts, saves the inspector, and exits focus mode', async () => {
  await w.keyboard.press('Control+Shift+Space')
  const title = w.getByPlaceholder('What needs doing?')
  await title.fill('Review daily build')
  await w.keyboard.press('Escape')
  await w.keyboard.press('Control+Shift+Space')
  await expect(title).toHaveValue('Review daily build')
  await title.press('Enter')
  await button('Review daily build').click()
  await w.getByPlaceholder('What comes next?').fill('Inspect build logs')
  await w.getByTitle('Focus mode', { exact: true }).click()
  await expect(w.locator('aside')).toHaveCount(0)
  await button('Exit focus').click()
  await w.getByTitle('Close inspector').click()
  await expect(w.locator('.inspection')).toHaveCount(0)
  await w.reload()
  await button('Review daily build').click()
  await expect(w.getByPlaceholder('What comes next?')).toHaveValue('Inspect build logs')
})
