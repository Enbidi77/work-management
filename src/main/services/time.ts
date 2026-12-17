import { type Action, type Entry, openTask } from '../../shared/model'
import { Repository } from '../database/repository'
import type { Store } from '../database/store'
import { entries } from '../database/schema'
export function track(store: Store, a: Extract<Action, { op: 'timer' | 'time' }>, now = Date.now()) {
  store.db.transaction(() => {
    const d = store.data(),
      current = d.entries.find((e) => e.mode !== 'stopped')
    function add(
      task: string | null,
      start: number,
      end: number | null,
      duration = 0,
      id = crypto.randomUUID() as string,
      old?: Entry,
    ) {
      const t = d.tasks.find((x) => x.id === task)
      const title = old?.title ?? t?.title ?? 'General work',
        projectName =
          old?.projectName ?? d.projects.find((p) => p.id === t?.project)?.title ?? 'Unassigned'
      store.orm
        .insert(entries)
        .values({
          id,
          task,
          title,
          projectName,
          start,
          end,
          mode: end === null ? 'running' : 'stopped',
          duration,
          review: 0,
        })
        .run()
    }
    if (a.op === 'time') {
      const v = a.value
      if (current?.id === v.id) throw Error('Stop the timer before correcting this entry')
      const old = d.entries.find((e) => e.id === v.id)
      store.run('DELETE FROM time_entries WHERE id=?', v.id)
      if (!a.remove) {
        if (!v.end || v.end <= v.start || v.end > now)
          throw Error('Choose a past interval with the end after the start')
        add(v.task, v.start, v.end, 0, v.id, old?.task === v.task ? old : undefined)
      }
      return
    }
    if (a.command === 'start') {
      if (current) throw Error('Stop the active timer first')
      const t = d.tasks.find((t) => t.id === a.task)
      if (t && openTask(t) && t.status !== 'In Progress')
        new Repository(store).save([{ ...t, status: 'In Progress' }], now)
      add(a.task, now, null, a.duration ?? 0)
      return
    }
    if (!current) throw Error('No active timer')
    const end = current.end ?? Math.max(current.start, now)
    if (a.command === 'resume') {
      if (current.mode !== 'paused') throw Error('Timer is already running')
      store.run("UPDATE time_entries SET mode='stopped' WHERE id=?", current.id)
      add(
        current.task,
        now,
        null,
        current.duration ? Math.max(1, current.duration - Math.floor((end - current.start) / 60000)) : 0,
        undefined,
        current,
      )
    } else {
      store.run(
        'UPDATE time_entries SET mode=?,end=? WHERE id=?',
        a.command === 'pause' ? 'paused' : 'stopped',
        end,
        current.id,
      )
    }
  })()
}
