import { useState, useEffect, useRef } from 'react'
import { format } from 'date-fns'
import { Pause, Play, Square, Timer, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { type Entry, elapsed, openTask } from '../../../shared/model'
import { range, report, overlap } from '../../../shared/reports'
import { useNow, duration, Empty, Options, Modal, Heading } from '@/components/common'
import { day, useData, run, useUI } from '@/lib/state'
import { Button } from '@/components/ui/button'
import { copy } from './Library'
function clock(ms: number) {
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
}
export function TimerLabel() {
  const e = useData().entries.find((e) => e.mode !== 'stopped'),
    now = useNow()
  return e ? (
    <span className="row font-mono">
      <Timer />
      {e.mode === 'paused' ? 'Paused' : clock(elapsed(e, now))}
    </span>
  ) : null
}
export function TimeTracking() {
  const d = useData(),
    now = useNow(),
    [id, choose] = useState(''),
    [focus, minutes] = useState(d.prefs.focus),
    [manual, edit] = useState<Entry>(),
    { query } = useUI()
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') edit(undefined)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  const current = d.entries.find((e) => e.mode !== 'stopped'),
    est = d.tasks.find((t) => t.id === (current?.task ?? id))
  const daily = range(day(), 'Daily'),
    weekly = range(day(), 'Weekly')
  const projects = new Map<string, number>()
  for (const e of d.entries) {
    const ms = overlap(e, weekly.start, weekly.end, now)
    if (ms) projects.set(e.projectName, (projects.get(e.projectName) ?? 0) + ms)
  }
  const total = (period: typeof daily) =>
    duration(d.entries.reduce((sum, e) => sum + overlap(e, period.start, period.end, now), 0))
  function timer(command: 'start' | 'pause' | 'resume' | 'stop', duration = 0) {
    run({ op: 'timer', command, task: id || null, duration })
  }
  const options = (id: string, change: (s: string) => void, all = false) => (
    <select aria-label="Tracked task" value={id} onChange={(e) => change(e.target.value)}>
      <option value="">General work</option>
      {d.tasks
        .filter((t) => all || openTask(t))
        .map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
    </select>
  )
  return (
    <div className="stack">
      <div className="row toolbar">
        <h1>Time tracking</h1>
        <Button
          onClick={() =>
            edit({
              id: crypto.randomUUID(),
              task: id || null,
              title: '',
              projectName: '',
              mode: 'stopped',
              start: now - 3600000,
              end: now,
              duration: 0,
              review: 0,
            })
          }
        >
          <Plus />
          Manual entry
        </Button>
      </div>
      <section className="panel pad stack">
        <div className="row wrap">
          {current ? (
            <>
              <strong>{current.title}</strong>
              <TimerLabel />
              <Button onClick={() => timer(current.mode === 'paused' ? 'resume' : 'pause')}>
                {current.mode === 'paused' ? (
                  <>
                    <Play />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause />
                    Pause
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={() => timer('stop')}>
                <Square />
                Stop
              </Button>
              {current.duration > 0 && <small>{current.duration} min focus</small>}
            </>
          ) : (
            <>
              {options(id, choose)}
              <Button onClick={() => timer('start')}>
                <Play />
                Start timer
              </Button>
              <input
                aria-label="Focus minutes"
                type="number"
                className="w-20"
                min={1}
                max={480}
                value={focus}
                onChange={(e) => minutes(+e.target.value)}
              />
              <Button
                variant="outline"
                disabled={focus < 1 || focus > 480}
                onClick={() => timer('start', focus)}
              >
                Focus · {focus} min
              </Button>
            </>
          )}
        </div>
        {est && (
          <p>
            Estimated {duration(est.estimate * 60000)} · Actual{' '}
            {duration(
              d.entries.filter((e) => e.task === est.id).reduce((n, e) => n + elapsed(e, now), 0),
            )}
          </p>
        )}
        {current?.review === 1 && (
          <p className="red">Check this timer after sleep or restart. Stop it to adjust its times.</p>
        )}
      </section>
      <div className="panel pad stack">
        <h2>
          Today · {total(daily)} &nbsp; This week · {total(weekly)}
        </h2>
        {[...projects].map(([name, ms]) => (
          <div key={name}>
            <div className="row mb-2">
              {name}
              <small className="ml-auto">{duration(ms)}</small>
            </div>
            <div className="track">
              <div
                style={{ width: (ms * 100) / [...projects.values()].reduce((a, b) => a + b, 0) + '%' }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="panel pad">
        <Heading title="Time entries" />
        {[...d.entries]
          .reverse()
          .filter((e) => e.title.toLowerCase().includes(query.toLowerCase()))
          .map((e) => (
            <div key={e.id} className="row taskline">
              <span>{e.title}</span>
              <small>
                {format(e.start, 'PP p')} – {e.end ? format(e.end, 'PP p') : 'Now'}
              </small>
              {!!e.review && <small className="red">Review</small>}
              <strong className="ml-auto">{duration(elapsed(e, now))}</strong>
              {e.mode === 'stopped' && (
                <button className="link" onClick={() => edit(e)}>
                  Correct
                </button>
              )}
            </div>
          ))}
        {!d.entries.length && <Empty>Start your first timer</Empty>}
      </div>
      {manual && (
        <Modal close={() => edit(undefined)}>
          <div className="stack">
            <h2>Time entry</h2>
            {options(manual.task ?? '', (v) => edit({ ...manual, task: v || null }), true)}
            {(['start', 'end'] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  type="datetime-local"
                  value={manual[k] ? format(manual[k]!, "yyyy-MM-dd'T'HH:mm") : ''}
                  onChange={(e) => edit({ ...manual, [k]: +new Date(e.target.value) })}
                />
              </label>
            ))}
            <Button
              onClick={async () => {
                if (await run({ op: 'time', value: manual })) edit(undefined)
              }}
            >
              Save time
            </Button>
            {d.entries.some((e) => e.id === manual.id) && (
              <button
                className="danger"
                onClick={async () => {
                  if (
                    confirm('Delete this entry?') &&
                    (await run({ op: 'time', value: manual, remove: true }))
                  )
                    edit(undefined)
                }}
              >
                Delete entry
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
export function Reports({ journal }: { journal: boolean }) {
  const d = useData(),
    [date, set] = useState(day()),
    [period, mode] = useState('Daily'),
    [language, lang] = useState('English')
  const key = journal ? date : [period, day(range(date, period).start), language].join('-')
  const generated = report(d, date, period, language === 'Vietnamese')
  return (
    <div className="stack">
      <div className="row toolbar">
        <h1>{journal ? 'Daily journal' : 'Reports'}</h1>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            if (e.target.value) set(e.target.value)
          }}
        />
        {!journal && (
          <>
            <Options values={['Daily', 'Weekly', 'Monthly']} value={period} onChange={mode} />
            <Options values={['English', 'Vietnamese']} value={language} onChange={lang} />
          </>
        )}
      </div>
      <Draft
        key={key}
        id={key}
        initial={journal ? (d.journals[key] ?? '') : (d.reports[key] ?? generated)}
        generated={generated}
        journal={journal}
      />
      {journal && (
        <section className="panel pad">
          <Heading title="Recorded activity" />
          <p className="whitespace-pre-wrap">{generated}</p>
        </section>
      )}
    </div>
  )
}
function Draft({
  id,
  initial,
  generated,
  journal,
}: {
  id: string
  initial: string
  generated: string
  journal: boolean
}) {
  const [body, update] = useState(initial),
    pending = useRef<string | null>(null)
  const write = (body: string) =>
    run({ op: 'write', kind: journal ? 'journal' : 'report', key: id, body })
  useEffect(() => {
    const timer = setTimeout(() => {
      if (pending.current !== null) {
        write(pending.current)
        pending.current = null
      }
    }, 650)
    return () => clearTimeout(timer)
  }, [body])
  useEffect(
    () => () => {
      if (pending.current !== null) write(pending.current)
    },
    [],
  )
  function change(v: string) {
    pending.current = v
    update(v)
  }
  return (
    <section className="panel pad stack">
      <div className="row wrap">
        <Button
          onClick={async () => {
            if (await write(body)) toast.success('Saved locally')
          }}
        >
          Save {journal ? 'journal' : 'report'}
        </Button>
        {!journal && (
          <button
            onClick={() => {
              if (confirm('Replace the text with a fresh report?')) change(generated)
            }}
          >
            Regenerate
          </button>
        )}
        <button onClick={() => copy(body)}>Copy</button>
        {(['md', 'csv', 'pdf'] as const).map((format) => (
          <Button variant="outline" key={format} onClick={() => run({ op: 'export', format, body })}>
            Export {format.toUpperCase()}
          </Button>
        ))}
      </div>
      <textarea
        aria-label="Draft"
        placeholder="Write about your day…"
        className={journal ? 'h-60' : 'h-[62vh]'}
        value={body}
        onChange={(e) => change(e.target.value)}
      />
    </section>
  )
}
