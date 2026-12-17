import { expect, it, afterEach } from 'vitest'
import { Store } from '../../src/main/database/store'
import { Repository } from '../../src/main/database/repository'
import { note, task } from '../../src/shared/model'
const db = new Store(':memory:', 'src/main/database/migrations', false)
const repo = new Repository(db)
afterEach(() => db.run('DELETE FROM tasks'))
it('indexes notes and removes archived notes from search', () => {
  const n = note.parse({ title: 'Schema', body: '<p>rollback strategy</p>' })
  repo.save([n])
  expect(db.search('roll')).toContain(n.id)
  repo.save([{ ...n, state: 'archive' }])
  expect(db.search('roll')).toEqual([])
})
it('rolls back circular dependencies', () => {
  const t = task.parse({ title: 'Blocked' })
  expect(() => repo.save([{ ...t, dependencies: [t.id] }])).toThrow()
  expect(db.data().tasks).toHaveLength(0)
})
it('keeps bug data, deadline and historical snapshots on reschedule', () => {
  const t = task.parse({
    title: 'Sync',
    type: 'Bug',
    bug: { steps: 'Click twice' },
    due: '2026-12-20',
    planned: '2026-12-17',
  })
  repo.save([t])
  repo.save([{ ...t, title: 'Sync again', planned: '2026-12-21' }])
  expect(db.data().tasks[0]).toMatchObject({ due: t.due, bug: t.bug })
  expect(db.data().activities[0].snapshot.title).toBe('Sync')
})
it('creates exactly one successor on completion with an independent deadline', () => {
  const t = task.parse({
    title: 'Rotation',
    repeat: 'Weekly',
    planned: '2026-12-18',
    due: '2026-12-21',
    checklist: [{ label: 'Handover', done: true }],
  })
  repo.save([t])
  repo.save([{ ...t, status: 'Done' }])
  repo.save([{ ...t, status: 'Done', title: 'Reviewed' }])
  const next = db.tasks().filter((x) => x.status === 'Todo')
  expect(next).toHaveLength(1)
  expect(next[0]).toMatchObject({
    planned: '2026-12-25',
    due: '2026-12-28',
    checklist: [{ label: 'Handover', done: false }],
  })
})
it('rejects four daily priorities atomically', () => {
  const items = Array.from({ length: 4 }, (_, i) =>
    task.parse({ title: 'Priority ' + i, important: '2026-12-17' }),
  )
  expect(() => repo.save(items)).toThrow(/three/)
  expect(db.tasks()).toHaveLength(0)
  repo.save(items.slice(0, 3))
  expect(db.tasks()).toHaveLength(3)
})
