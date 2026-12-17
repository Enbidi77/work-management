import { useState } from 'react'
import { format } from 'date-fns'
import { Pin, Star, Copy, Plus } from 'lucide-react'
import hljs from 'highlight.js/lib/core'
import csharp from 'highlight.js/lib/languages/csharp'
import sql from 'highlight.js/lib/languages/sql'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import delphi from 'highlight.js/lib/languages/delphi'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import powershell from 'highlight.js/lib/languages/powershell'
import { toast } from 'sonner'
import { active, useUI, useData, save, run } from '@/lib/state'
import { note, snippet, type Snippet, type Item } from '../../../shared/model'
import { context, edit, Empty, matches, ProjectTag, Options } from '@/components/common'
import { Button } from '@/components/ui/button'
for (const [name, fn] of Object.entries({
  'C#': csharp,
  SQL: sql,
  JavaScript: javascript,
  TypeScript: typescript,
  Python: python,
  Delphi: delphi,
  Pascal: delphi,
  HTML: xml,
  CSS: css,
  JSON: json,
  Bash: bash,
  PowerShell: powershell,
}))
  hljs.registerLanguage(name.toLowerCase(), fn)
export function Code({ i }: { i: Snippet }) {
  return (
    <pre
      className="source"
      dangerouslySetInnerHTML={{
        __html: hljs.highlight(i.body, { language: i.language.toLowerCase() }).value,
      }}
    />
  )
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Copied')
  } catch {
    toast.error('Clipboard unavailable')
  }
}
const templates: Record<string, string[]> = {
  'Meeting notes': ['Attendees', 'Agenda', 'Decisions', 'Action items'],
  'Database changes': ['Migration', 'Schema changes', 'Rollback plan'],
  'API documentation': ['Endpoint', 'Parameters', 'Response', 'Errors'],
  'Bug investigation': ['Symptoms', 'Reproduction', 'Root cause', 'Resolution'],
  'Deployment checklist': ['Run tests', 'Create backup', 'Deploy release', 'Verify service health'],
  'Technical research': ['Question', 'Evidence', 'Findings', 'Recommendation'],
  Troubleshooting: ['Symptoms', 'Diagnostics', 'Solution'],
  'Daily work journal': ['Focus', 'Completed', 'Blockers', 'Tomorrow'],
}
async function importLibrary() {
  try {
    const text = await window.desk.pick('json')
    if (!text) return
    const list: unknown = JSON.parse(text)
    if (!Array.isArray(list) || !list.length) throw Error()
    const values = list.map((x) =>
      snippet.parse({ ...x, id: undefined, project: null, state: 'active' }),
    )
    if (await save(...values)) toast.success('Imported ' + values.length + ' snippets')
  } catch {
    toast.error('Choose a valid DevDesk snippet export')
  }
}
export function Library({ name }: { name: string }) {
  const d = useData(),
    { query } = useUI(),
    [q, search] = useState(''),
    [fav, toggle] = useState(false),
    [category, choose] = useState('')
  const notes = name === 'Technical Notes',
    snippets = name === 'Code Snippets',
    bin = !notes && !snippets
  const items: Item[] = notes
    ? active(d.notes)
    : snippets
      ? active(d.snippets)
      : [...d.notes, ...d.snippets, ...d.projects, ...d.tasks].filter(
          (x) => x.state === name.toLowerCase(),
        )
  const favorite = (x: Item) =>
    x.kind === 'note' ? x.pinned : x.kind === 'snippet' ? x.favorite : false
  const group = (x: Item) => (x.kind === 'note' ? x.folder : x.kind === 'snippet' ? x.category : x.kind)
  const list = items
    .filter(
      (x) => matches(x, query || q) && (!category || group(x) === category) && (!fav || favorite(x)),
    )
    .sort((a, b) => +favorite(b) - +favorite(a) || b.updated - a.updated)
  return (
    <>
      <div className="row toolbar wrap">
        <h1>{name}</h1>
        {snippets && (
          <>
            <Button variant="outline" onClick={importLibrary}>
              Import JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => run({ op: 'export', format: 'json', body: JSON.stringify(items, null, 2) })}
            >
              Export JSON
            </Button>
          </>
        )}
        {notes && (
          <Options
            label="Use template"
            value=""
            values={Object.keys(templates)}
            onChange={(v) => {
              if (v)
                edit(
                  note.parse({
                    title: v,
                    body:
                      v === 'Deployment checklist'
                        ? '<ul data-type="taskList">' +
                          templates[v]
                            .map(
                              (s) =>
                                '<li data-type="taskItem" data-checked="false"><p>' + s + '</p></li>',
                            )
                            .join('') +
                          '</ul>'
                        : templates[v].map((s) => '<h2>' + s + '</h2><p></p>').join(''),
                  }),
                )
            }}
          />
        )}
        {!bin && (
          <Button
            onClick={() =>
              edit(notes ? note.parse({ title: 'New note' }) : snippet.parse({ title: 'New snippet' }))
            }
          >
            <Plus />
            New {notes ? 'note' : 'snippet'}
          </Button>
        )}
      </div>
      <div className="row mb-5">
        <input
          className="grow"
          value={q}
          placeholder={'Search ' + name.toLowerCase()}
          onChange={(e) => search(e.target.value)}
        />
        <Options
          label={notes ? 'Folders' : snippets ? 'Categories' : 'Type'}
          value={category}
          values={[...new Set(items.map(group).filter(Boolean))]}
          onChange={choose}
        />
        {!bin && (
          <Button variant={fav ? 'default' : 'outline'} onClick={() => toggle(!fav)}>
            {notes ? 'Pinned' : 'Favorites'}
          </Button>
        )}
      </div>
      {!list.length && <Empty>No items to display</Empty>}
      <div className="grid grid-cols-2 gap-4">
        {list.map((i) => (
          <section key={i.id} className="panel pad" onContextMenu={context(i)}>
            <div className="row">
              <small>
                {group(i) || i.kind} · {format(i.updated, 'PP')}
              </small>
              <div className="grow" />
              {bin ? (
                <>
                  <button onClick={() => save({ ...i, state: 'active' })}>Restore</button>
                  {i.state === 'trash' && (
                    <button
                      className="danger"
                      onClick={() => {
                        if (confirm('Permanently delete ' + i.title + '?')) run({ op: 'purge', item: i })
                      }}
                    >
                      Delete forever
                    </button>
                  )}
                </>
              ) : i.kind === 'note' ? (
                <button title="Pin" onClick={() => save({ ...i, pinned: !i.pinned })}>
                  <Pin fill={i.pinned ? 'currentColor' : 'none'} />
                </button>
              ) : (
                i.kind === 'snippet' && (
                  <>
                    <button title="Copy code" onClick={() => copy(i.body)}>
                      <Copy />
                    </button>
                    <button title="Favorite" onClick={() => save({ ...i, favorite: !i.favorite })}>
                      <Star fill={i.favorite ? 'orange' : 'none'} />
                    </button>
                  </>
                )
              )}
            </div>
            <button className="block! w-full text-left my-3 truncate text-lg" onClick={() => edit(i)}>
              {i.title}
            </button>
            {i.kind === 'snippet' ? (
              <>
                <small>
                  {i.language} · {i.description}
                </small>
                <Code i={i} />
              </>
            ) : (
              i.kind === 'note' && <p className="line-clamp-3 mb-3">{i.body.replace(/<[^>]+>/g, ' ')}</p>
            )}
            {i.kind !== 'project' && (
              <div className="row">
                <ProjectTag id={i.project} />
                <small>{i.tags.join(' · ')}</small>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
