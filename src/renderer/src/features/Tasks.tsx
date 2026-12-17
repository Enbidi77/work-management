import { format } from 'date-fns'
import { motion, AnimatePresence } from 'motion/react'
import { spring } from '@/components/Glass'
import { useState, useMemo, type ReactNode } from 'react'
import {
  ArrowUp,
  ArrowDown,
  CalendarPlus,
  Play,
  Star,
  Plus,
  SlidersHorizontal,
  GripVertical,
  ChevronDown,
  ChevronRight,
  Folder,
  Code,
  MoreHorizontal,
} from 'lucide-react'
import {
  DndContext,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { day, active, useUI, useData, save, pref, run } from '@/lib/state'
import {
  elapsed,
  project,
  types,
  priorities,
  statuses,
  openTask,
  type Task,
} from '../../../shared/model'
import {
  edit,
  newTask,
  context,
  Empty,
  Toggle,
  Quick,
  ProjectSelect,
  Options,
  overdue,
  tomorrow,
  matches,
  Due,
  Priority,
  ProjectTag,
  duration,
} from '@/components/common'
import { Button } from '@/components/ui/button'
const initial = { type: '', priority: '', status: '', tag: '', sort: 'Manual', q: '' }
export function Tasks({ name }: { name: string }) {
  const d = useData(),
    p = d.prefs,
    { project: id, set, query, selectedId } = useUI()
  const [f, filter] = useState(initial),
    [filters, toggle] = useState(false),
    [checked, check] = useState<string[]>([]),
    [filterName, label] = useState(''),
    [board, boardView] = useState(false)
  const tasks = active(d.tasks),
    projectView = name === 'Projects',
    today = name === 'Today',
    kanban = name === 'Kanban' || (projectView && board)
  const pr = active(d.projects).find((v) => v.id === id)
  const related = tasks.filter((t) => t.project === id)
  const list = tasks
    .filter(
      (t) =>
        (!id || t.project === id) &&
        matches(t, query || f.q) &&
        (!f.type || t.type === f.type) &&
        (!f.priority || t.priority === f.priority) &&
        (!f.status || t.status === f.status) &&
        (!f.tag || t.tags.includes(f.tag)),
    )
    .filter((t) => {
      switch (name) {
        case 'Today':
          return (
            (openTask(t) &&
              (t.planned === day() || overdue(t) || ['In Progress', 'Blocked'].includes(t.status))) ||
            (!!t.completed && day(t.completed) === day())
          )
        case 'Inbox':
          return !t.project && openTask(t)
        case 'Upcoming':
          return openTask(t) && (t.planned > day() || t.due > day())
        case 'Bugs':
          return t.type === 'Bug'
        default:
          return true
      }
    })
  if (f.sort === 'Deadline') list.sort((a, b) => (a.due || 'z').localeCompare(b.due || 'z'))
  if (f.sort === 'Priority')
    list.sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
  if (f.sort === 'Title') list.sort((a, b) => a.title.localeCompare(b.title))
  if (f.sort === 'Newest') list.sort((a, b) => b.created - a.created)
  const children = useMemo(
    () =>
      Object.groupBy(
        d.tasks.filter((x) => x.parent && x.state === 'active'),
        (t) => t.parent!,
      ),
    [d.tasks],
  )
  const projects = useMemo(() => new Map(d.projects.map((p) => [p.id, p])), [d.projects])
  const running = d.entries.find((e) => e.mode === 'running')
  const selected =
    selectedId ??
    (today
      ? (
          tasks.find((t) => openTask(t) && t.status === 'In Progress' && t.planned === day()) ??
          tasks.find((t) => openTask(t) && t.planned === day())
        )?.id
      : undefined)
  function inspect(t: Task) {
    set({
      selectedId: t.id,
      recent: [t.id, ...(useUI.getState().recent ?? []).filter((v) => v !== t.id)].slice(0, 5),
    })
    if (p.inspectorClosed) pref({ ...p, inspectorClosed: false })
  }
  const choice = list.filter((t) => checked.includes(t.id))
  async function bulk(v: Partial<Task>) {
    if (await save(...choice.map((t) => ({ ...t, ...v })))) check([])
  }
  const options = (key: keyof typeof f, label: string, values: readonly string[]) => (
    <Options
      values={values}
      label={label}
      value={f[key]}
      onChange={(value) => filter({ ...f, [key]: value })}
    />
  )
  const defaults: Partial<Task> = {
    project: id || null,
    ...(today
      ? { planned: day() }
      : name === 'Bugs'
        ? { type: 'Bug' }
        : name === 'Upcoming'
          ? { planned: tomorrow() }
          : {}),
  }
  if (projectView && !pr)
    return (
      <>
        <div className="row toolbar">
          <h1>Projects</h1>
          <Button onClick={() => edit(project.parse({ title: 'New project' }))}>
            <Plus />
            New project
          </Button>
        </div>
        <div className="grid gap-4 grid-cols-2 xl:grid-cols-3">
          {active(d.projects)
            .filter((x) => matches(x, query))
            .map((x) => {
              const ts = tasks.filter((t) => t.project === x.id)
              return (
                <div
                  className="panel pad cursor-pointer"
                  key={x.id}
                  onContextMenu={context(x)}
                  onClick={() => set({ project: x.id })}
                >
                  <h2>
                    <i className="dot" style={{ background: x.color }} />
                    {x.icon} {x.title}
                  </h2>
                  <p className="my-4">{x.description || x.status}</p>
                  <Progress tasks={ts} />
                </div>
              )
            })}
        </div>
        {!active(d.projects).length && <Empty>Create a project to group related work.</Empty>}
      </>
    )
  const groups: Record<string, Task[]> = {}
  if (today)
    for (const t of list) {
      const key = t.completed
        ? 'Completed today'
        : overdue(t)
          ? 'Overdue'
          : t.status === 'Blocked'
            ? 'Waiting or blocked'
            : t.status === 'In Progress'
              ? 'In progress'
              : 'Planned for today'
      ;(groups[key] ??= []).push(t)
    }
  function row(t: Task) {
    const pr = projects.get(t.project ?? '')
    const subs = children[t.id] ?? []
    const total = subs.length + t.checklist.length
    const done =
      subs.filter((s) => s.status === 'Done').length + t.checklist.filter((c) => c.done).length

    return (
      <motion.div
        layout={list.length < 100}
        layoutId={list.length < 100 ? 'task-' + t.id : undefined}
        transition={spring}
        key={t.id}
        onContextMenu={context(t)}
        className={
          'row fullrow ' +
          (!p.inspectorClosed && selected === t.id ? 'selected ' : '') +
          (checked.includes(t.id) ? 'picked' : '')
        }
      >
        <input
          aria-label="Select task"
          type="checkbox"
          checked={checked.includes(t.id)}
          onChange={(e) =>
            check(e.target.checked ? [...checked, t.id] : checked.filter((x) => x !== t.id))
          }
        />
        <Toggle t={t} />
        <button
          className={'row-title ' + (t.completed ? 'done' : '')}
          aria-label={t.title}
          onClick={() => inspect(t)}
        >
          <span className="truncate">{t.title}</span>
          <small>
            {pr && <i className="dot" style={{ background: pr.color }} />}
            {pr?.title || 'Inbox'}
            {t.ticket && ' · ' + t.ticket}
            {!today && ' · ' + t.status}
            {total > 0 && ' · ' + done + '/' + total}
          </small>
        </button>
        {running?.task === t.id && <Play fill="currentColor" />}
        {priorities.indexOf(t.priority) < 2 && <Priority t={t} />}
        <Due t={t} />
        <div className="row tools-row">
          <button title="Edit task" onClick={() => edit(t)}>
            <SlidersHorizontal />
          </button>
          {name === 'Bugs' && <small>{t.bug.severity}</small>}
          {today && (
            <>
              <button
                title="Important today"
                onClick={() => save({ ...t, important: t.important === day() ? '' : day() })}
              >
                <Star fill={t.important === day() ? 'orange' : 'none'} />
              </button>
              <button title="Plan tomorrow" onClick={() => save({ ...t, planned: tomorrow() })}>
                <CalendarPlus />
              </button>
              <button
                title="Start focus"
                onClick={() => run({ op: 'timer', command: 'start', task: t.id, duration: p.focus })}
              >
                <Play />
              </button>
            </>
          )}
          {f.sort === 'Manual' && (
            <Move
              t={t}
              list={today ? (Object.values(groups).find((g) => g.includes(t)) ?? list) : list}
            />
          )}
          <button title="Task menu" onClick={context(t)}>
            <MoreHorizontal />
          </button>
        </div>
      </motion.div>
    )
  }
  return (
    <>
      {projectView && pr && (
        <section className="panel pad mb-5">
          <div className="row">
            <button className="link" onClick={() => set({ project: '', selectedId: undefined })}>
              All projects
            </button>
            {pr.repo && (
              <button className="link" onClick={() => run({ op: 'url', href: pr.repo })}>
                Repository
              </button>
            )}
            <button onClick={() => edit(pr)}>Edit project</button>
            {pr.directory &&
              [false, true].map((editor) => (
                <button key={+editor} onClick={() => run({ op: 'open', id: pr.id, editor })}>
                  {editor ? <Code /> : <Folder />}
                  {editor ? 'VS Code' : 'Folder'}
                </button>
              ))}
          </div>
          <p className="my-3">
            {pr.description} · {pr.stack} · {related.filter((t) => t.type === 'Bug').length} bugs ·{' '}
            {duration(
              d.entries
                .filter((e) => related.some((t) => t.id === e.task))
                .reduce((n, e) => n + elapsed(e, Date.now()), 0),
            )}{' '}
            tracked
          </p>
          <Progress tasks={related} />
          {active(d.notes)
            .filter((n) => n.project === id)
            .map((n) => (
              <button className="link mr-3" key={n.id} onClick={() => edit(n)}>
                {n.title}
              </button>
            ))}
        </section>
      )}
      <div className={'row toolbar ' + (today ? 'today-head' : '')}>
        <div className="grow">
          <h1>{projectView ? pr?.title : name}</h1>
          {today && <p>{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>}
        </div>
        {today && <Ring tasks={list} />}
        {projectView && (
          <Button variant="outline" onClick={() => boardView(!board)}>
            {board ? 'List' : 'Kanban'}
          </Button>
        )}
        <Button variant="outline" onClick={() => toggle(!filters)}>
          <SlidersHorizontal />
          Filters
        </Button>
        <Button
          className={today ? 'add-today' : ''}
          onClick={() => (today ? set({ quick: true }) : edit(newTask(defaults)))}
        >
          <Plus />
          {today ? 'Quick Add' : name === 'Bugs' ? 'Add bug' : 'Add task'}
        </Button>
      </div>
      {filters && (
        <div className="panel pad row wrap mb-4">
          <input
            placeholder="Search tasks"
            value={f.q}
            onChange={(e) => filter({ ...f, q: e.target.value })}
          />
          {!projectView && (
            <ProjectSelect all="All projects" value={id} onChange={(project) => set({ project })} />
          )}
          {options('priority', 'Priority', priorities)}
          {options('type', 'Type', types)}
          {options('tag', 'Tag', [...new Set(tasks.flatMap((t) => t.tags))])}
          {options('status', 'Status', statuses)}
          {options('sort', 'Sort', ['Manual', 'Priority', 'Title', 'Deadline', 'Newest'])}
          <input placeholder="Filter name" value={filterName} onChange={(e) => label(e.target.value)} />
          <button
            disabled={!filterName.trim()}
            onClick={() => pref({ ...p, filters: { ...p.filters, [filterName]: { ...f, id } } })}
          >
            Save filter
          </button>
          {Object.entries(p.filters).map(([n, v]) => (
            <button
              key={n}
              className="link"
              onClick={() => {
                filter({ ...initial, ...v })
                if (!projectView) set({ project: v.id })
              }}
            >
              {n}
            </button>
          ))}
          <button
            onClick={() => {
              filter(initial)
              if (!projectView) set({ project: '' })
            }}
          >
            Reset
          </button>
        </div>
      )}
      {today && filters && (
        <div className="row mb-3">
          <small>
            Today's priorities · {tasks.filter((t) => t.important === day() && openTask(t)).length}/3
          </small>
          <button
            className="link ml-auto"
            onClick={() =>
              save(
                ...list
                  .filter((t) => openTask(t) && t.planned <= day())
                  .map((t) => ({ ...t, planned: tomorrow() })),
              )
            }
          >
            Move unfinished to tomorrow
          </button>
        </div>
      )}
      {kanban ? (
        <Board list={list} defaults={defaults} />
      ) : (
        <>
          {choice.length > 0 && (
            <div className="row wrap panel pad mb-3">
              <strong>{choice.length} selected</strong>
              <Options
                label="Change status"
                values={statuses}
                value=""
                onChange={(s) => s && bulk({ status: s as Task['status'] })}
              />
              <button onClick={() => bulk({ planned: day() })}>Today</button>
              <button onClick={() => bulk({ state: 'archive' })}>Archive</button>
              <button onClick={() => bulk({ state: 'trash' })}>Trash</button>
              <button onClick={() => check([])}>Clear</button>
            </div>
          )}
          <section className="task-stack">
            {today ? (
              Object.entries({
                Overdue: 'Overdue',
                'In progress': 'In Progress',
                'Planned for today': 'Up Next',
                'Waiting or blocked': 'Waiting on Others',
                'Completed today': 'Completed',
              }).map(
                ([key, label]) =>
                  groups[key] && (
                    <Group key={key} label={label} count={groups[key].length}>
                      <Rows list={groups[key]} render={row} />
                    </Group>
                  ),
              )
            ) : (
              <Rows list={list} render={row} />
            )}
            <Quick defaults={defaults} label={today ? 'Add a task for today' : 'Add a task…'} />
            {!list.length && <Empty>No matching tasks</Empty>}
          </section>
        </>
      )}
    </>
  )
}
export function Progress({ tasks }: { tasks: Task[] }) {
  const count = tasks.filter((t) => t.status === 'Done').length,
    percent = tasks.length ? Math.round((count * 100) / tasks.length) : 0
  return (
    <>
      <div className="row mb-2">
        <small>
          {count} of {tasks.length} complete
        </small>
        <strong className="ml-auto">{percent}%</strong>
      </div>
      <div className="track">
        <div style={{ width: percent + '%' }} />
      </div>
    </>
  )
}
function reorder(t: Task, list: Task[], at: number, status = t.status) {
  const copy = list.filter((v) => v.id !== t.id)
  copy.splice(Math.max(0, at), 0, { ...t, status })
  const changed = copy
    .map((v, i) => ({ ...v, position: list[i].position }))
    .filter((v, i) => list[i].id !== v.id || (v.id === t.id && v.status !== t.status))
  if (changed.length) return save(...changed)
}
function Move({ t, list }: { t: Task; list: Task[] }) {
  const n = list.indexOf(t)
  return (
    <div className="arrows">
      <button disabled={n <= 0} title="Move up" onClick={() => reorder(t, list, n - 1)}>
        <ArrowUp />
      </button>
      <button disabled={n >= list.length - 1} title="Move down" onClick={() => reorder(t, list, n + 1)}>
        <ArrowDown />
      </button>
    </div>
  )
}
function Board({ list, defaults }: { list: Task[]; defaults: Partial<Task> }) {
  const [drag, start] = useState<Task>()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  function drop({ over, active }: DragEndEvent) {
    start(undefined)
    const t = list.find((t) => t.id === active.id)
    if (!t || !over || over.id === t.id) return
    const target = list.find((v) => v.id === over.id)
    const status = target?.status ?? (over.id as Task['status'])
    reorder(t, list, target ? list.indexOf(target) : list.length, status)
  }
  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => start(list.find((t) => t.id === e.active.id))}
      onDragCancel={() => start(undefined)}
      onDragEnd={drop}
    >
      <div className="board">
        {statuses.map((s) => (
          <Column key={s} status={s} list={list.filter((t) => t.status === s)} defaults={defaults} />
        ))}
      </div>
      <DragOverlay>{drag && <div className="panel pad">{drag.title}</div>}</DragOverlay>
    </DndContext>
  )
}
function Column({
  status,
  list,
  defaults,
}: {
  status: Task['status']
  list: Task[]
  defaults: Partial<Task>
}) {
  const { prefs: p, tasks } = useData()
  const subs = useMemo(
    () =>
      Object.groupBy(
        tasks.filter((x) => x.state === 'active' && x.parent),
        (v) => v.parent!,
      ),
    [tasks],
  )
  const collapsed = p.collapsed.includes(status)
  const { setNodeRef, isOver } = useDroppable({ id: status })
  return (
    <section
      ref={setNodeRef}
      className={'column ' + (isOver ? 'over ' : '') + (collapsed ? 'collapsed' : '')}
    >
      <div className="row mb-3">
        <button
          onClick={() =>
            pref({
              ...p,
              collapsed: collapsed ? p.collapsed.filter((v) => v !== status) : [...p.collapsed, status],
            })
          }
        >
          {collapsed ? <ChevronRight /> : <ChevronDown />}
          {status} · {list.length}
        </button>
        {!collapsed && (
          <button
            className="ml-auto"
            title="Add task"
            onClick={() => edit(newTask({ ...defaults, status }))}
          >
            <Plus />
          </button>
        )}
      </div>
      {!collapsed && (
        <SortableContext items={list} strategy={verticalListSortingStrategy}>
          <Rows
            list={list}
            render={(t) => <Card key={t.id} t={t} list={list} subs={subs[t.id] ?? []} />}
          />
        </SortableContext>
      )}
    </section>
  )
}
function Card({ t, list, subs }: { t: Task; list: Task[]; subs: Task[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: t.id,
  })
  const { prefs: p } = useData()
  const { set } = useUI()

  return (
    <div
      ref={setNodeRef}
      onContextMenu={context(t)}
      className={'panel boardcard ' + (overdue(t) || t.status === 'Blocked' ? 'warn' : '')}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      }}
    >
      <div className="row">
        <span {...attributes} {...listeners} className="cursor-grab">
          <GripVertical />
        </span>
        <ProjectTag id={t.project} />
        <Priority t={t} />
        <button
          className="ml-auto"
          title="Inspect task"
          onClick={() => {
            set({ selectedId: t.id })
            if (p.inspectorClosed) pref({ ...p, inspectorClosed: false })
          }}
        >
          <MoreHorizontal />
        </button>
      </div>
      <button className="my-3 text-left whitespace-normal!" onClick={() => edit(t)}>
        {t.title}
      </button>
      <div className="row wrap">
        <Due t={t} />
        <small>{t.tags.join(' · ')}</small>
        {!!(subs.length + t.checklist.length) && (
          <small>
            ✓ {subs.filter((v) => v.status === 'Done').length + t.checklist.filter((c) => c.done).length}
            /{subs.length + t.checklist.length}
          </small>
        )}
      </div>
      <div className="row mt-2">
        <Options
          value={t.status}
          values={statuses}
          onChange={(s) => save({ ...t, status: s as Task['status'] })}
        />
        <Move t={t} list={list} />
      </div>
    </div>
  )
}

function Ring({ tasks }: { tasks: Task[] }) {
  const n = tasks.filter((t) => t.completed).length
  return (
    <div className="progress-ring" aria-label={n + ' of ' + tasks.length + ' tasks complete'}>
      <svg viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="19" />
        <circle
          cx="22"
          cy="22"
          r="19"
          pathLength="100"
          style={{ strokeDasharray: (100 * n) / (tasks.length || 1) + ' 100' }}
        />
      </svg>
      {n}/{tasks.length}
    </div>
  )
}
function Group({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, toggle] = useState(true)
  return (
    <section className="task-group">
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        {open ? <ChevronDown /> : <ChevronRight />}
        {label}
        <small>{count}</small>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
function Rows({ list, render }: { list: Task[]; render: (t: Task) => ReactNode }) {
  const [limit, more] = useState(100)
  return (
    <>
      {list.slice(0, limit).map(render)}
      {list.length > limit && (
        <button className="link" onClick={() => more(limit + 100)}>
          Show next tasks · {list.length - limit} remaining
        </button>
      )}
    </>
  )
}
