import { z } from 'zod'
export const statuses = [
  'Backlog',
  'Todo',
  'In Progress',
  'In Review',
  'Testing',
  'Blocked',
  'Done',
  'Cancelled',
] as const
export const types = [
  'Feature',
  'Bug',
  'Improvement',
  'Research',
  'Meeting',
  'Documentation',
  'Maintenance',
  'Support',
  'Code Review',
  'Deployment',
] as const
export const priorities = ['Urgent', 'High', 'Medium', 'Low', 'No Priority'] as const
export const themes = ['Light', 'Dark', 'System'] as const
export const languages = [
  'C#',
  'SQL',
  'JavaScript',
  'TypeScript',
  'Python',
  'Delphi',
  'Pascal',
  'HTML',
  'CSS',
  'JSON',
  'Bash',
  'PowerShell',
] as const
const str = z.string().max(5000).default(''),
  body = z.string().max(12000000).default(''),
  date = z.union([z.iso.date(), z.literal('')]).default(''),
  id = z.uuid(),
  ref = id.nullable().default(null),
  list = z.array(id).default([]),
  num = z.int().nonnegative(),
  tags = z.array(z.string().trim().min(1).max(100)).max(100).default([])
const base = {
  id: id.default(() => crypto.randomUUID()),
  title: z.string().trim().min(1).max(300),
  state: z.enum(['active', 'archive', 'trash']).default('active'),
  created: num.default(() => Date.now()),
  updated: num.default(() => Date.now()),
  description: body,
}
export const bug = z.object({
  severity: z.enum(['Critical', 'Major', 'Minor', 'Trivial']).default('Major'),
  environment: str,
  version: str,
  steps: str,
  expected: str,
  actual: str,
  error: str,
  stack: body,
  root: str,
  solution: str,
  resolution: date,
})
export const task = z.object({
  ...base,
  kind: z.literal('task').default('task'),
  type: z.enum(types).default('Feature'),
  priority: z.enum(priorities).default('Medium'),
  project: ref,
  parent: ref,
  status: z.enum(statuses).default('Todo'),
  planned: date,
  due: date,
  dueTime: z.union([z.iso.time({ precision: -1 }), z.literal('')]).default(''),
  start: date,
  estimate: num.max(1000000).default(0),
  tags,
  position: z.int().default(() => Date.now()),
  completed: num.nullable().default(null),
  important: date,
  dependencies: list,
  checklist: z.array(z.object({ label: z.string().max(500), done: z.boolean() })).default([]),
  blocker: str,
  next: str,
  urls: str,
  branch: str,
  commits: str,
  ticket: str,
  files: z.array(z.string()).default([]),
  reminder: num.nullable().default(null),
  repeat: z.enum(['None', 'Daily', 'Weekly', 'Monthly']).default('None'),
  bug: bug.default(bug.parse({})),
})
export const project = z.object({
  ...base,
  kind: z.literal('project').default('project'),
  color: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .default('#7164ea'),
  icon: str,
  status: z.enum(['Active', 'On hold', 'Completed']).default('Active'),
  start: date,
  target: date,
  repo: str,
  directory: str,
  stack: str,
  links: str,
})
export const note = z.object({
  ...base,
  kind: z.literal('note').default('note'),
  body,
  tags,
  project: ref,
  pinned: z.boolean().default(false),
  folder: str,
  related: list,
})
export const snippet = z.object({
  ...base,
  kind: z.literal('snippet').default('snippet'),
  body,
  tags,
  project: ref,
  favorite: z.boolean().default(false),
  category: str,
  language: z.enum(languages).default('TypeScript'),
})
export const record = z.discriminatedUnion('kind', [task, project, note, snippet])
export type Item = z.infer<typeof record>
export type Task = z.infer<typeof task>
export type Project = z.infer<typeof project>
export type Note = z.infer<typeof note>
export type Snippet = z.infer<typeof snippet>
export const entry = z.object({
  id,
  task: ref,
  title: str,
  projectName: str,
  start: num,
  end: num.nullable(),
  mode: z.enum(['running', 'paused', 'stopped']),
  duration: num,
  review: num,
})
export type Entry = z.infer<typeof entry>
export type Activity = { id: number; at: number; event: string; task: string | null; snapshot: Task }
export const shortcuts = {
  'Command palette': 'Ctrl+k',
  'New task': 'Ctrl+n',
  'New note': 'Ctrl+Shift+n',
  Find: 'Ctrl+f',
  Dashboard: 'Ctrl+1',
  Today: 'Ctrl+2',
  Kanban: 'Ctrl+3',
  Calendar: 'Ctrl+4',
  Settings: 'Ctrl+,',
}
export const prefs = z.object({
  name: z.string().trim().min(1).max(60).default('Alex'),
  theme: z.enum(themes).default('System'),
  tray: z.boolean().default(true),
  startup: z.boolean().default(false),
  capture: z.string().max(60).default('CommandOrControl+Alt+N'),
  focus: num.min(1).max(480).default(25),
  keys: z.record(z.string(), z.string().max(60)).default(shortcuts),
  filters: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  collapsed: z.array(z.string()).default([]),
  inspectorWidth: z.number().min(320).max(460).default(358),
  inspectorClosed: z.boolean().default(false),
  folded: z.array(z.string()).default([]),
  wallpaper: z
    .enum(['Liquid Glass', 'Blue', 'Purple', 'Neutral', 'Custom', 'Solid'])
    .default('Liquid Glass'),
  background: z
    .string()
    .max(12000000)
    .regex(/^$|^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/)
    .default(''),
  reduceGlass: z.boolean().default(false),
  accent: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .default('#007aff'),
  sidebar: z.boolean().default(false),
  width: num.max(340).min(185).default(222),
})
export type Prefs = z.infer<typeof prefs>
export type Data = {
  tasks: Task[]
  projects: Project[]
  notes: Note[]
  snippets: Snippet[]
  activities: Activity[]
  progress: { task: string; at: number; body: string }[]
  entries: Entry[]
  journals: Record<string, string>
  reports: Record<string, string>
  prefs: Prefs
  demo: boolean
}
export const action = z.discriminatedUnion('op', [
  z.object({ op: z.literal('save'), items: z.array(record).max(5000) }),
  z.object({ op: z.literal('purge'), item: record }),
  z.object({ op: z.literal('progress'), id, body: z.string().trim().min(1).max(5000) }),
  z.object({ op: z.literal('write'), kind: z.enum(['journal', 'report']), key: str, body }),
  z.object({ op: z.literal('prefs'), value: prefs }),
  z.object({
    op: z.literal('timer'),
    command: z.enum(['start', 'pause', 'resume', 'stop']),
    task: ref,
    duration: num.max(480).optional(),
  }),
  z.object({ op: z.literal('time'), value: entry, remove: z.boolean().optional() }),
  z.object({ op: z.literal('workspace'), demo: z.boolean(), remove: z.boolean().optional() }),
  z.object({ op: z.literal('backup'), restore: z.boolean() }),
  z.object({ op: z.literal('url'), href: z.url().max(4096) }),
  z.object({ op: z.literal('open'), id, editor: z.boolean() }),
  z.object({ op: z.literal('export'), format: z.enum(['pdf', 'md', 'csv', 'json']), body }),
  z.object({ op: z.literal('window'), command: z.enum(['min', 'max', 'close', 'capture', 'show']) }),
])
export type Action = z.infer<typeof action>
export const picker = z.enum(['directory', 'file', 'image', 'json'])
export interface Bridge {
  load: () => Promise<Data>
  run: (a: Action) => Promise<void>
  pick: (type: z.infer<typeof picker>) => Promise<string>
  search: (text: string) => Promise<string[]>
  listen: (fn: () => void) => () => void
}
export const openTask = (t: Task) => t.state === 'active' && !['Done', 'Cancelled'].includes(t.status)
export const elapsed = (e: Entry, now: number) => Math.max(0, (e.end ?? now) - e.start)
