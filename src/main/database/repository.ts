import { addDays, addMonths, format, parseISO } from 'date-fns'
import type { Store } from './store'
import { task, openTask, type Task, type Item } from '../../shared/model'
const tables = { project: 'projects', task: 'tasks', note: 'notes', snippet: 'code_snippets' }
const day = (ms: number) => format(ms, 'yyyy-MM-dd')
export function nextOccurrence(t: Task, now: number) {
  const shift = (date: string) =>
    format(
      t.repeat === 'Monthly'
        ? addMonths(parseISO(date), 1)
        : addDays(parseISO(date), t.repeat === 'Daily' ? 1 : 7),
      'yyyy-MM-dd',
    )
  const planned = shift(t.planned || day(now))
  return task.parse({
    ...t,
    id: undefined,
    created: now,
    updated: now,
    planned,
    due: t.due ? shift(t.due) : '',
    completed: null,
    status: 'Todo',
    important: '',
    reminder: null,
    position: now,
    start: '',
    checklist: t.checklist.map((c) => ({ ...c, done: false })),
    bug: { ...t.bug, resolution: '' },
  })
}
export class Repository {
  constructor(readonly db: Store) {}
  private put(table: string, row: Record<string, unknown>) {
    const keys = Object.keys(row)
    this.db.run(
      `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${keys
        .filter((k) => k !== 'id')
        .map((k) => k + '=excluded.' + k)
        .join(',')}`,
      ...Object.values(row),
    )
  }
  history(t: Task, event: string, at: number) {
    this.db.run(
      'INSERT INTO task_activities(task,at,event,snapshot) VALUES(?,?,?,?)',
      t.id,
      at,
      event,
      JSON.stringify({ ...t, files: [], description: '', bug: { severity: t.bug.severity } }),
    )
  }
  progress(id: string, body: string, now = Date.now()) {
    this.db.db.transaction(() => {
      const t = this.db.tasks().find((t) => t.id === id)
      if (!t) throw Error('Task no longer exists')
      this.db.run('INSERT INTO task_progress_notes(task,at,body) VALUES(?,?,?)', id, now, body)
      this.db.run('UPDATE tasks SET updated=? WHERE id=?', now, id)
      this.history(t, 'Progress: ' + body, now)
    })()
  }
  purge(item: Item) {
    this.db.db.transaction(() => {
      if (
        this.db.run('DELETE FROM ' + tables[item.kind] + " WHERE id=? AND state='trash'", item.id)
          .changes
      )
        this.db.run('DELETE FROM search_index WHERE id=?', item.id)
    })()
  }
  save(items: Item[], now = Date.now()) {
    this.db.db.transaction(() => {
      const previous = new Map(
        (items.some((i) => i.kind === 'task') ? this.db.tasks() : []).map((t) => [t.id, t]),
      )
      const pending = new Map(previous)
      for (const item of items) if (item.kind === 'task') pending.set(item.id, item)
      const visiting = new Set<string>(),
        done = new Set<string>()
      function visit(id: string) {
        if (visiting.has(id)) throw Error('A task cannot depend on itself')
        if (done.has(id)) return
        visiting.add(id)
        const t = pending.get(id)
        if (t) for (const link of [...t.dependencies, ...(t.parent ? [t.parent] : [])]) visit(link)
        visiting.delete(id)
        done.add(id)
      }
      const stars = new Map<string, number>()
      for (const t of pending.values()) {
        visit(t.id)
        if (t.important && openTask(t)) {
          const count = (stars.get(t.important) ?? 0) + 1
          if (count > 3) throw Error('Choose up to three important tasks per day')
          stars.set(t.important, count)
        }
      }
      for (const item of items) this.write({ ...item, updated: now }, previous.get(item.id), now)
    })()
  }
  private write(i: Item, old: Task | undefined, now: number) {
    const db = this.db,
      { id, title, state, created, updated } = i
    const base = { id, title, state, created, updated }
    const details = (keys: string[]) =>
      JSON.stringify(
        Object.fromEntries(Object.entries(i).filter(([k]) => !(k in base) && !keys.includes(k))),
      )
    switch (i.kind) {
      case 'project':
        this.put('projects', {
          ...base,
          color: i.color,
          status: i.status,
          details: details(['status', 'color']),
        })
        break
      case 'note':
        if (i.folder) db.run('INSERT OR IGNORE INTO note_folders VALUES(?)', i.folder)
        this.put('notes', {
          ...base,
          project: i.project,
          body: i.body,
          folder: i.folder || null,
          details: details(['body', 'folder', 'project']),
        })
        break
      case 'snippet':
        this.put('code_snippets', {
          ...base,
          project: i.project,
          body: i.body,
          language: i.language,
          details: details(['body', 'language', 'project']),
        })
        break
      case 'task': {
        const { project, parent, status, type, priority, planned, due, position } = i
        i.completed = status === 'Done' ? (old?.completed ?? now) : null
        if (type === 'Bug' && i.completed && !i.bug.resolution)
          i.bug = { ...i.bug, resolution: day(i.completed) }
        const fields = {
          project,
          parent,
          status,
          type,
          priority,
          planned,
          due,
          position,
          completed: i.completed,
        }
        this.put('tasks', {
          ...base,
          ...fields,
          details: details([
            ...Object.keys(fields),
            'tags',
            'files',
            'checklist',
            'dependencies',
            'bug',
            'reminder',
            'repeat',
          ]),
        })
        for (const table of [
          'task_tags',
          'task_checklists',
          'task_dependencies',
          'attachments',
          'bug_details',
          'recurring_rules',
        ])
          db.run('DELETE FROM ' + table + ' WHERE task=?', id)
        for (const tag of new Set(i.tags)) {
          db.run('INSERT OR IGNORE INTO tags VALUES(?)', tag)
          db.run('INSERT INTO task_tags VALUES(?,?)', id, tag)
        }
        for (const c of i.checklist)
          db.run('INSERT INTO task_checklists(task,label,done) VALUES(?,?,?)', id, c.label, +c.done)
        for (const dep of new Set(i.dependencies))
          db.run('INSERT INTO task_dependencies VALUES(?,?)', id, dep)
        for (const path of i.files)
          db.run('INSERT INTO attachments VALUES(?,?,?)', crypto.randomUUID(), id, path)
        if (type === 'Bug')
          db.run('INSERT INTO bug_details VALUES(?,?,?)', id, i.bug.severity, JSON.stringify(i.bug))
        if (i.repeat !== 'None') db.run('INSERT INTO recurring_rules VALUES(?,?)', id, i.repeat)
        if (i.reminder !== old?.reminder) {
          db.run('DELETE FROM reminders WHERE task=?', id)
          if (i.reminder) db.run('INSERT INTO reminders VALUES(?,?,0)', id, i.reminder)
        }
        this.history(
          i,
          !old
            ? 'Created'
            : old.state !== i.state
              ? i.state
              : old.status !== status
                ? status
                : old.planned !== planned
                  ? 'Scheduled'
                  : 'Edited',
          now,
        )
        if (i.completed && !old?.completed && i.repeat !== 'None')
          this.write(nextOccurrence(i, now), undefined, now)
        break
      }
    }
    db.run('DELETE FROM search_index WHERE id=?', id)
    if (state === 'active')
      db.run(
        'INSERT INTO search_index(id,content) VALUES(?,?)',
        id,
        JSON.stringify(i, (k, v) => (k === 'files' ? undefined : v)).replace(/<[^>]*>/g, ' '),
      )
  }
}
