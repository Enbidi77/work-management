import { toast } from 'sonner'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, CircleCheck, Plus, Inbox, ArrowRight, Flag, X, ChevronRight } from 'lucide-react'
import { format, parseISO, addDays } from 'date-fns'
import { task, type Task, type Item, openTask } from '../../../shared/model'
import { useData, useUI, day, active, save, run } from '@/lib/state'
import { Button } from './ui/button'
export const tomorrow = () => day(addDays(new Date(), 1))
export const overdue = (t: Task) => !!t.due && t.due < day() && openTask(t)
export const matches = (i: Item, q: string) =>
  !q || JSON.stringify(i).toLowerCase().includes(q.toLowerCase())
export const duration = (ms: number) => {
  const min = Math.floor(ms / 60000)
  return Math.floor(min / 60) + 'h ' + (min % 60) + 'm'
}
export function useNow(interval = 1000) {
  const [now, time] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => time(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}
export const edit = (item?: Item) => useUI.getState().set({ edit: item, context: undefined })
export const newTask = (v: Partial<Task> = {}) => task.parse({ title: 'New task', ...v })
export const context = (item: Item) => (e: React.MouseEvent) => {
  e.preventDefault()
  useUI.getState().set({
    context: {
      item,
      x: Math.min(innerWidth - 200, e.clientX),
      y: Math.min(innerHeight - 280, e.clientY),
    },
  })
}
export function Empty({ children = 'Nothing here yet' }: { children?: ReactNode }) {
  return (
    <div className="center empty">
      <Inbox />
      {children}
    </div>
  )
}
export function Heading({ title, children, to }: { title: string; children?: ReactNode; to?: string }) {
  const go = useNavigate()
  return (
    <div className="row heading">
      <h2>{title}</h2>
      <div className="grow" />
      {children}
      {to && (
        <button className="link" onClick={() => go(to)}>
          View all <ChevronRight />
        </button>
      )}
    </div>
  )
}
export function ProjectTag({ id }: { id: string | null }) {
  const p = useData().projects.find((p) => p.id === id)
  return p ? (
    <span className="tag truncate" style={{ color: p.color }}>
      <i className="dot" style={{ background: p.color }} />
      {p.title}
    </span>
  ) : null
}
export function Priority({ t }: { t: Task }) {
  return (
    <span title={t.priority + ' priority'} className={'priority ' + t.priority}>
      <Flag fill="currentColor" />
    </span>
  )
}
export function Due({ t }: { t: Task }) {
  return t.due ? (
    <small className={overdue(t) ? 'red' : ''} title={'Deadline ' + t.due}>
      {t.due === day() ? 'Today' : t.due === tomorrow() ? 'Tomorrow' : format(parseISO(t.due), 'MMM d')}
      {t.dueTime && ' · ' + t.dueTime}
    </small>
  ) : null
}
export async function complete(t: Task) {
  if (await save({ ...t, status: t.status === 'Done' ? 'Todo' : 'Done' })) {
    if (t.status !== 'Done')
      toast.success('Task completed', {
        action: {
          label: 'Undo',
          onClick: () => {
            void save(t)
          },
        },
      })
  }
}
export function Toggle({ t }: { t: Task }) {
  return (
    <button
      title={t.status === 'Done' ? 'Reopen' : 'Complete'}
      className={'check ' + t.status.split(' ').join('')}
      onClick={() => complete(t)}
    >
      {t.status === 'Done' && <CircleCheck />}
    </button>
  )
}
export function TaskLine({
  t,
  children,
  compact = false,
}: {
  t: Task
  children?: ReactNode
  compact?: boolean
}) {
  const [title, set] = useState(t.title),
    [renaming, rename] = useState(false)
  useEffect(() => set(t.title), [t.title])
  return (
    <div className="row taskline" onContextMenu={context(t)}>
      <Toggle t={t} />
      {!renaming && (
        <button onClick={() => edit(t)} className={'taskname ' + (t.status === 'Done' ? 'done' : '')}>
          <span className="truncate">{t.title}</span>
        </button>
      )}
      {!compact && !renaming && (
        <button title="Rename" onClick={() => rename(true)}>
          <Pencil />
        </button>
      )}
      {renaming && (
        <input
          autoFocus
          className="inline-edit"
          aria-label="Rename task"
          value={title}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onBlur={() => {
            rename(false)
            if (title.trim() && title !== t.title) save({ ...t, title })
            else set(t.title)
          }}
        />
      )}
      <ProjectTag id={t.project} />
      {!compact && <span className="status">{t.status}</span>}
      <Priority t={t} />
      {!compact && <Due t={t} />}
      {children}
    </div>
  )
}
export function Quick({
  defaults = {},
  label = 'Add a task…',
}: {
  defaults?: Partial<Task>
  label?: string
}) {
  const [value, set] = useState('')
  return (
    <form
      className="row quick"
      onSubmit={async (e) => {
        e.preventDefault()
        if (value.trim() && (await save(newTask({ ...defaults, title: value })))) set('')
      }}
    >
      <Plus />
      <input maxLength={300} placeholder={label} value={value} onChange={(e) => set(e.target.value)} />
      {value.trim() && (
        <button title="Add task">
          <ArrowRight />
        </button>
      )}
    </form>
  )
}
export function ProjectSelect({
  value,
  onChange,
  all = 'No project',
}: {
  value: string | null
  onChange: (s: string) => void
  all?: string
}) {
  return (
    <select aria-label="Project" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{all}</option>
      {active(useData().projects).map((p) => (
        <option key={p.id} value={p.id}>
          {p.title}
        </option>
      ))}
    </select>
  )
}
export function Options({
  values,
  value,
  onChange,
  label,
}: {
  values: readonly string[]
  value: string
  onChange: (s: string) => void
  label?: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {label && <option value="">{label}</option>}
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  )
}
export function Modal({
  children,
  close,
  drawer = false,
}: {
  children: ReactNode
  close: () => void
  drawer?: boolean
}) {
  return (
    <div
      className={'overlay ' + (drawer ? 'right' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className={drawer ? 'drawer' : 'dialog'}
        role="dialog"
        aria-modal="true"
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return
          const elements = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input,textarea,select,[contenteditable=true]',
            ),
          ).filter((el) => el.getClientRects().length)
          const first = elements[0],
            last = elements.at(-1)
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault()
            last?.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first?.focus()
          }
        }}
      >
        <button className="dismiss" title="Close" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </div>
  )
}
export function Menu() {
  const { context: c, set } = useUI()
  if (!c) return null
  const { item: i } = c
  function move(state: Item['state']) {
    save({ ...i, state })
  }
  return (
    <div
      className="overlay clear"
      onClick={() => set({ context: undefined })}
      onContextMenu={(e) => {
        e.preventDefault()
        set({ context: undefined })
      }}
    >
      <div style={{ left: c.x, top: c.y }} className="menu panel">
        <button onClick={() => edit(i)}>Open details</button>
        <button
          onClick={() =>
            save({
              ...i,
              id: crypto.randomUUID(),
              title: i.title + ' (copy)',
              created: Date.now(),
              state: 'active',
            })
          }
        >
          Duplicate
        </button>
        {i.kind === 'task' && (
          <>
            <button onClick={() => save({ ...i, planned: day() })}>Plan for today</button>
            <button onClick={() => save({ ...i, planned: tomorrow() })}>Plan for tomorrow</button>
          </>
        )}
        {i.state !== 'active' && <button onClick={() => move('active')}>Restore</button>}
        {i.state === 'active' && <button onClick={() => move('archive')}>Archive</button>}
        {i.state !== 'trash' ? (
          <button onClick={() => move('trash')}>Move to trash</button>
        ) : (
          <Button
            variant="destructive"
            onClick={() => {
              if (confirm('Permanently delete this item?')) run({ op: 'purge', item: i })
            }}
          >
            Delete forever
          </Button>
        )}
      </div>
    </div>
  )
}
