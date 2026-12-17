import { RichText } from './RichText'
import { Code } from './Library'
import { useEffect, useState, useRef } from 'react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import {
  record,
  priorities,
  statuses,
  types,
  languages,
  type Item,
  elapsed,
} from '../../../shared/model'
import { active, day, useUI, useData, save, run } from '@/lib/state'
import { Modal, edit, newTask, ProjectSelect, Options, duration } from '@/components/common'
import { Button } from '@/components/ui/button'
export function Details({ item }: { item: Item }) {
  const d = useData(),
    { set } = useUI(),
    [i, update] = useState(item)
  const [progress, note] = useState(''),
    [check, add] = useState('')
  const isNew = useRef(
    ![...d.tasks, ...d.projects, ...d.notes, ...d.snippets].some((x) => x.id === i.id),
  ).current
  const {
    watch,
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<{ title: string }>({
    defaultValues: { title: isNew && i.title.startsWith('New ') ? '' : i.title },
  })
  const title = watch('title'),
    dirty = useRef(false)
  const pending = useRef<Item | undefined>(undefined)
  useEffect(() => {
    if (i.kind !== 'note' || !title.trim() || !dirty.current) return
    const next = { ...i, title }
    pending.current = next
    const timer = setTimeout(() => {
      if (pending.current === next) {
        pending.current = undefined
        void save(next)
      }
    }, 700)
    return () => clearTimeout(timer)
  }, [i, title])
  useEffect(
    () => () => {
      if (pending.current) void save(pending.current)
    },
    [],
  )
  const close = () => set({ edit: undefined })
  const patch = (values: object) => {
    dirty.current = true
    update((prev) => ({ ...prev, ...values }))
  }
  const field = (key: string, label: string, type = 'text', obj: object = i, change = patch) => {
    const props = {
      value: String(Reflect.get(obj, key) ?? ''),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change({ [key]: type === 'number' ? Number(e.target.value) : e.target.value }),
    }
    return (
      <label key={key}>
        {label}
        {type === 'area' ? <textarea {...props} /> : <input type={type} {...props} />}
      </label>
    )
  }
  const select = (key: string, label: string, values: readonly string[]) => (
    <label>
      {label}
      <Options values={values} value={Reflect.get(i, key)} onChange={(s) => patch({ [key]: s })} />
    </label>
  )
  const projectField = i.kind !== 'project' && (
    <label>
      Project
      <ProjectSelect value={i.project} onChange={(s) => patch({ project: s || null })} />
    </label>
  )
  const tags = i.kind !== 'project' && (
    <label>
      Tags
      <input
        placeholder="Comma separated"
        defaultValue={i.tags.join(', ')}
        onChange={(e) =>
          patch({
            tags: e.target.value
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
          })
        }
      />
    </label>
  )
  async function commit() {
    const result = record.safeParse({ ...i, title: getValues('title') })
    if (!result.success) {
      toast.error(result.error.issues[0].path.join('.') + ' · ' + result.error.issues[0].message)
      return false
    }
    pending.current = undefined
    if (!(await save(result.data))) return false
    if (
      progress.trim() &&
      i.kind === 'task' &&
      !(await run({ op: 'progress', id: i.id, body: progress }))
    )
      return false
    return true
  }
  return (
    <Modal drawer close={close}>
      <form
        className="details"
        onSubmit={handleSubmit(async () => {
          if (await commit()) close()
        })}
      >
        <h6>
          {isNew ? 'Create' : 'Edit'} {i.kind} · {i.id.slice(0, 8)}
        </h6>
        <input
          className="titlefield"
          autoFocus
          placeholder={item.title}
          aria-label="Title"
          {...register('title', {
            required: true,
            maxLength: 300,
            onChange: () => {
              dirty.current = true
            },
          })}
        />
        {errors.title && <small className="red">Enter a title with up to 300 characters</small>}
        {i.kind === 'note' && (
          <>
            <div className="fields">
              {projectField}
              {field('folder', 'Folder')}
              {tags}
              <label>
                Pin note
                <input
                  type="checkbox"
                  checked={i.pinned}
                  onChange={(e) => patch({ pinned: e.target.checked })}
                />
              </label>
            </div>
            <small>Notes save automatically once titled</small>
            <RichText body={i.body} change={(body) => patch({ body })} />
            <label>
              Related tasks and notes
              <select
                multiple
                value={i.related}
                onChange={(e) =>
                  patch({ related: Array.from(e.target.selectedOptions, (v) => v.value) })
                }
              >
                {[...active(d.tasks), ...active(d.notes)]
                  .filter((v) => v.id !== i.id)
                  .map((v) => (
                    <option value={v.id} key={v.id}>
                      {v.title}
                    </option>
                  ))}
              </select>
            </label>
            {[...d.tasks, ...d.notes]
              .filter((v) => i.related.includes(v.id))
              .map((v) => (
                <button type="button" className="link" key={v.id} onClick={() => edit(v)}>
                  {v.title}
                </button>
              ))}
          </>
        )}
        {i.kind === 'snippet' && (
          <>
            <div className="fields">
              {projectField}
              {select('language', 'Language', languages)}
              {field('category', 'Category')}
              {tags}
            </div>
            {field('description', 'Description')}
            {field('body', 'Source code', 'area')}
            <Code i={i} />
            <label>
              Favorite
              <input
                type="checkbox"
                checked={i.favorite}
                onChange={(e) => patch({ favorite: e.target.checked })}
              />
            </label>
          </>
        )}
        {i.kind === 'project' && (
          <>
            <div className="fields">
              {field('color', 'Color', 'color')}
              {field('icon', 'Icon or emoji')}
              {select('status', 'Status', ['Active', 'On hold', 'Completed'])}
              {field('stack', 'Technology stack')}
              {field('start', 'Start', 'date')}
              {field('target', 'Target', 'date')}
            </div>
            {field('description', 'Description', 'area')}
            {field('repo', 'Repository URL', 'url')}
            {field('links', 'Documentation links', 'area')}
            <label>
              Local source directory
              <button
                type="button"
                className="outline-btn p-2"
                onClick={async () =>
                  patch({ directory: (await window.desk.pick('directory')) || i.directory })
                }
              >
                {i.directory || 'Choose folder'}
              </button>
            </label>
          </>
        )}
        {i.kind === 'task' && (
          <>
            <div className="fields">
              {projectField}
              {select('type', 'Type', types)}
              {select('status', 'Status', statuses)}
              {select('priority', 'Priority', priorities)}
              {field('planned', 'Planned date', 'date')}
              {field('due', 'Deadline', 'date')}
              {field('dueTime', 'Due time', 'time')}
              {field('start', 'Start date', 'date')}
              {field('estimate', 'Estimate (minutes)', 'number')}
              {tags}
              {select('repeat', 'Repeat on completion', ['None', 'Daily', 'Weekly', 'Monthly'])}
              <label>
                Reminder
                <input
                  type="datetime-local"
                  value={i.reminder ? format(i.reminder, "yyyy-MM-dd'T'HH:mm") : ''}
                  onChange={(e) =>
                    patch({ reminder: e.target.value ? +new Date(e.target.value) : null })
                  }
                />
              </label>
              <label>
                Tracked time
                <strong>
                  {duration(
                    d.entries
                      .filter((e) => e.task === i.id)
                      .reduce((n, e) => n + elapsed(e, Date.now()), 0),
                  )}
                </strong>
              </label>
            </div>
            {i.type === 'Bug' && (
              <section className="stack">
                <h3>Bug · {i.ticket || i.id.slice(0, 8)}</h3>
                <label>
                  Severity
                  <Options
                    values={['Critical', 'Major', 'Minor', 'Trivial']}
                    value={i.bug.severity}
                    onChange={(severity) => patch({ bug: { ...i.bug, severity } })}
                  />
                </label>
                {Object.entries({
                  environment: 'Environment',
                  version: 'Application version',
                  steps: 'Steps to reproduce',
                  expected: 'Expected behavior',
                  actual: 'Actual behavior',
                  error: 'Error message',
                  stack: 'Stack trace',
                  root: 'Root cause',
                  solution: 'Solution',
                  resolution: 'Resolution date',
                }).map(([k, v]) =>
                  field(
                    k,
                    v,
                    k === 'resolution'
                      ? 'date'
                      : ['steps', 'stack', 'solution'].includes(k)
                        ? 'area'
                        : 'text',
                    i.bug,
                    (x) => patch({ bug: { ...i.bug, ...x } }),
                  ),
                )}
                <button
                  type="button"
                  className="link"
                  onClick={async () => {
                    try {
                      const f = await window.desk.pick('image')
                      if (f) patch({ files: [...i.files, f] })
                    } catch (e) {
                      toast.error(String(e))
                    }
                  }}
                >
                  Attach screenshot
                </button>
                {i.files
                  .filter((f) => f.startsWith('data:image/'))
                  .map((f, j) => (
                    <img key={j} src={f} alt="Bug screenshot" />
                  ))}
              </section>
            )}
            <label>Description</label>
            <RichText body={i.description} change={(description) => patch({ description })} />
            {i.urls
              .split(/\s+/)
              .filter((v) => /^https?:\/\//i.test(v))
              .map((href, j) => (
                <button
                  key={j}
                  type="button"
                  className="link truncate"
                  onClick={() => run({ op: 'url', href })}
                >
                  {href}
                </button>
              ))}
            {field('next', 'Next action')}
            {field('blocker', 'Blocker reason')}
            {!isNew && (
              <button
                type="button"
                className="link"
                onClick={async () => {
                  if ((await commit()) && (await run({ op: 'timer', command: 'start', task: i.id })))
                    close()
                }}
              >
                Save and start timer
              </button>
            )}
            <label>
              Progress note
              <textarea value={progress} onChange={(e) => note(e.target.value)} />
            </label>
            {d.progress
              .filter((n) => n.task === i.id)
              .reverse()
              .map((n) => (
                <p key={n.at}>
                  {n.body} <small>{format(n.at, 'PP p')}</small>
                </p>
              ))}
            <details>
              <summary>Checklist & subtasks ({i.checklist.length})</summary>
              {i.checklist.map((c, j) => (
                <div className="row" key={j}>
                  <input
                    type="checkbox"
                    checked={c.done}
                    onChange={() =>
                      patch({
                        checklist: i.checklist.map((v, k) => (k === j ? { ...v, done: !v.done } : v)),
                      })
                    }
                  />
                  <span className="grow">{c.label}</span>
                  <button
                    type="button"
                    onClick={() => patch({ checklist: i.checklist.filter((_, k) => k !== j) })}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="row">
                <input
                  value={check}
                  onChange={(e) => add(e.target.value)}
                  placeholder="Checklist item"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (check.trim()) {
                      patch({ checklist: [...i.checklist, { done: false, label: check }] })
                      add('')
                    }
                  }}
                >
                  Add
                </button>
              </div>
              {active(d.tasks)
                .filter((t) => t.parent === i.id)
                .map((t) => (
                  <button type="button" key={t.id} onClick={() => edit(t)}>
                    {t.title}
                  </button>
                ))}
              <button
                className="link"
                type="button"
                onClick={async () => {
                  if (await commit()) edit(newTask({ parent: i.id, project: i.project }))
                }}
              >
                + Add subtask
              </button>
              <label>
                Parent task
                <select
                  value={i.parent ?? ''}
                  onChange={(e) => patch({ parent: e.target.value || null })}
                >
                  <option value="">None</option>
                  {active(d.tasks)
                    .filter((t) => t.id !== i.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Dependencies
                <select
                  multiple
                  value={i.dependencies}
                  onChange={(e) =>
                    patch({ dependencies: Array.from(e.target.selectedOptions, (x) => x.value) })
                  }
                >
                  {active(d.tasks)
                    .filter((t) => t.id !== i.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </label>
            </details>
            <details>
              <summary>Development & references</summary>
              {field('ticket', 'Issue or ticket')}
              {field('branch', 'Git branch')}
              {field('commits', 'Commit references')}
              {field('urls', 'Related URLs', 'area')}
              {i.files.map((f, j) => (
                <button
                  type="button"
                  key={j}
                  onClick={() => patch({ files: i.files.filter((_, k) => k !== j) })}
                >
                  {f.startsWith('data:image/') ? 'Screenshot ' + (j + 1) : f} ×
                </button>
              ))}
              <button
                type="button"
                className="link"
                onClick={async () => {
                  const f = await window.desk.pick('file')
                  if (f) patch({ files: [...i.files, f] })
                }}
              >
                + Attach file reference
              </button>
            </details>
            <details>
              <summary>Activity history</summary>
              {d.activities
                .filter((a) => a.task === i.id)
                .reverse()
                .map((a) => (
                  <p key={a.id}>
                    {format(a.at, 'PP p')} · {a.event} · {a.snapshot.title}
                  </p>
                ))}
            </details>
          </>
        )}
        <small>
          Created {format(i.created, 'PP p')} · Updated {format(i.updated, 'PP p')}
          {i.kind === 'task' && i.completed ? ' · Completed ' + day(i.completed) : ''}
        </small>
        <footer className="row">
          {!isNew && (
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                pending.current = undefined
                if (await save({ ...i, state: i.state === 'trash' ? 'active' : 'trash' })) close()
              }}
            >
              {i.state === 'trash' ? 'Restore' : 'Move to trash'}
            </Button>
          )}
          <div className="grow" />
          <Button variant="ghost" type="button" onClick={close}>
            Cancel
          </Button>
          <Button>{isNew ? 'Create ' + i.kind : 'Save changes'}</Button>
        </footer>
      </form>
    </Modal>
  )
}
