import { useState } from 'react'
import { format, addDays, startOfDay } from 'date-fns'
import {
  ListChecks,
  CircleCheckBig,
  Clock3,
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Play,
  FileText,
  ChevronRight,
  ArrowUpRight,
  Target,
  Timer,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import { active, day, useData, run, useUI } from '@/lib/state'
import { openTask, type Task } from '../../../shared/model'
import {
  useNow,
  edit,
  TaskLine,
  Quick,
  ProjectTag,
  Heading,
  Empty,
  overdue,
  duration,
  Due,
  matches,
} from '@/components/common'
import { Landscape } from './Landscape'
import { Button } from '@/components/ui/button'
export function Dashboard() {
  const d = useData(),
    { query } = useUI(),
    now = useNow(30000),
    go = useNavigate()
  const tasks = active(d.tasks).filter((t) => matches(t, query)),
    today = day(now),
    planned = tasks.filter((t) => t.planned === today && t.status !== 'Cancelled'),
    finished = tasks.filter((t) => t.completed && day(t.completed) === today),
    working = tasks.filter((t) => t.status === 'In Progress'),
    late = tasks.filter(overdue)
  const timer = d.entries.find((e) => e.mode !== 'stopped'),
    last =
      tasks.find((t) => t.id === timer?.task) ??
      [...working].sort((a, b) => b.updated - a.updated)[0] ??
      planned.find(openTask)
  const progress = d.progress.filter((n) => n.task === last?.id).at(-1)
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(startOfDay(now), i - 6),
      stamp = day(date),
      ms = d.entries.reduce(
        (n, e) => n + Math.max(0, Math.min(e.end ?? now, +addDays(date, 1)) - Math.max(e.start, +date)),
        0,
      )
    const past = new Map<string, Task>()
    for (const a of d.activities) if (a.at < +addDays(date, 1)) past.set(a.snapshot.id, a.snapshot)
    const all = [...past.values()]
    return {
      name: format(date, 'EEE'),
      ms,
      hours: +(ms / 3600000).toFixed(2),
      planned: all.filter((t) => t.planned === stamp).length,
      done: all.filter((t) => t.completed && day(t.completed) === stamp).length,
      late: all.filter((t) => openTask(t) && t.due && t.due < stamp).length,
    }
  })
  const [tab, select] = useState('Today'),
    [metric, change] = useState('hours')
  const tabs: Record<string, Task[]> = {
    Today: planned,
    'In progress': working,
    Overdue: late,
    Blocked: tasks.filter((t) => t.status === 'Blocked'),
    'High priority': tasks.filter((t) => openTask(t) && ['High', 'Urgent'].includes(t.priority)),
    Completed: finished,
  }
  const hour = new Date(now).getHours()
  const deadlines = tasks
    .filter((t) => openTask(t) && t.due >= today)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5)
  return (
    <div className="dashboard">
      <div className="hero">
        <Landscape />
        <div className="relative">
          <div className="row">
            <CalendarDays />
            {format(now, 'EEEE, MMMM d, yyyy')}
          </div>
          <h1>
            Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'},{' '}
            {d.prefs.name.split(' ')[0]}!
          </h1>
          <p>
            {planned.filter(openTask).length ? (
              <>
                You have{' '}
                <b>
                  {planned.filter(openTask).length}{' '}
                  {planned.filter(openTask).length === 1 ? 'task' : 'tasks'}
                </b>{' '}
                planned for today
                {late.length ? (
                  <>
                    {' '}
                    and <b>{late.length} overdue</b>
                  </>
                ) : null}
                .
              </>
            ) : (
              'Your schedule is clear. Plan your next task below.'
            )}
          </p>
        </div>
      </div>
      <div className="metrics">
        {(
          [
            ["Today's tasks", planned.length, ListChecks, '#6554e8', 'planned', 'Today'],
            ['Completed', finished.length, CircleCheckBig, '#10a77a', 'done', 'Completed'],
            ['Overdue', late.length, AlertCircle, '#ef5668', 'late', 'Overdue'],
            ['Time tracked', duration(week[6].ms), Clock3, '#4186e8', 'hours', 'Time'],
          ] as const
        ).map(([title, n, Symbol, color, key, target]) => (
          <button
            key={key}
            className="panel metric"
            onClick={() => (target === 'Time' ? go('/time-tracking') : select(target))}
          >
            <div className="row">
              <i style={{ color }}>
                <Symbol />
              </i>
              {title}
            </div>
            <strong>{n}</strong>
            <div className="spark">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={week}>
                  <defs>
                    <linearGradient id={key} x2="0" y2="1">
                      <stop stopColor={color} stopOpacity=".23" />
                      <stop offset="1" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey={key}
                    stroke={color}
                    strokeWidth={2}
                    fill={'url(#' + key + ')'}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </button>
        ))}
      </div>
      <div className="dashcols">
        <div className="stack">
          <section className="panel agenda">
            <Heading title="My tasks" to="/today" />
            <div className="row tabs">
              {Object.entries(tabs)
                .slice(0, 3)
                .map(([key, v]) => (
                  <button key={key} className={tab === key ? 'on' : ''} onClick={() => select(key)}>
                    {key}
                    <small>{v.length}</small>
                  </button>
                ))}
              <select
                aria-label="More task groups"
                value={Object.keys(tabs).slice(3).includes(tab) ? tab : ''}
                onChange={(e) => select(e.target.value || 'Today')}
              >
                <option value="">More</option>
                {Object.keys(tabs)
                  .slice(3)
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
            </div>
            <div className="dashlist">
              {tabs[tab].map((t) => (
                <TaskLine key={t.id} compact t={t} />
              ))}
              {!tabs[tab].length && <Empty>No tasks in this group</Empty>}
            </div>
            <Quick label="Add a task for today" defaults={{ planned: today }} />
          </section>
          <section className="panel pad">
            <Heading title="Project progress" to="/projects" />
            {active(d.projects).map((p) => {
              const list = tasks.filter((t) => t.project === p.id),
                n = list.filter((t) => t.status === 'Done').length,
                percent = Math.round((n * 100) / (list.length || 1))
              return (
                <button
                  key={p.id}
                  className="row projectstat"
                  onClick={() => {
                    useUI.getState().set({ project: p.id })
                    go('/projects')
                  }}
                >
                  <i className="dot" style={{ background: p.color }} />
                  <span>{p.title}</span>
                  <small>
                    {n}/{list.length}
                  </small>
                  <div className="track">
                    <div style={{ width: percent + '%', background: p.color }} />
                  </div>
                  {percent}%
                </button>
              )
            })}
            {!active(d.projects).length && <Empty>No active projects</Empty>}
          </section>
          <section className="panel pad">
            <Heading title="Upcoming deadlines" to="/upcoming" />
            {deadlines.map((t) => (
              <TaskLine key={t.id} compact t={t}>
                <Due t={t} />
              </TaskLine>
            ))}
            {!deadlines.length && <Empty>Nothing due</Empty>}
          </section>
        </div>
        <div className="stack">
          <section className="panel pad resume">
            <div className="row mb-4">
              <h2>
                <Target />
                Continue working
              </h2>
              {last && (
                <button className="ml-auto" title="Open task" onClick={() => edit(last)}>
                  <ArrowUpRight />
                </button>
              )}
            </div>
            {last ? (
              <>
                <ProjectTag id={last.project} />
                <h3 className="mt-2 mb-1">{last.title}</h3>
                <p>{progress?.body || last.status}</p>
                {last.next && (
                  <p className="next">
                    <ArrowRight />
                    {last.next}
                  </p>
                )}
                <div className="row mt-4">
                  <Button
                    size="sm"
                    onClick={() =>
                      timer
                        ? go('/time-tracking')
                        : run({ op: 'timer', command: 'start', task: last.id })
                    }
                  >
                    <Play fill="currentColor" />
                    {timer ? 'View timer' : 'Start timer'}
                  </Button>
                  <button className="ml-auto link" onClick={() => edit(last)}>
                    Open task
                    <ChevronRight />
                  </button>
                </div>
              </>
            ) : (
              <Empty>Start a task to pick up where you left off.</Empty>
            )}
          </section>
          <section className="panel pad">
            <Heading title="Weekly productivity">
              <button
                title="Toggle hours and completed tasks"
                className="muted"
                onClick={() => change(metric === 'hours' ? 'done' : 'hours')}
              >
                {metric === 'hours' ? <Timer /> : <ListChecks />}
                {metric === 'hours' ? 'Hours' : 'Tasks'}
              </button>
            </Heading>
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={week}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <YAxis
                    width={25}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--hover)' }}
                    contentStyle={{
                      background: 'var(--card)',
                      borderColor: 'var(--line)',
                      borderRadius: 8,
                    }}
                  />
                  <Bar dataKey={metric} radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false}>
                    {week.map((v, i) => (
                      <Cell key={v.name} fill={i === 6 ? '#6356e8' : '#b8b3fb'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="panel pad">
            <Heading title="Recent notes" to="/technical-notes" />
            {active(d.notes)
              .sort((a, b) => b.updated - a.updated)
              .slice(0, 5)
              .map((n) => (
                <button key={n.id} className="row projectstat" onClick={() => edit(n)}>
                  <FileText />
                  {n.title}
                  <small>{format(n.updated, 'MMM d')}</small>
                </button>
              ))}
            {!active(d.notes).length && <Empty>No notes yet</Empty>}
          </section>
        </div>
      </div>
    </div>
  )
}
