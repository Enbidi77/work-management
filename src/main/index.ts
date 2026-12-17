import { app, BrowserWindow, ipcMain, dialog, session, screen, shell } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Native, folderOpen } from './services/native'
import { automatic, restore } from './services/backup'
import { renameSync, readFileSync, statSync, existsSync, writeFileSync, rmSync } from 'node:fs'
import { z } from 'zod'
import { action, picker, type Action } from '../shared/model'
import { track } from './services/time'
import { exportFile } from './services/export'
import { Repository } from './database/repository'
import { seed } from './database/demo'
import { Store } from './database/store'
app.setName('DevDesk')
if (process.env.DEVDESK_TEST_DIR && !app.isPackaged)
  app.setPath('userData', process.env.DEVDESK_TEST_DIR)
const home = app.getPath('userData')
const migrations = app.isPackaged
  ? join(process.resourcesPath, 'migrations')
  : join(app.getAppPath(), 'src/main/database/migrations')
const url =
  (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) ||
  pathToFileURL(join(__dirname, '../renderer/index.html')).href
const icon = join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'resources/icon.png')
let store: Store
let main: BrowserWindow
let native: Native
let quick: BrowserWindow | undefined
function capture() {
  if (quick) {
    quick.show()
    quick.focus()
    return
  }
  quick = create(true)
  quick.on('closed', () => {
    quick = undefined
  })
}
function configure() {
  try {
    native.configure(store.pref())
  } catch {
    native.notify('Shortcut unavailable', 'Choose another quick capture shortcut in Settings.')
  }
}
function openStore(demo: boolean) {
  const path = join(home, demo ? 'demo.sqlite' : 'devdesk.sqlite')
  if (!existsSync(path) && existsSync(path + '.previous')) renameSync(path + '.previous', path)
  const db = new Store(path, migrations, demo)
  seed(db)
  return db
}
function remember() {
  const marker = join(home, 'personal')
  if (store.demo) rmSync(marker, { force: true })
  else writeFileSync(marker, '1')
}
let busy = false,
  switching = false
