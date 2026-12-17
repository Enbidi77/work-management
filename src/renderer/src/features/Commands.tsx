import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { groups, path } from '@/App'
import { Modal, edit, newTask, Empty } from '@/components/common'
import { note, themes, openTask, shortcuts } from '../../../shared/model'
import { useData, useUI, active, run, pref } from '@/lib/state'
export function fuzzy(text: string, q: string) {
  let index = 0
  for (const char of text.toLowerCase()) if (char === q[index]) index++
  return index === q.length
}
export function Commands() {
  const d = useData(),
    { palette, set, recent = [] } = useUI(),
    go = useNavigate(),
    [q, search] = useState(''),
    [index, focus] = useState(0),
    [ids, hits] = useState<string[]>([]),
    [find, finding] = useState(false)
  const pages = Object.values(groups)
    .flat()
    .map(([name]) => name)
  function close() {
    set({ palette: false })
    finding(false)
    search('')
    focus(0)
  }
  function command(key: string) {
    close()
    if (pages.includes(key)) {
      set({ project: '' })
      go(path(key))
      return
    }
    switch (key) {
      case 'Command palette':
        set({ palette: true })
        break
      case 'New task':
        edit(newTask())
        break
      case 'New note':
        edit(note.parse({ title: 'New note' }))
        break
      case 'Find':
        finding(true)
        break
    }
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        close()
        set({ query: '' })
        return
      }
      if (e.ctrlKey && e.shiftKey && e.code === 'Space') {
        e.preventDefault()
        close()
        set({ quick: true })
        return
      }
      const key = [(e.ctrlKey || e.metaKey) && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.key]
        .filter(Boolean)
        .join('+')
        .toLowerCase()
      const match = Object.entries({ ...shortcuts, ...d.prefs.keys }).find(
        ([, k]) => k.toLowerCase() === key,
      )
      if (match) {
        e.preventDefault()
        command(match[0])
      }
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  })
  useEffect(() => {
    let live = true
    if (q)
      window.desk.search(q).then((v) => {
        if (live) hits(v)
      })
    else hits([])
    return () => {
      live = false
    }
  }, [q])
  useEffect(() => {
    document.querySelector('.results .current')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  if (find)
    return (
      <Modal close={close}>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            set({ query: q })
            if (q) (window as Window & { find?: (text: string) => boolean }).find?.(q)
            close()
          }}
        >
          <input
            autoFocus
            placeholder="Find on page"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <button>Find</button>
        </form>
      </Modal>
    )
  if (!palette) return null
  const results = [
    ...['New task', 'New note', ...pages, 'Generate daily report'].map((title) => ({
      title,
      group: 'Command',
      id: '',
      fn: () => command(title === 'Generate daily report' ? 'Reports' : title),
    })),
    ...themes.map((theme) => ({
      title: theme + ' theme',
      group: 'Theme',
      id: '',
      fn: () => pref({ ...d.prefs, theme }),
    })),
    ...[...active(d.tasks), ...active(d.projects), ...active(d.notes), ...active(d.snippets)].map(
      (i) => ({ title: i.title, id: i.id, group: i.kind, fn: () => edit(i) }),
    ),
    ...d.tasks.filter(openTask).map((t) => ({
      title: 'Start timer · ' + t.title,
      id: '',
      group: 'Time',
      fn: () => run({ op: 'timer', command: 'start', task: t.id }),
    })),
  ].filter((x) => ids.includes(x.id) || fuzzy(x.title, q.toLowerCase()))
  const options = q
    ? results
    : [
        ...recent.flatMap((id) =>
          results.filter((v) => v.id === id).map((v) => ({ ...v, group: 'Recent' })),
        ),
        ...results.filter((v) => !recent.includes(v.id)),
      ]
  options.length = Math.min(100, options.length)
  function choose(n: number) {
    const id = options[n]?.id
    if (id) set({ recent: [id, ...recent.filter((i) => i !== id)].slice(0, 5) })
    close()
    options[n]?.fn()
  }
  return (
    <Modal close={close}>
      <div className="row spotlight">
        <Search />
        <input
          className="w-11/12"
          autoFocus
          maxLength={500}
          placeholder="Search workspace or run a command…"
          value={q}
          onChange={(e) => {
            search(e.target.value)
            focus(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') choose(index)
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              focus((index + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % (options.length || 1))
            }
          }}
        />
      </div>
      <div className="results">
        {options.slice(0, 100).map((v, n) => (
          <div key={n}>
            {options[n - 1]?.group !== v.group && <h6>{v.group}</h6>}
            <button className={index === n ? 'current' : ''} key={n} onClick={() => choose(n)}>
              {index === n && <motion.i className="selection" layoutId="result" />}
              <span className="truncate">{v.title}</span>
              <small>{d.prefs.keys[v.title] || v.group}</small>
            </button>
          </div>
        ))}
        {!options.length && <Empty>No matches</Empty>}
      </div>
    </Modal>
  )
}
