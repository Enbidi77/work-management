import {
  sqliteTable as table,
  text,
  integer,
  index,
  primaryKey,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
const id = () => text().primaryKey()
const str = () => text().notNull()
const num = () => integer().notNull()
const base = () => ({
  id: id(),
  title: str(),
  created: num(),
  updated: num(),
  state: str(),
  details: str(),
})
export const projects = table('projects', { ...base(), color: str(), status: str() })
const project = () => text().references(() => projects.id, { onDelete: 'set null' })
export const tasks = table(
  'tasks',
  {
    ...base(),
    project: project(),
    parent: text().references((): AnySQLiteColumn => tasks.id, { onDelete: 'set null' }),
    type: str(),
    status: str(),
    priority: str(),
    planned: str(),
    due: str(),
    position: num(),
    completed: integer(),
  },
  (t) => [
    index('agenda').on(t.state, t.planned, t.due),
    index('board').on(t.project, t.status, t.position),
  ],
)
const task = () =>
  text()
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' })
export const taskDependencies = table('task_dependencies', { task: task(), dependency: task() }, (t) => [
  primaryKey({ columns: [t.task, t.dependency] }),
])
export const taskChecklists = table('task_checklists', {
  id: integer().primaryKey(),
  task: task(),
  label: str(),
  done: num(),
})
export const taskActivities = table(
  'task_activities',
  {
    id: integer().primaryKey(),
    task: text().references(() => tasks.id, { onDelete: 'set null' }),
    at: num(),
    event: str(),
    snapshot: str(),
  },
  (t) => [index('history').on(t.at)],
)
export const progress = table('task_progress_notes', {
  id: integer().primaryKey(),
  task: task(),
  at: num(),
  body: str(),
})
export const tags = table('tags', { name: id() })
export const taskTags = table(
  'task_tags',
  {
    task: task(),
    tag: text()
      .notNull()
      .references(() => tags.name),
  },
  (t) => [primaryKey({ columns: [t.task, t.tag] })],
)
export const bugs = table('bug_details', { task: task().primaryKey(), severity: str(), details: str() })
export const reminders = table('reminders', { task: task().primaryKey(), at: num(), sent: num() })
export const recurring = table('recurring_rules', { task: task().primaryKey(), frequency: str() })
export const folders = table('note_folders', { name: id() })
export const notes = table('notes', {
  ...base(),
  project: project(),
  folder: text().references(() => folders.name),
  body: str(),
})
export const snippets = table('code_snippets', {
  ...base(),
  project: project(),
  language: str(),
  body: str(),
})
export const entries = table(
  'time_entries',
  {
    id: id(),
    task: text().references(() => tasks.id, { onDelete: 'set null' }),
    title: str(),
    projectName: str(),
    start: num(),
    end: integer(),
    mode: str(),
    duration: num(),
    review: num(),
  },
  (t) => [
    uniqueIndex('single_timer')
      .on(sql`(1)`)
      .where(sql`end is null`),
    index('times').on(t.start),
  ],
)
export const journals = table('daily_journals', { day: id(), body: str() })
export const reports = table('reports', { period: id(), body: str() })
export const attachments = table('attachments', { id: id(), task: task(), path: str() })
export const settings = table('settings', { key: id(), value: str() })
