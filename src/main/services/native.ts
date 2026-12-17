import {
  app,
  dialog,
  globalShortcut,
  Menu,
  nativeImage,
  Notification,
  powerMonitor,
  shell,
  Tray,
  type BrowserWindow,
} from 'electron'
import { join, isAbsolute } from 'node:path'
import { statSync, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import type { Store } from '../database/store'
import { track } from './time'
import type { Prefs, Entry } from '../../shared/model'
export async function folderOpen(store: Store, id: string, editor: boolean, win: BrowserWindow) {
  const path = store.data().projects.find((p) => p.id === id)?.directory
  if (!path || !isAbsolute(path) || path.startsWith('\\\\') || !statSync(path).isDirectory())
    throw Error('Choose a local folder in the project settings')
  const result = await dialog.showMessageBox(win, {
    type: 'question',
    message: 'Open this folder in ' + (editor ? 'Visual Studio Code' : 'your file manager') + '?',
    detail: path,
    buttons: ['Open', 'Cancel'],
    cancelId: 1,
  })
  if (result.response !== 0) return
  if (!editor) {
    const error = await shell.openPath(path)
    if (error) throw Error(error)
    return
  }
  const bins =
    process.platform === 'win32'
      ? [
          join(process.env.LOCALAPPDATA!, 'Programs', 'Microsoft VS Code', 'Code.exe'),
          join(process.env.ProgramFiles!, 'Microsoft VS Code', 'Code.exe'),
        ]
      : [
          '/Applications/Visual Studio Code.app/Contents/MacOS/Electron',
          '/usr/bin/code',
          '/snap/bin/code',
        ]
  const exe = bins.find((x) => existsSync(x))
  if (!exe) throw Error('VS Code was not found in its standard installation folders')
  await new Promise<void>((ok, fail) => {
    const proc = spawn(exe, [path], { detached: true, stdio: 'ignore', shell: false })
    proc.once('error', fail)
    proc.once('spawn', () => {
      proc.unref()
      ok()
    })
  })
}
export class Native {
  tray: Tray
  private key = ''
  private clock: NodeJS.Timeout
  private last = ''
  private tickAt = Date.now()
  constructor(
    icon: string,
    readonly store: () => Store,
    readonly show: () => void,
    readonly capture: () => void,
    readonly refresh: () => void,
  ) {
    this.tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 20, height: 20 }))
    this.tray.on('click', show)
    powerMonitor.on('resume', () => this.review())
    this.review()
    this.tick()
    this.clock = setInterval(() => this.tick(), 5000)
    app.on('will-quit', () => {
      clearInterval(this.clock)
      globalShortcut.unregisterAll()
      this.tray.destroy()
    })
  }
  configure(p: Prefs) {
    if ((app.isPackaged || !process.env.DEVDESK_TEST_DIR) && this.key !== p.capture) {
      if (p.capture && !globalShortcut.register(p.capture, this.capture))
        throw Error('Quick capture shortcut is unavailable')
      if (this.key) globalShortcut.unregister(this.key)
      this.key = p.capture
    }
    if (app.isPackaged && ['win32', 'darwin'].includes(process.platform))
      app.setLoginItemSettings({ openAtLogin: p.startup })
  }
  review() {
    if (
      this.store().db.open &&
      this.store().run("UPDATE time_entries SET review=1 WHERE mode='running'").changes
    )
      this.refresh()
  }
  notify(title: string, body: string) {
    if (!Notification.isSupported()) return
    const n = new Notification({ title, body })
    n.on('click', this.show)
    n.show()
  }
  tick() {
    try {
      const now = Date.now(),
        s = this.store()
      if (!s.db.open) return
      if (now - this.tickAt > 120000) this.review()
      this.tickAt = now
      const due = s.rows<{ id: string; title: string }>(
        "SELECT id,title FROM reminders JOIN tasks ON tasks.id=reminders.task WHERE at<=? AND sent=0 AND state='active' AND status NOT IN ('Done','Cancelled')",
        now,
      )
      for (const t of due) {
        this.notify('Task reminder', t.title)
        s.run('UPDATE reminders SET sent=1 WHERE task=?', t.id)
      }
      if (due.length) this.refresh()
      let e = s.rows<Entry>("SELECT * FROM time_entries WHERE mode!='stopped'")[0]
      const minutes = e ? Math.floor(((e.end ?? now) - e.start) / 60000) : 0
      if (e?.mode === 'running' && ((e.duration && minutes >= e.duration) || minutes >= 720)) {
        if (minutes >= 720) this.review()
        track(s, { op: 'timer', command: 'pause', task: null })
        this.notify(
          'Timer paused',
          minutes >= 720 ? 'Review your long time entry.' : 'Focus session finished. Time for a break.',
        )
        this.refresh()
        e = { ...e, mode: 'paused' }
      }
      const title = e
        ? (e.mode === 'paused' ? 'Paused · ' : '') + minutes + ' min · ' + e.title
        : 'DevDesk'
      if (title === this.last) return
      this.last = title
      this.tray.setToolTip(title.slice(0, 110))
      const control = (command: 'pause' | 'resume' | 'stop') => () => {
        try {
          track(this.store(), { op: 'timer', command, task: null })
          this.refresh()
          this.tick()
        } catch {
          this.show()
        }
      }
      this.tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: 'Open DevDesk', click: this.show },
          { label: 'Quick task', click: this.capture },
          ...(e
            ? [
                { label: title, enabled: false },
                {
                  label: e.mode === 'paused' ? 'Resume' : 'Pause',
                  click: control(e.mode === 'paused' ? 'resume' : 'pause'),
                },
                { label: 'Stop timer', click: control('stop') },
              ]
            : []),
          { label: 'Quit DevDesk', click: () => app.quit() },
        ]),
      )
    } catch (error) {
      console.error('Reminder check failed', error)
    }
  }
}
