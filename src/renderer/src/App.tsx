import { Component, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useLocation, NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Inbox,
  CalendarDays,
  Sun,
  CalendarClock,
  Layers,
  Columns3,
  FolderKanban,
  Bug,
  Code2,
  NotebookText,
  Timer,
  BookOpen,
  ChartNoAxesCombined,
  Archive,
  Trash2,
  Settings,
  PanelLeft,
  ChevronRight,
  Minus,
  Square,
  X,
  Moon,
  Monitor,
  Search,
  Plus,
  Bell,
  Terminal,
  type LucideIcon,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { motion } from 'motion/react'
import { active, day, pref, run, useDesk, useUI, useData } from './lib/state'
import { themes, openTask, task } from '../../shared/model'
import { Button } from './components/ui/button'
import { Settings as Preferences, Notifications, Capture } from './features/Settings'
import { TimeTracking, TimerLabel, Reports } from './features/Productivity'
import { Library } from './features/Library'
import { Calendar } from './features/Calendar'
import { Commands } from './features/Commands'
import './editors.css'
import { Tasks } from './features/Tasks'
import { Dashboard } from './features/Dashboard'
import { Details } from './features/Details'
import { Menu } from './components/common'
import './workspace.css'
export const groups: Record<string, [string, LucideIcon][]> = {
  Workspace: [
    ['Dashboard', LayoutDashboard],
    ['Inbox', Inbox],
    ['Today', Sun],
    ['Upcoming', CalendarClock],
    ['All Tasks', Layers],
    ['Kanban', Columns3],
    ['Calendar', CalendarDays],
  ],
  Development: [
    ['Projects', FolderKanban],
    ['Bugs', Bug],
    ['Code Snippets', Code2],
    ['Technical Notes', NotebookText],
  ],
  Productivity: [
    ['Time Tracking', Timer],
    ['Daily Journal', BookOpen],
    ['Reports', ChartNoAxesCombined],
  ],
  System: [
    ['Archive', Archive],
    ['Trash', Trash2],
    ['Settings', Settings],
  ],
}
export const path = (s: string) => '/' + s.toLowerCase().replaceAll(' ', '-')
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="center">
        <h2>This view could not be displayed</h2>
        <Button
          onClick={() => {
            location.hash = '/dashboard'
            location.reload()
          }}
        >
          Return to dashboard
        </Button>
      </div>
    ) : (
      this.props.children
    )
  }
}
export function App() {
  const { data, error, refetch } = useDesk()
  const theme = data?.prefs.theme
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () =>
      document.documentElement.classList.toggle(
        'dark',
        theme === 'Dark' || (theme === 'System' && media.matches),
      )
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])
  if (error)
    return (
      <div className="center">
        <h2>Couldn’t read your workspace</h2>
        {String(error)}
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    )
  if (!data) return <div className="skeleton" />
  return (
    <>
      <Shell />
      <Toaster richColors theme={theme === 'System' ? 'system' : theme === 'Dark' ? 'dark' : 'light'} />
    </>
  )
}
function Shell() {
  const { prefs: p, tasks, projects, demo } = useData(),
    { set, edit: item, query, notifications } = useUI()
  const loc = useLocation(),
    go = useNavigate()
  const [section, [name, Icon]] = Object.entries(groups)
    .flatMap(([g, items]) => items.map((i) => [g, i] as const))
    .find(([, i]) => path(i[0]) === loc.pathname) ?? ['Workspace', groups.Workspace[0]]
  const [width, setWidth] = useState(p.width)
  const [, setDay] = useState(day())
  useEffect(() => {
    const tick = setInterval(() => setDay(day()), 60000)
    return () => clearInterval(tick)
  }, [])
  const counts: Record<string, number> = {
    Inbox: tasks.filter((t) => openTask(t) && !t.project).length,
    Today: tasks.filter((t) => openTask(t) && t.planned === day()).length,
    Bugs: tasks.filter((t) => openTask(t) && t.type === 'Bug').length,
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape')
        set({ edit: undefined, context: undefined, palette: false, notifications: false })
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [set])
  const Theme = { System: Monitor, Dark: Moon, Light: Sun }[p.theme]
  useEffect(() => {
    set({ query: '', context: undefined })
  }, [loc.pathname, set])
  if (loc.pathname === '/capture') return <Capture />
  return (
    <div className="shell" style={{ gridTemplateColumns: (p.sidebar ? 62 : width) + 'px 1fr' }}>
      <aside className={p.sidebar ? 'mini' : ''}>
        <div className="brand drag">
          <i>
            <Terminal />
          </i>
          <b>DevDesk</b>
        </div>
        <nav>
          {Object.entries(groups).map(([g, items]) => (
            <div key={g}>
              <h6>{g}</h6>
              {items.map(([label, Symbol]) => (
                <NavLink
                  title={label}
                  to={path(label)}
                  key={label}
                  className={name === label ? 'chosen' : ''}
                  onClick={() => set({ project: '' })}
                >
                  <Symbol />
                  <span>{label}</span>
                  {!!counts[label] && <small>{counts[label]}</small>}
                </NavLink>
              ))}
            </div>
          ))}
          {!!active(projects).length && (
            <div>
              <h6>Shortcuts</h6>
              {active(projects).map((x) => (
                <button
                  key={x.id}
                  title={x.title}
                  onClick={() => {
                    set({ project: x.id })
                    go('/projects')
                  }}
                >
                  <i className="dot" style={{ background: x.color }} />
                  <span className="truncate">{x.title}</span>
                </button>
              ))}
            </div>
          )}
        </nav>
        <button className="profile" onClick={() => go('/settings')}>
          <i>
            {p.name
              .split(' ')
              .map((x) => x[0])
              .join('')
              .slice(0, 2)}
          </i>
          <span>
            {p.name}
            <small>{demo ? 'Demo workspace' : 'Personal workspace'}</small>
          </span>
          <Settings />
        </button>
        {!p.sidebar && (
          <div
            className="resize"
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (e.buttons && e.currentTarget.hasPointerCapture(e.pointerId))
                setWidth(Math.max(185, Math.min(340, e.clientX)))
            }}
            onPointerUp={() => pref({ ...p, width })}
          />
        )}
      </aside>
      <div className="content">
        <header className="drag">
          <button title="Toggle sidebar" onClick={() => pref({ ...p, sidebar: !p.sidebar })}>
            <PanelLeft />
          </button>
          <span className="crumb">
            {section}
            <ChevronRight />
          </span>
          <strong>{name}</strong>
          <div className="grow" />
          <button className="activeclock" title="Time tracking" onClick={() => go('/time-tracking')}>
            <TimerLabel />
          </button>
          <button className="search" onClick={() => set({ palette: true })}>
            <Search />
            Search<kbd>Ctrl K</kbd>
          </button>
          <Button size="sm" onClick={() => set({ edit: task.parse({ title: 'New task' }) })}>
            <Plus />
            New task
          </Button>
          <button title="Notifications" onClick={() => set({ notifications: true })}>
            <Bell />
          </button>
          <button
            title={p.theme + ' theme'}
            onClick={() => pref({ ...p, theme: themes[(themes.indexOf(p.theme) + 1) % 3] })}
          >
            <Theme />
          </button>
          <div className="controls">
            {(
              [
                ['min', Minus],
                ['max', Square],
                ['close', X],
              ] as const
            ).map(([command, Symbol]) => (
              <button key={command} title={command} onClick={() => run({ op: 'window', command })}>
                <Symbol />
              </button>
            ))}
          </div>
        </header>
        <main key={loc.pathname}>
          <motion.div
            className="page"
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
          >
            {query && (
              <div className="row mb-3">
                <input value={query} onChange={(e) => set({ query: e.target.value })} />
                <button onClick={() => set({ query: '' })}>
                  <X />
                </button>
              </div>
            )}
            {name === 'Settings' ? (
              <Preferences />
            ) : name === 'Time Tracking' ? (
              <TimeTracking />
            ) : name === 'Reports' || name === 'Daily Journal' ? (
              <Reports key={name} journal={name === 'Daily Journal'} />
            ) : name === 'Calendar' ? (
              <Calendar />
            ) : ['Technical Notes', 'Code Snippets', 'Archive', 'Trash'].includes(name) ? (
              <Library name={name} />
            ) : name === 'Dashboard' ? (
              <Dashboard />
            ) : ['Today', 'All Tasks', 'Inbox', 'Upcoming', 'Kanban', 'Projects', 'Bugs'].includes(
                name,
              ) ? (
              <Tasks name={name} />
            ) : (
              <h1>
                <Icon />
                {name}
              </h1>
            )}
          </motion.div>
        </main>
      </div>
      {item && <Details item={item} key={item.id} />}
      {notifications && <Notifications />}
      <Commands />
      <Menu />
    </div>
  )
}
