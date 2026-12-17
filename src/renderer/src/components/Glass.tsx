import { useRef, type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import {
  Layers,
  PanelLeft,
  ChevronDown,
  Plus,
  Settings,
  List,
  Columns3,
  CalendarDays,
  Play,
  Pause,
  Timer,
  Search,
  Bell,
  Moon,
  Sun,
  Minus,
  Square,
  X,
} from 'lucide-react'
import { active, useUI, useData, day, pref, run } from '@/lib/state'
import { openTask, project } from '../../../shared/model'
import { TimerLabel } from '@/features/Productivity'
import { groups, path } from '@/App'
import { edit, newTask } from './common'
export const spring = { type: 'spring', stiffness: 350, damping: 30, mass: 0.8 } as const
export function Glass({
  children,
  kind,
  className = '',
}: {
  kind: 'surface' | 'content' | 'inspector' | 'control' | 'overlay'
  children: ReactNode
  className?: string
}) {
  const frame = useRef(0)
  return (
    <div
      className={'glass glass-' + kind + ' ' + className}
      onPointerMove={(e) => {
        const el = e.currentTarget,
          x = e.clientX,
          y = e.clientY
        if (frame.current || e.pointerType === 'touch') return
        frame.current = requestAnimationFrame(() => {
          frame.current = 0
          const rect = el.getBoundingClientRect()
          el.style.setProperty('--mx', x - rect.left + 'px')
          el.style.setProperty('--my', y - rect.top + 'px')
        })
      }}
    >
      {children}
    </div>
  )
}
export function Wallpaper() {
  const { prefs: p } = useData()
  return (
    <div
      aria-hidden
      className="wallpaper"
      data-wall={p.wallpaper}
      style={
        p.wallpaper === 'Custom' && p.background
          ? { backgroundImage: 'url(' + p.background + ')' }
          : undefined
      }
    >
      <svg viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="wave" x1="0" y1="0" x2=".85" y2="1">
            <stop stopColor="#fff" stopOpacity=".75" />
            <stop offset=".08" stopColor="#fff" stopOpacity=".03" />
            <stop offset=".72" stopColor="#207af3" stopOpacity=".6" />
            <stop offset=".98" stopColor="#5ee9ff" stopOpacity=".63" />
            <stop offset="1" stopColor="#fff" stopOpacity=".85" />
          </linearGradient>
        </defs>
        <g fill="url(#wave)" stroke="#fff8" strokeWidth="3">
          <path d="M-90 820C170 120 500 700 920 -20S140 -440 -90 60Z" />
          <path d="M-80 975C120 470 700 1090 1530 95V970Z" />
          <path d="M-70 925Q1000 925 1510 460V990Z" />
        </g>
      </svg>
    </div>
  )
}
export function Resize({ right = false }: { right?: boolean }) {
  const { prefs: p } = useData()
  const key = right ? 'inspectorWidth' : 'width'
  const clamp = (n: number) => Math.min(right ? 460 : 340, Math.max(right ? 320 : 185, n))
  return (
    <div
      role="separator"
      aria-label={right ? 'Inspector width' : 'Sidebar width'}
      aria-orientation="vertical"
      aria-valuenow={p[key]}
      tabIndex={0}
      className={'edge ' + (right ? 'left-edge' : '')}
      onKeyDown={(e) => {
        if (['ArrowLeft', 'ArrowRight'].includes(e.key))
          pref({ ...p, [key]: clamp(p[key] + ((e.key === 'ArrowLeft') === right ? 10 : -10)) })
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        document.body.classList.add('resizing')
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          document.documentElement.style.setProperty(
            '--' + key,
            clamp((right ? innerWidth - e.clientX : e.clientX) - 16) + 'px',
          )
      }}
      onLostPointerCapture={() => {
        document.body.classList.remove('resizing')
        const style = document.documentElement.style
        const value = parseInt(style.getPropertyValue('--' + key))
        if (value) pref({ ...p, [key]: value }).then(() => style.removeProperty('--' + key))
      }}
    />
  )
}
export function Sidebar({ name }: { name: string }) {
  const { prefs: p, tasks, projects, demo } = useData(),
    go = useNavigate(),
    { set, project: id } = useUI()
  const counts: Record<string, number> = { Inbox: 0, Today: 0, Bugs: 0 }
  const today = day()
  for (const t of tasks.filter(openTask)) {
    if (t.project) counts[t.project] = (counts[t.project] || 0) + 1
    else counts.Inbox++
    if (t.planned === today) counts.Today++
    if (t.type === 'Bug') counts.Bugs++
  }
  function link(label: string, icon: ReactNode, pid = '') {
    const current = pid
      ? name === 'Projects' && id === pid
      : label === name && !(label === 'Projects' && id)
    const count = counts[pid || label]
    return (
      <button
        key={pid || label}
        title={label}
        role="link"
        aria-current={current ? 'page' : undefined}
        className={current ? 'chosen' : ''}
        onClick={() => {
          set({ project: pid, selectedId: undefined })
          go(path(pid ? 'Projects' : label))
        }}
      >
        {current && <motion.i className="selection" layoutId="navigation" transition={spring} />}
        {icon}
        <span className="truncate">{label}</span>
        {!!count && (
          <motion.small key={count} initial={{ scale: 0.7 }} animate={{ scale: 1 }}>
            {count}
          </motion.small>
        )}
      </button>
    )
  }
  return (
    <aside className={p.sidebar ? 'mini' : ''}>
      <Glass kind="surface" className="rail">
        <div className="brand drag">
          <i>
            <Layers />
          </i>
          <b>DevDesk</b>
          {!p.sidebar && (
            <button title="Collapse sidebar" onClick={() => pref({ ...p, sidebar: true })}>
              <PanelLeft />
            </button>
          )}
        </div>
        <nav>
          {['Workspace', 'Development', 'Projects', 'Productivity', 'System'].map((g) => {
            const folded = p.folded.includes(g)
            return (
              <div key={g} className={'group-' + g}>
                <div className="rail-label">
                  <button
                    aria-expanded={!folded}
                    onClick={() =>
                      pref({ ...p, folded: folded ? p.folded.filter((v) => v !== g) : [...p.folded, g] })
                    }
                  >
                    {g}
                    <ChevronDown style={{ rotate: folded ? '-90deg' : '0deg' }} />
                  </button>
                  {g === 'Projects' && (
                    <button
                      title="Add project"
                      onClick={() => edit(project.parse({ title: 'New project' }))}
                    >
                      <Plus />
                    </button>
                  )}
                </div>
                {(!folded || p.sidebar) &&
                  (g === 'Projects'
                    ? active(projects).map((x) =>
                        link(x.title, <i className="dot" style={{ background: x.color }} />, x.id),
                      )
                    : groups[g].map(([label, Icon]) => link(label, <Icon />)))}
              </div>
            )
          })}
        </nav>
        <button className="profile" title="Workspace settings" onClick={() => go('/settings')}>
          <i>
            {p.name
              .split(' ')
              .map((s) => s[0])
              .join('')
              .slice(0, 2)}
          </i>
          <span className="truncate">
            {p.name}
            <small>{demo ? 'Demo workspace' : 'Personal workspace'}</small>
          </span>
          <Settings />
        </button>
      </Glass>
      {!p.sidebar && <Resize />}
    </aside>
  )
}
export function TimerControl({ taskId }: { taskId?: string } = {}) {
  const { entries } = useData(),
    { selectedId } = useUI(),
    go = useNavigate()
  const current = entries.find((e) => e.mode !== 'stopped'),
    running = current?.mode === 'running'
  return (
    <Glass kind="control" className="clockpill">
      <button
        className={current ? 'activeclock' : 'idleclock'}
        title="Time tracking"
        onClick={() => go('/time-tracking')}
      >
        {current ? (
          <TimerLabel />
        ) : (
          <span className="row">
            <Timer />
            00:00:00
          </span>
        )}
      </button>
      <button
        title={running ? 'Pause timer' : current ? 'Resume timer' : 'Start timer'}
        onClick={() =>
          run({
            op: 'timer',
            command: running ? 'pause' : current ? 'resume' : 'start',
            task: taskId ?? selectedId ?? null,
          })
        }
      >
        {running ? <Pause /> : <Play fill="currentColor" />}
      </button>
    </Glass>
  )
}
export function Toolbar({ name, taskId }: { name: string; taskId?: string }) {
  const { prefs: p } = useData(),
    { set } = useUI(),
    go = useNavigate()
  const dark =
    p.theme === 'Dark' || (p.theme === 'System' && matchMedia('(prefers-color-scheme: dark)').matches)
  const view = ['Calendar', 'Kanban'].includes(name) ? name : 'All Tasks'
  return (
    <header className="drag">
      <strong className="sr-only">{name}</strong>
      <button className="orb" title="Toggle sidebar" onClick={() => pref({ ...p, sidebar: !p.sidebar })}>
        <PanelLeft />
      </button>
      <Glass kind="control" className="segments">
        {(
          [
            ['All Tasks', List],
            ['Kanban', Columns3],
            ['Calendar', CalendarDays],
          ] as const
        ).map(([v, Icon]) => (
          <button
            key={v}
            title={v + ' view'}
            aria-pressed={v === view}
            onClick={() => {
              set({ project: '' })
              go(path(v))
            }}
          >
            {view === v && <motion.i className="selection" layoutId="view" transition={spring} />}
            <Icon />
          </button>
        ))}
      </Glass>
      <button className="search orb" title="Search workspace" onClick={() => set({ palette: true })}>
        <Search />
        <span>Search workspace</span>
        <kbd>Ctrl K</kbd>
      </button>
      <TimerControl taskId={taskId} />
      <button className="orb" title="Notifications" onClick={() => set({ notifications: true })}>
        <Bell />
      </button>
      <button
        className="orb"
        title="Switch theme"
        onClick={() =>
          pref({ ...p, theme: document.documentElement.classList.contains('dark') ? 'Light' : 'Dark' })
        }
      >
        {dark ? <Sun /> : <Moon />}
      </button>
      <button
        className="primary newtask"
        title="New task"
        onClick={() => edit(newTask(name === 'Today' ? { planned: day() } : {}))}
      >
        <Plus />
        <span>New task</span>
      </button>
      <div className="controls">
        {(
          [
            ['min', Minus],
            ['max', Square],
            ['close', X],
          ] as const
        ).map(([command, Icon]) => (
          <button key={command} title={command} onClick={() => run({ op: 'window', command })}>
            <Icon />
          </button>
        ))}
      </div>
    </header>
  )
}
export function themeStyle(accent: string, width: number, inspector: number) {
  const rgb = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16))
  const intensity = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
  return {
    '--blue': intensity > 165 ? 'color-mix(in srgb,' + accent + ' 55%,#13213d)' : accent,
    '--railWidth': width + 'px',
    '--detailWidth': inspector + 'px',
  } as CSSProperties
}
