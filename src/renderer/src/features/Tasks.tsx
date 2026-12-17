import { useState } from 'react'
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
  TaskLine,
  Quick,
  ProjectSelect,
  Options,
  overdue,
  tomorrow,
  Heading,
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
    { project: id, set, query } = useUI()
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
    return (
      <div key={t.id} className="row fullrow">
        <input
          aria-label="Select task"
          type="checkbox"
          checked={checked.includes(t.id)}
          onChange={(e) =>
            check(e.target.checked ? [...checked, t.id] : checked.filter((x) => x !== t.id))
          }
        />
        <TaskLine t={t} />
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
          <Move t={t} list={today ? (Object.values(groups).find((g) => g.includes(t)) ?? list) : list} />
        )}
        <button title="Task menu" onClick={context(t)}>
          <MoreHorizontal />
        </button>
      </div>
    )
  }
  return (
    <>
      {projectView && pr && (
        <section className="panel pad mb-5">
          <div className="row">
            <button className="link" onClick={() => set({ project: '' })}>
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
      <div className="row toolbar">
        <h1>{projectView ? pr?.title : name}</h1>
        {projectView && (
          <Button variant="outline" onClick={() => boardView(!board)}>
            {board ? 'List' : 'Kanban'}
          </Button>
        )}
        <Button variant="outline" onClick={() => toggle(!filters)}>
          <SlidersHorizontal />
          Filters
        </Button>
        <Button onClick={() => edit(newTask(defaults))}>
          <Plus />
          Add {name === 'Bugs' ? 'bug' : 'task'}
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
      {today && (
        <div className="panel pad mb-4">
          <Progress tasks={list} />
          <div className="row mt-3">
            <small>
              Star up to three priorities ·{' '}
              {tasks.filter((t) => t.important === day() && openTask(t)).length}/3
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
          <section className="panel pad">
            <Quick defaults={defaults} />
            {today
              ? [
                  'Overdue',
                  'Planned for today',
                  'In progress',
                  'Waiting or blocked',
                  'Completed today',
                ].map(
                  (g) =>
                    groups[g] && (
                      <section key={g} className="mt-4">
                        <Heading title={g} />
                        {groups[g].map(row)}
                      </section>
                    ),
                )
              : list.map(row)}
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
  const { prefs: p } = useData(),
    collapsed = p.collapsed.includes(status)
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
          {list.map((t) => (
            <Card key={t.id} t={t} list={list} />
          ))}
        </SortableContext>
      )}
    </section>
  )
}
function Card({ t, list }: { t: Task; list: Task[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: t.id,
  })
  const subs = active(useData().tasks).filter((v) => v.parent === t.id)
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
