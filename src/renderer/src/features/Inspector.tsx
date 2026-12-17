import { useState, useRef, useEffect } from 'react'
import { format } from 'date-fns'
import {
  CircleDashed,
  Flag,
  CalendarDays,
  Maximize2,
  X,
  Layers,
  Target,
  Check,
  Plus,
  Play,
  Pause,
  Clock3,
  Folder,
  Minimize2,
  Pencil,
} from 'lucide-react'
import { motion, useIsPresent } from 'motion/react'
import { type Task, priorities, statuses, elapsed } from '../../../shared/model'
import { useUI, useData, day, save, run, pref, active } from '@/lib/state'
import { Options, ProjectSelect, edit, complete, Modal, newTask, duration } from '@/components/common'
import { TimerControl } from '@/components/Glass'
import { RichText } from './RichText'
import { toast } from 'sonner'
export function Inspector({ t }: { t: Task }) {
  const present = useIsPresent()
  const d = useData(),
    { set, focusMode } = useUI(),
    [adding, add] = useState(''),
    [comment, change] = useState(''),
    [rich, expand] = useState(false)
  const current = d.entries.find((e) => e.mode !== 'stopped'),
    project = d.projects.find((p) => p.id === t.project)
  const related = active(d.notes).filter(
    (n) => n.related.includes(t.id) || (t.project && n.project === t.project),
  )
  const [changeNext, update] = useState<string>(),
    next = changeNext ?? t.next,
    draft = useRef(t)
  useEffect(() => {
    draft.current = { ...t, next }
  }, [t, next])
  function patch(v: Partial<Task>) {
    draft.current = { ...draft.current, ...v }
    return save(draft.current)
  }
  useEffect(() => {
    if (changeNext === undefined) return
    if (next === t.next) {
      update(undefined)
      return
    }
    const handle = setTimeout(() => patch({ next }), 480)
    return () => clearTimeout(handle)
  }, [next, t.next, changeNext])
  function timer() {
    if (current && current.task !== t.id)
      return toast.info('Stop the other timer in Time Tracking first.')
    run({
      op: 'timer',
      command: current ? (current.mode === 'paused' ? 'resume' : 'pause') : 'start',
      task: t.id,
    })
  }
  return (
    <motion.section
      className="inspection"
      inert={!present}
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
    >
      <div className="row inspect-head drag">
        <Layers />
        <span className="truncate" title={t.type}>
          {t.ticket || t.type}
        </span>
        <div className="grow" />
        {focusMode && <TimerControl taskId={t.id} />}
        <button
          title={focusMode ? 'Exit focus' : 'Focus mode'}
          onClick={() => set({ focusMode: !focusMode })}
        >
          {focusMode ? (
            <>
              <Minimize2 />
              Exit focus
            </>
          ) : (
            <Target />
          )}
        </button>
        <button title="Expand task" onClick={() => edit(draft.current)}>
          <Maximize2 />
        </button>
        {!focusMode && (
          <button
            title="Close inspector"
            onClick={() => {
              set({ selectedId: undefined })
              pref({ ...d.prefs, inspectorClosed: true })
            }}
          >
            <X />
          </button>
        )}
      </div>
      <div className="inspect-body">
        <textarea
          className="inspect-title"
          maxLength={300}
          aria-label="Task title"
          rows={1}
          defaultValue={t.title}
          key={t.title}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
          onBlur={(e) => {
            const title = e.target.value.trim()
            if (!title) e.target.value = t.title
            else if (title !== t.title) patch({ title })
          }}
        />
        {rich ? (
          <>
            <RichText
              body={t.description}
              change={(description) => {
                draft.current = { ...draft.current, description }
              }}
            />
            <button
              className="link"
              onClick={() => {
                patch({})
                expand(false)
              }}
            >
              Save description
            </button>
          </>
        ) : (
          <button className="summary-text" title="Edit description" onClick={() => expand(true)}>
            {t.description.replace(/<[^>]+>/g, ' ').trim() ||
              d.progress.filter((n) => n.task === t.id).at(-1)?.body ||
              'Add a description…'}
          </button>
        )}
        <div className="attributes">
          <label>
            <CircleDashed />
            Status
            <Options
              values={statuses}
              value={t.status}
              onChange={(status) => patch({ status: status as Task['status'] })}
            />
          </label>
          <label className={t.priority}>
            <Flag />
            Priority
            <Options
              values={priorities}
              value={t.priority}
              onChange={(priority) => patch({ priority: priority as Task['priority'] })}
            />
          </label>
          <label>
            <Folder />
            Project
            <ProjectSelect
              value={t.project}
              onChange={(project) => patch({ project: project || null })}
            />
          </label>
          <label>
            <CalendarDays />
            Due
            <input type="date" value={t.due} onChange={(e) => patch({ due: e.target.value })} />
          </label>
          {t.due && (
            <label>
              <Clock3 />
              Due time
              <input
                type="time"
                value={t.dueTime}
                onChange={(e) => patch({ dueTime: e.target.value })}
              />
            </label>
          )}
          <label>
            <Clock3 />
            Estimate (min)
            <input
              type="number"
              min={0}
              value={t.estimate || ''}
              placeholder="None"
              onChange={(e) => patch({ estimate: +e.target.value })}
            />
          </label>
        </div>
        <label className="step">
          <h3>
            Next step <Pencil />
          </h3>
          <textarea
            maxLength={5000}
            placeholder="What comes next?"
            value={next}
            onChange={(e) => update(e.target.value)}
            onBlur={() => {
              if (next !== t.next) patch({ next })
            }}
          />
        </label>
        <div className="row">
          <h3>Checklist</h3>
          <small className="ml-auto">
            {t.checklist.filter((c) => c.done).length} of {t.checklist.length}
          </small>
        </div>
        {t.checklist.map((c, j) => (
          <button
            className={'check-item ' + (c.done ? 'done' : '')}
            key={j}
            onClick={() =>
              patch({ checklist: t.checklist.map((x, k) => (k === j ? { ...x, done: !x.done } : x)) })
            }
          >
            <i>{c.done && <Check />}</i>
            {c.label}
          </button>
        ))}
        <form
          className="row addcheck"
          onSubmit={async (e) => {
            e.preventDefault()
            if (
              adding.trim() &&
              (await patch({ checklist: [...t.checklist, { label: adding, done: false }] }))
            )
              add('')
          }}
        >
          <Plus />
          <input
            maxLength={500}
            placeholder="Add checklist item"
            value={adding}
            onChange={(e) => add(e.target.value)}
          />
          {adding && <button>Add</button>}
        </form>
        <details open={!!focusMode}>
          <summary>Development & notes</summary>
          <p>
            {t.branch || 'No branch'} · {t.commits || 'No commits'}
          </p>
          {project?.repo && (
            <button className="link" onClick={() => run({ op: 'url', href: project.repo })}>
              Repository
            </button>
          )}
          {t.files.map((f, i) => (
            <p key={i}>{f.startsWith('data:') ? 'Screenshot' : f}</p>
          ))}
          {related.map((n) => (
            <button key={n.id} className="link block!" onClick={() => edit(n)}>
              {n.title}
            </button>
          ))}
          <button onClick={() => edit(t)}>Edit references</button>
        </details>
        <details>
          <summary>Activity</summary>
          <form
            className="row"
            onSubmit={async (e) => {
              e.preventDefault()
              if (comment.trim() && (await run({ op: 'progress', id: t.id, body: comment }))) change('')
            }}
          >
            <input
              value={comment}
              placeholder="Add progress note"
              onChange={(e) => change(e.target.value)}
            />
            <button>Add</button>
          </form>
          {d.activities
            .filter((a) => a.task === t.id)
            .reverse()
            .map((a) => (
              <p key={a.id}>
                {format(a.at, 'MMM d, HH:mm')} · {a.event}
              </p>
            ))}
          {d.entries
            .filter((e) => e.task === t.id)
            .map((e) => (
              <p key={e.id}>
                {format(e.start, 'PP')} · {duration(elapsed(e, Date.now()))}
              </p>
            ))}
        </details>
      </div>
      <footer className="row">
        <button
          aria-label={
            current
              ? current.mode === 'running'
                ? 'Pause task timer'
                : 'Resume task timer'
              : 'Start task timer'
          }
          className="orb"
          onClick={timer}
        >
          {current?.mode === 'running' ? <Pause /> : <Play />}
          {current ? (current.mode === 'running' ? 'Pause' : 'Resume') : 'Start timer'}
        </button>
        <button className="primary" onClick={() => complete(draft.current)}>
          <Check />
          {t.status === 'Done' ? 'Reopen' : 'Complete'}
        </button>
      </footer>
    </motion.section>
  )
}
export function QuickAdd() {
  const { quick, set } = useUI()
  const initial = () => newTask({ planned: day() })
  const [t, update] = useState(initial),
    [title, name] = useState(''),
    [tags, tag] = useState('')
  if (!quick) return null
  return (
    <Modal close={() => set({ quick: false })}>
      <form
        className="stack quick-dialog"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            title.trim() &&
            (await save({
              ...t,
              planned: day(),
              created: Date.now(),
              position: Date.now(),
              title,
              tags: tags
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean),
            }))
          ) {
            set({ quick: false })
            update(initial())
            name('')
            tag('')
            toast.success('Added to Today')
          }
        }}
      >
        <h2>Quick Add</h2>
        <input
          autoFocus
          required
          maxLength={300}
          className="quick-title"
          placeholder="What needs doing?"
          value={title}
          onChange={(e) => name(e.target.value)}
        />
        <input
          placeholder="Description"
          value={t.description}
          onChange={(e) => update({ ...t, description: e.target.value })}
        />
        <div className="row wrap">
          <ProjectSelect
            value={t.project}
            onChange={(project) => update({ ...t, project: project || null })}
          />
          <Options
            values={priorities}
            value={t.priority}
            onChange={(priority) => update({ ...t, priority: priority as Task['priority'] })}
          />
          <input
            aria-label="Deadline"
            type="date"
            value={t.due}
            onChange={(e) => update({ ...t, due: e.target.value })}
          />
        </div>
        <div className="row">
          <input
            className="grow"
            placeholder="Tags, comma separated"
            value={tags}
            onChange={(e) => tag(e.target.value)}
          />
          <button className="primary">
            <Plus />
            Add task
          </button>
        </div>
      </form>
    </Modal>
  )
}