async function backup() {
  if (busy || !store.db.open) return
  busy = true
  try {
    await automatic(store)
  } catch (e) {
    console.error(e)
    native.notify('Backup failed', 'Check available disk space and permissions.')
  } finally {
    busy = false
  }
}
async function databaseChange(a: Extract<Action, { op: 'backup' | 'workspace' }>, win: BrowserWindow) {
  if (busy) throw Error('Backup in progress. Try again shortly.')
  busy = true
  try {
    if (a.op === 'backup' && !a.restore) {
      const { filePath } = await dialog.showSaveDialog(win, {
        defaultPath: 'DevDesk-' + Date.now() + '.sqlite',
        filters: [{ name: 'SQLite', extensions: ['sqlite'] }],
      })
      if (filePath) {
        if (!filePath.endsWith('.sqlite') || existsSync(filePath))
          throw Error('Choose a new .sqlite file')
        await store.db.backup(filePath)
        native.notify('Backup complete', 'Your workspace was backed up.')
      }
      return
    }
    if (store.data().entries.some((e) => e.mode !== 'stopped'))
      throw Error('Stop your timer before changing databases')
    switching = true
    const old = store
    if (a.op === 'workspace') {
      if (a.demo === old.demo) return
      store = openStore(a.demo)
      remember()
      old.db.close()
      if (a.remove && old.demo) rmSync(old.path, { force: true })
    } else {
      const { filePaths } = await dialog.showOpenDialog(win, {
        properties: ['openFile'],
        filters: [{ name: 'DevDesk backup', extensions: ['sqlite'] }],
      })
      if (!filePaths[0]) return
      if (
        (
          await dialog.showMessageBox(win, {
            message: 'Replace the current workspace with this backup?',
            detail: 'A safety backup will be saved first.',
            buttons: ['Restore', 'Cancel'],
            cancelId: 1,
          })
        ).response !== 0
      )
        return
      try {
        store = await restore(old, filePaths[0], migrations)
      } catch (e) {
        if (!old.db.open) store = openStore(old.demo)
        throw e
      }
    }
    quick?.close()
    configure()
    native.review()
    native.tick()
    main.reload()
    setTimeout(() => void backup(), 1000)
  } finally {
    busy = false
    switching = false
  }
}
function show() {
  if (main.isMinimized()) main.restore()
  main.show()
  main.focus()
}
function create(capture = false) {
  const win = new BrowserWindow({
    width: capture ? 600 : 1390,
    height: capture ? 184 : 904,
    minWidth: capture ? 460 : 900,
    minHeight: capture ? 160 : 610,
    show: false,
    icon,
    frame: false,
    backgroundColor: '#f9faff',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.once('ready-to-show', () => win.show())
  void win.loadURL(url + (capture ? '#/capture' : ''))
  return win
}
function changed() {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('changed')
}
async function execute(a: Action, win: BrowserWindow) {
  switch (a.op) {
    case 'save':
      new Repository(store).save(a.items)
      break
    case 'progress':
      new Repository(store).progress(a.id, a.body)
      break
    case 'purge':
      new Repository(store).purge(a.item)
      break
    case 'export':
      return exportFile(win, a)
    case 'timer':
    case 'time':
      track(store, a)
      break
    case 'write':
      store.run(
        a.kind === 'journal'
          ? 'INSERT OR REPLACE INTO daily_journals VALUES(?,?)'
          : 'INSERT OR REPLACE INTO reports VALUES(?,?)',
        a.key,
        a.body,
      )
      break
    case 'workspace':
    case 'backup':
      return databaseChange(a, win)
    case 'url': {
      const link = new URL(a.href)
      if (!['http:', 'https:'].includes(link.protocol) || link.username || link.password)
        throw Error('Use an HTTP or HTTPS link without credentials')
      const choice = await dialog.showMessageBox(win, {
        type: 'question',
        message: 'Open in your default browser?',
        detail: link.href,
        buttons: ['Open', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
      })
      if (choice.response === 0) await shell.openExternal(link.href)
      return
    }
    case 'open':
      return folderOpen(store, a.id, a.editor, win)
    case 'prefs':
      native.configure(a.value)
      store.setPref(a.value)
      break
    case 'window':
      switch (a.command) {
        case 'min':
          return win.minimize()
        case 'max':
          return win.isMaximized() ? win.unmaximize() : win.maximize()
        case 'close':
          return win.close()
        case 'show':
          return show()
        case 'capture':
          capture()
          return
      }
      break
    default:
      throw Error('Unsupported operation')
  }
  changed()
  native.tick()
}
function boot() {
  const demo = !existsSync(join(home, 'personal'))
  store = openStore(demo)
  app.setAppUserModelId('local.devdesk.desktop')
  if (app.isPackaged)
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
      (_details, cb) => cb({ cancel: true }),
    )
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  for (const channel of ['load', 'run', 'search', 'pick'])
    ipcMain.handle(channel, async (e, data: unknown) => {
      const win = BrowserWindow.fromWebContents(e.sender)
      if (
        !win ||
        e.senderFrame !== e.sender.mainFrame ||
        new URL(e.senderFrame.url).href.split('#')[0] !== new URL(url).href.split('#')[0]
      )
        throw Error('Access denied')
      if (channel === 'load') return store.data()
      if (channel === 'run') {
        const a = action.parse(data)
        if (switching && a.op !== 'window')
          throw Error('Workspace is being replaced. Retry in a moment.')
        return execute(a, win)
      }
      if (channel === 'search') return store.search(z.string().max(500).parse(data))
      const type = picker.parse(data)
      const file = (
        await dialog.showOpenDialog(win, {
          properties: [type === 'directory' ? 'openDirectory' : 'openFile'],
          filters:
            type === 'image'
              ? [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
              : type === 'json'
                ? [{ name: 'Snippets', extensions: ['json'] }]
                : [],
        })
      ).filePaths[0]
      if (!file) return ''
      if (type === 'file' || type === 'directory') return file
      if (statSync(file).size > 8000000) throw Error('Select a file under 8 MB')
      if (type === 'json') return readFileSync(file, 'utf8')
      const ext = file.split('.').pop()?.toLowerCase()
      if (!ext || !['jpg', 'jpeg', 'webp', 'png'].includes(ext)) throw Error('Unsupported image')
      return 'data:image/' + ext + ';base64,' + readFileSync(file).toString('base64')
    })
  main = create()
  const bounds = join(home, 'window.json')
  try {
    const b = z
      .object({ x: z.int(), y: z.int(), width: z.int().min(900), height: z.int().min(610) })
      .parse(JSON.parse(readFileSync(bounds, 'utf8')))
    const area = screen.getDisplayMatching(b).workArea
    if (
      b.x + b.width > area.x + 100 &&
      b.x < area.x + area.width - 100 &&
      b.y >= area.y &&
      b.y < area.y + area.height - 80
    )
      main.setBounds(b)
  } catch {
    /* First launch or disconnected monitor */
  }
  main.on('minimize', () => {
    if (store.pref().tray) main.hide()
  })
  main.on('close', () => {
    try {
      writeFileSync(bounds, JSON.stringify(main.getNormalBounds()))
    } catch {
      console.warn('Could not save window bounds')
    }
    quick?.close()
  })
  native = new Native(icon, () => store, show, capture, changed)
  configure()
  void backup()
  setInterval(() => void backup(), 3600000)
  app.on('second-instance', show)
  app.on('activate', show)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => store.db.close())
}
if (!app.requestSingleInstanceLock()) app.quit()
else
  app
    .whenReady()
    .then(boot)
    .catch((e) => {
      dialog.showErrorBox('DevDesk could not open', String(e) + '\nYour workspace is in ' + home)
      app.quit()
    })
