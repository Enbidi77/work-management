import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { eq } from 'drizzle-orm'
import * as s from './schema'
import { prefs, task, note, project, snippet, entry, type Data, type Prefs } from '../../shared/model'
export class Store {
  readonly db
  readonly orm
  constructor(
    readonly path: string,
    migrations: string,
    readonly demo: boolean,
  ) {
    const db = (this.db = new Database(path))
    this.orm = drizzle(db)
    try {
      db.pragma('journal_mode = WAL')
      db.pragma('foreign_keys = ON')
      db.pragma('trusted_schema = OFF')
      migrate(this.orm, { migrationsFolder: migrations })
      db.exec(
        'CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(id UNINDEXED, content, tokenize="unicode61 remove_diacritics 2")',
      )
    } catch (e) {
      db.close()
      throw e
    }
  }
  rows<T>(sql: string, ...params: unknown[]) {
    return this.db.prepare<unknown[], T>(sql).all(...params)
  }
  run(sql: string, ...params: unknown[]) {
    return this.db.prepare(sql).run(...params)
  }
  pref() {
    const r = this.orm.select().from(s.settings).where(eq(s.settings.key, 'preferences')).get()
    return prefs.parse(r ? JSON.parse(r.value) : { name: this.demo ? 'Alex Morgan' : 'Developer' })
  }
  setPref(p: Prefs) {
    this.orm
      .insert(s.settings)
      .values({ key: 'preferences', value: JSON.stringify(p) })
      .onConflictDoUpdate({ target: s.settings.key, set: { value: JSON.stringify(p) } })
      .run()
  }
  search(q: string) {
    const terms = q.match(/[\p{L}\p{N}]+/gu)
    return terms
      ? this.rows<{ id: string }>(
          'SELECT id FROM search_index WHERE search_index MATCH ? ORDER BY rank LIMIT 100',
          terms.map((w) => '"' + w + '"*').join(' '),
        ).map((r) => r.id)
      : []
  }
  tasks() {
    const o = this.orm
    const group = <T extends { task: string }>(a: T[]) => Object.groupBy(a, (v) => v.task)
    const links = group(o.select().from(s.taskDependencies).all()),
      checks = group(o.select().from(s.taskChecklists).all()),
      tags = group(o.select().from(s.taskTags).all()),
      files = group(o.select().from(s.attachments).all()),
      bugs = group(o.select().from(s.bugs).all()),
      reminders = group(o.select().from(s.reminders).all()),
      repeats = group(o.select().from(s.recurring).all())
    const expand = <T extends { details: string }>(row: T) => ({ ...JSON.parse(row.details), ...row })
    return o
      .select()
      .from(s.tasks)
      .orderBy(s.tasks.position)
      .all()
      .map((r) =>
        task.parse({
          ...expand(r),
          checklist: checks[r.id]?.map((v) => ({ ...v, done: !!v.done })),
          dependencies: links[r.id]?.map((v) => v.dependency),
          tags: tags[r.id]?.map((v) => v.tag),
          files: files[r.id]?.map((v) => v.path),
          bug: JSON.parse(bugs[r.id]?.[0].details ?? '{}'),
          reminder: reminders[r.id]?.[0].at,
          repeat: repeats[r.id]?.[0].frequency,
        }),
      )
  }
  data(): Data {
    const o = this.orm
    const expand = <T extends { details: string }>(row: T) => ({ ...JSON.parse(row.details), ...row })
    return {
      demo: this.demo,
      prefs: this.pref(),
      projects: o
        .select()
        .from(s.projects)
        .all()
        .map((r) => project.parse(expand(r))),
      notes: o
        .select()
        .from(s.notes)
        .all()
        .map((r) => note.parse({ ...expand(r), folder: r.folder ?? '' })),
      snippets: o
        .select()
        .from(s.snippets)
        .all()
        .map((r) => snippet.parse(expand(r))),
      tasks: this.tasks(),
      entries: o
        .select()
        .from(s.entries)
        .orderBy(s.entries.start)
        .all()
        .map((r) => entry.parse(r)),
      activities: o
        .select()
        .from(s.taskActivities)
        .orderBy(s.taskActivities.id)
        .all()
        .map((r) => ({ ...r, snapshot: JSON.parse(r.snapshot) })),
      progress: o.select().from(s.progress).all(),
      journals: Object.fromEntries(
        o
          .select()
          .from(s.journals)
          .all()
          .map((r) => [r.day, r.body]),
      ),
      reports: Object.fromEntries(
        o
          .select()
          .from(s.reports)
          .all()
          .map((r) => [r.period, r.body]),
      ),
    }
  }
}
