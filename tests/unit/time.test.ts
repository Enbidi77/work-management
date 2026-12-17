import { expect, it } from 'vitest'
import { Store } from '../../src/main/database/store'
import { track } from '../../src/main/services/time'
import { overlap, report, range } from '../../src/shared/reports'
import { task } from '../../src/shared/model'
import { Repository } from '../../src/main/database/repository'
it('keeps one active timer and excludes pause gaps', () => {
  const db = new Store(':memory:', 'src/main/database/migrations', false)
  function timer(command: 'start' | 'pause' | 'resume' | 'stop', now: number) {
    track(db, { op: 'timer', task: null, command }, now)
  }
  timer('start', 1)
  expect(() => timer('start', 10)).toThrow()
  timer('pause', 101)
  timer('resume', 151)
  timer('stop', 251)
  expect(db.data().entries.reduce((n, e) => n + overlap(e, 0, 300), 0)).toBe(200)
  db.db.close()
})
it('uses local day boundaries and historical titles', () => {
  const db = new Store(':memory:', 'src/main/database/migrations', false)
  const repo = new Repository(db)
  const t = task.parse({ title: 'Fix payment', status: 'Done', type: 'Bug' })
  const date = '2026-12-17',
    { start, end } = range(date, 'Daily')
  repo.save([t], start)
  repo.save([{ ...t, title: 'Renamed' }], end)
  const result = report(db.data(), date, 'Daily', false)
  expect(result).toContain('Fix payment')
  expect(result).not.toContain('Renamed')
  expect(report(db.data(), date, 'Weekly', true)).toContain('Hoàn thành')
  db.db.close()
})
