import { addDays, format, startOfDay } from 'date-fns'
import { task, project, note, snippet } from '../../shared/model'
import { Repository } from './repository'
import type { Store } from './store'
export function seed(db: Store) {
  if (!db.demo || db.rows("SELECT 1 FROM settings WHERE key='seeded'").length) return
  const repo = new Repository(db)
  const now = Date.now(),
    date = (n: number) => format(addDays(now, n), 'yyyy-MM-dd')
  const projects = [
    'ERP Management',
    'Inventory System',
    'Sales App',
    'Internal HR',
    'Production Monitor',
  ].map((title, i) =>
    project.parse({
      title,
      color: ['#7961ef', '#159eae', '#ed9442', '#4681ee', '#db638a'][i],
      description: [
        'Core business services and reporting',
        'Stock control and warehouse synchronization',
        'Customer portal and analytics',
        'People operations',
        'Service health and alerts',
      ][i],
      start: date(-32),
      target: date(20 + i * 4),
      stack: 'TypeScript, SQL Server',
    }),
  )
  const titles = [
    'Implement authentication middleware',
    'Fix duplicate order synchronization',
    'Review sales dashboard PR',
    'Optimize inventory SQL query',
    'Update API documentation',
    'Daily team standup',
    'Investigate production API timeout',
    'Resolve stock calculation errors',
    'Review database backup strategy',
    'Deploy reporting service',
    'Prepare monthly sales report',
    'Test warehouse integration',
    'Design employee profile page',
    'Investigate Delphi connection errors',
    'Add customer search',
    'Update deployment scripts',
    'Create order validation tests',
    'Validate OAuth callback',
    'Set up staging environment',
    'Review API error handling',
  ]
  const tasks = titles.map((title, i) =>
    task.parse({
      title,
      project: projects[[0, 1, 2, 1, 0, 3, 4, 1, 0, 4, 2, 1, 3, 0, 2, 4, 1, 0, 3, 0][i]].id,
      type: [
        'Feature',
        'Bug',
        'Code Review',
        'Improvement',
        'Documentation',
        'Meeting',
        'Bug',
        'Bug',
        'Research',
        'Deployment',
      ][i % 10],
      status: [
        'In Progress',
        'Todo',
        'In Review',
        'Todo',
        'Todo',
        'Done',
        'Blocked',
        'In Progress',
        'Blocked',
        'Testing',
        'Todo',
        'Todo',
        'Backlog',
        'Done',
        'Done',
        'Done',
        'Done',
        'Done',
        'Done',
        'Done',
      ][i],
      priority: [
        'High',
        'Urgent',
        'Medium',
        'High',
        'Low',
        'Medium',
        'Urgent',
        'High',
        'Medium',
        'Medium',
      ][i % 10],
      position: i + 1,
      planned: i < 6 ? date(0) : i < 8 ? date(-1) : i < 12 ? date(i - 7) : '',
      due: i === 6 || i === 7 ? date(-1) : i < 3 ? date(0) : date(i - 2),
      tags: [['Backend', 'Inventory', 'Review', 'SQL', 'Docs'][i % 5]],
      estimate: 90,
      created: now - 604800000,
      blocker: i === 6 ? 'Waiting for production logs' : i === 8 ? 'Waiting for DBA approval' : '',
      next: i === 0 ? 'Add token refresh and session expiry tests.' : '',
      branch: i === 0 ? 'feature/auth-middleware' : '',
      ticket: 'DEV-' + (142 + i),
      checklist:
        i === 0
          ? ['Configure JWT validation', 'Add role guards', 'Test refresh flow'].map((label, j) => ({
              label,
              done: j < 2,
            }))
          : [],
    }),
  )
  db.db.transaction(() => {
    repo.save(projects, now - 604800000)
    tasks.slice(13).forEach((t, index) => {
      const offset = [-6, -5, -5, -4, -2, -2, -1][index]
      repo.save(
        [{ ...t, planned: date(offset), due: date(offset) }],
        +startOfDay(addDays(now, offset)) + 54000000,
      )
    })
    for (let age = 6; age > 0; age--) {
      const stamp = +startOfDay(addDays(now, -age)) + 36000000
      const count = [0, 3, 2, 4, 1, 3, 2][age]
      repo.save(
        tasks
          .slice(0, 5)
          .map((t, k) => ({
            ...t,
            planned: k < count ? date(-age) : '',
            due: k < [0, 1, 2, 0, 1, 0, 1][age] ? date(-age - 1) : date(0),
          })),
        stamp,
      )
    }
    repo.save(tasks.slice(0, 13), now - 1800000)
    repo.progress(tasks[0].id, 'JWT validation is complete. Role guards are in place.', now - 900000)
    for (let i = 0; i < 7; i++) {
      const end = i ? +startOfDay(addDays(now, -i)) + 17 * 3600000 : now - 900000
      const t = tasks[i],
        minutes = [222, 345, 258, 106, 72, 395, 296][i]
      db.run(
        'INSERT INTO time_entries VALUES(?,?,?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        t.id,
        t.title,
        projects.find((p) => p.id === t.project)!.title,
        end - minutes * 60000,
        end,
        'stopped',
        0,
        0,
      )
    }
    repo.save(
      [
        note.parse({
          title: 'Authentication flow',
          folder: 'Architecture',
          body: '<h2>Session handling</h2><p>Use a short-lived access token and rotate the refresh token on each use.</p>',
          project: projects[0].id,
          pinned: true,
        }),
        note.parse({
          title: 'Sprint planning notes',
          folder: 'Meetings',
          body: '<p>Prioritize order sync and warehouse tests this week.</p>',
        }),
        snippet.parse({
          title: 'Find duplicate order IDs',
          language: 'SQL',
          category: 'Database',
          body: 'SELECT order_id, COUNT(*) FROM orders GROUP BY order_id HAVING COUNT(*) > 1;',
          favorite: true,
        }),
      ],
      now - 1200000,
    )
    db.run("INSERT INTO settings VALUES('seeded','yes')")
  })()
}
