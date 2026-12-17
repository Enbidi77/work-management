import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { Plus, X } from 'lucide-react'
import { themes, openTask, shortcuts } from '../../../shared/model'
import { useData, useUI, pref, run, save } from '@/lib/state'
import { edit, Empty, Modal, newTask, Options, overdue, Heading } from '@/components/common'
import { Button } from '@/components/ui/button'
export function Settings() {
  const d = useData(),
    [p, change] = useState(d.prefs),
    go = useNavigate()
  async function workspace(remove = false) {
    if (
      remove &&
      !confirm('Remove the demo database and its changes? Your personal workspace stays intact.')
    )
      return
    if (await run({ op: 'workspace', demo: !d.demo, remove })) {
      useUI.getState().set({ project: '' })
      go('/today')
    }
  }
  return (
    <div className="stack">
      <h1>Settings</h1>
      <section className="panel pad stack">
        <Heading title="Workspace" />
        <p>
          {d.demo
            ? 'Demo workspace · Changes here stay separate from your personal data.'
            : 'Personal workspace · All data lives on this computer.'}
        </p>
        <div className="row">
          <Button onClick={() => workspace()}>
            {d.demo ? 'Open personal workspace' : 'Open demo workspace'}
          </Button>
          {d.demo && (
            <Button variant="destructive" onClick={() => workspace(true)}>
              Remove demo data
            </Button>
          )}
        </div>
      </section>
      <form
        className="panel pad stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await pref(p)) toast.success('Preferences saved')
        }}
      >
        <h2>Preferences</h2>
        <div className="fields">
          <label>
            Wallpaper
            <Options
              values={['Liquid Glass', 'Blue', 'Purple', 'Neutral', 'Custom', 'Solid']}
              value={p.wallpaper}
              onChange={(v) => change({ ...p, wallpaper: v as typeof p.wallpaper })}
            />
          </label>
          <label>
            Accent color
            <input
              type="color"
              value={p.accent}
              onChange={(e) => change({ ...p, accent: e.target.value })}
            />
          </label>
        </div>
        {p.wallpaper === 'Custom' && (
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                const background = await window.desk.pick('image')
                if (background) change({ ...p, background })
              } catch (e) {
                toast.error(String(e))
              }
            }}
          >
            {p.background ? 'Replace wallpaper' : 'Choose local image'}
          </Button>
        )}
        <label className="row">
          <input
            style={{ width: 'auto' }}
            type="checkbox"
            checked={p.reduceGlass}
            onChange={() => change({ ...p, reduceGlass: !p.reduceGlass })}
          />
          Reduce transparency
        </label>
        <div className="fields">
          <label>
            Name
            <input
              required
              maxLength={60}
              value={p.name}
              onChange={(e) => change({ ...p, name: e.target.value })}
            />
          </label>
          <label>
            Appearance
            <Options
              values={themes}
              value={p.theme}
              onChange={(theme) => change({ ...p, theme: theme as typeof p.theme })}
            />
          </label>
          <label>
            Focus minutes
            <input
              type="number"
              min={1}
              max={480}
              value={p.focus}
              onChange={(e) => change({ ...p, focus: +e.target.value })}
            />
          </label>
          <label>
            Global quick capture shortcut
            <input value={p.capture} onChange={(e) => change({ ...p, capture: e.target.value })} />
          </label>
        </div>
        <div className="row">
          <input type="checkbox" checked={p.tray} onChange={() => change({ ...p, tray: !p.tray })} />
          Minimize to tray
          <input
            type="checkbox"
            checked={p.startup}
            onChange={() => change({ ...p, startup: !p.startup })}
          />
          Launch at login (installed app)
        </div>
        <details>
          <summary>Keyboard shortcuts</summary>
          <div className="fields">
            {Object.entries({ ...shortcuts, ...p.keys }).map(([k, v]) => (
              <label key={k}>
                {k}
                <input
                  value={v}
                  onChange={(e) => change({ ...p, keys: { ...p.keys, [k]: e.target.value } })}
                />
              </label>
            ))}
          </div>
          <button type="button" onClick={() => change({ ...p, keys: shortcuts })}>
            Reset shortcuts
          </button>
        </details>
        <Button>Save preferences</Button>
      </form>
      <section className="panel pad stack">
        <h2>Backup and restore</h2>
        <p>
          Daily local backups retain 14 days per workspace. Restore validates your selection and saves
          the current database first. If DevDesk is closed, missed reminders appear on the next launch.
        </p>
        <div className="row">
          <Button variant="outline" onClick={() => run({ op: 'backup', restore: false })}>
            Back up now
          </Button>
          <Button variant="outline" onClick={() => run({ op: 'backup', restore: true })}>
            Restore database
          </Button>
          <Button variant="outline" onClick={() => run({ op: 'window', command: 'capture' })}>
            Quick capture
          </Button>
        </div>
      </section>
    </div>
  )
}
export function Notifications() {
  const close = () => useUI.getState().set({ notifications: false })
  const list = useData().tasks.filter(
    (t) => openTask(t) && (t.reminder || overdue(t) || t.status === 'Blocked'),
  )
  return (
    <Modal close={close}>
      <h2>Notifications</h2>
      {!list.length && <Empty>No reminders or blockers</Empty>}
      {list.map((t) => (
        <button
          key={t.id}
          className="row projectstat"
          onClick={() => {
            close()
            edit(t)
          }}
        >
          {t.title}
          <small>{t.reminder ? format(t.reminder, 'PP p') : overdue(t) ? 'Overdue' : 'Blocked'}</small>
        </button>
      ))}
    </Modal>
  )
}
export function Capture() {
  const [value, change] = useState('')
  function close() {
    run({ op: 'window', command: 'close' })
  }
  return (
    <div className="stack p-6 drag">
      <div className="row">
        <h2>DevDesk · Quick capture</h2>
        <button className="ml-auto" title="Close" onClick={close}>
          <X />
        </button>
      </div>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault()
          if (value.trim() && (await save(newTask({ title: value })))) close()
        }}
      >
        <input
          autoFocus
          maxLength={300}
          className="grow"
          placeholder="Add a task to Inbox…"
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
          }}
        />
        <Button>
          <Plus />
          Add task
        </Button>
      </form>
      <small>Enter to save · Esc to dismiss</small>
    </div>
  )
}
