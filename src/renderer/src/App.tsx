import { Component, useLayoutEffect, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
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
  X,
  type LucideIcon,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { motion, MotionConfig, AnimatePresence } from 'motion/react'
import { day, pref, useDesk, useUI, useData } from './lib/state'
import { openTask } from '../../shared/model'
import { Button } from './components/ui/button'
import { Settings as Preferences, Notifications, Capture } from './features/Settings'
import { TimeTracking, Reports } from './features/Productivity'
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
  useLayoutEffect(() => {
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
import { Glass, Toolbar, Sidebar, Wallpaper, themeStyle, Resize, spring } from './components/Glass'
import { Inspector, QuickAdd } from './features/Inspector'
function Shell() {
  const { prefs: p, tasks } = useData(),
    { set, edit: item, query, notifications, selectedId, focusMode } = useUI()
  const loc = useLocation()
  const [name, Icon] =
    Object.values(groups)
      .flat()
      .find(([label]) => path(label) === loc.pathname) ?? groups.Workspace[2]
  const [date, setDay] = useState(day())
  const visible = ['Today', 'All Tasks', 'Inbox', 'Upcoming', 'Bugs', 'Projects', 'Kanban'].includes(
    name,
  )
  const chosen = tasks.find((t) => t.id === selectedId && t.state === 'active')
  const selected =
    chosen ??
    (name === 'Today' && !p.inspectorClosed
      ? (tasks.find((t) => openTask(t) && t.status === 'In Progress' && t.planned === date) ??
        tasks.find((t) => openTask(t) && t.planned === date))
      : undefined)
  const focus = !!(focusMode && selected)
  const show = selected && visible && !p.inspectorClosed
  useEffect(() => {
    const tick = setInterval(() => setDay(day()), 60000)
    return () => clearInterval(tick)
  }, [])
  useEffect(() => {
    set({ query: '', context: undefined, selectedId: undefined, focusMode: false })
  }, [loc.pathname, set])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      const u = useUI.getState()
      if (u.quick) set({ quick: false })
      else if (u.palette || u.notifications || u.context || u.edit)
        set({ edit: undefined, context: undefined, palette: false, notifications: false })
      else if (u.focusMode) set({ focusMode: false })
      else if (show) {
        set({ selectedId: undefined })
        pref({ ...p, inspectorClosed: true })
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [set, p, show])
  if (loc.pathname === '/capture') return <Capture />
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          'shell ' +
          (p.reduceGlass ? 'opaque ' : '') +
          (p.sidebar ? 'compact ' : '') +
          (show ? 'inspecting ' : '') +
          (focus ? 'focusing' : '')
        }
        style={themeStyle(p.accent, p.width, p.inspectorWidth)}
      >
        <Wallpaper />
        {!focus && <Sidebar name={name} />}
        <div className="content">
          {!focus && <Toolbar name={name} taskId={show ? selected.id : undefined} />}
          <div className="panes">
            <Glass kind="content" className="workspace">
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
            </Glass>
            <AnimatePresence>
              {show && (
                <motion.div
                  className="side-pane"
                  key="inspector"
                  initial={{ opacity: 0, x: 22 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={spring}
                >
                  {!focus && <Resize right />}
                  <Glass kind="inspector">
                    <Inspector t={selected} key={selected.id} />
                  </Glass>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        {item && <Details item={item} key={item.id} />}
        {notifications && <Notifications />}
        <Commands />
        <Menu />
        <QuickAdd />
      </div>
    </MotionConfig>
  )
}
