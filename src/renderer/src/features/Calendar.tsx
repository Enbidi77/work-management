import { useState } from 'react'
import {
  format,
  add,
  eachDayOfInterval,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useData, useUI, day, save, active } from '@/lib/state'
import { edit, newTask, Options, matches } from '@/components/common'
export function Calendar() {
  const [date, set] = useState(new Date()),
    [view, mode] = useState('Month'),
    { projects, tasks } = useData(),
    { query } = useUI()
  const move = (n: number) => set(add(date, { [view.toLowerCase() + 's']: n }))
  const days =
    view === 'Day'
      ? [date]
      : eachDayOfInterval({
          start: startOfWeek(view === 'Month' ? startOfMonth(date) : date),
          end: endOfWeek(view === 'Month' ? endOfMonth(date) : date),
        })
  return (
    <>
      <div className="toolbar row">
        <h1>{format(date, view === 'Day' ? 'd MMMM yyyy' : 'MMMM yyyy')}</h1>
        <button title="Previous" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <button onClick={() => set(new Date())}>Today</button>
        <button title="Next" onClick={() => move(1)}>
          <ChevronRight />
        </button>
        <Options values={['Month', 'Week', 'Day']} value={view} onChange={mode} />
      </div>
      <p className="mb-4">
        Drag a task to plan it. Deadlines stay fixed. · ◷ Planned · ⚑ Deadline · ↻ Recurring
      </p>
      <div
        className="calendar"
        style={{ gridTemplateColumns: view === 'Day' ? '1fr' : 'repeat(7,minmax(0,1fr))' }}
      >
        {days.map((v) => {
          const stamp = day(v)
          return (
            <section
              className={stamp === day() ? 'current' : ''}
              key={stamp}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const t = tasks.find((t) => t.id === e.dataTransfer.getData('text/plain'))
                if (t) save({ ...t, planned: stamp })
              }}
            >
              <div className="row mb-2">
                <button
                  onClick={() => {
                    set(v)
                    mode('Day')
                  }}
                >
                  {format(v, 'EEE d')}
                </button>
                <button
                  title="Schedule task"
                  className="ml-auto"
                  onClick={() => edit(newTask({ planned: stamp }))}
                >
                  <Plus />
                </button>
              </div>
              {active(tasks)
                .filter((t) => matches(t, query) && (t.due === stamp || t.planned === stamp))
                .map((t) => (
                  <button
                    draggable
                    key={t.id}
                    className="event"
                    title={t.title}
                    style={{ borderColor: projects.find((p) => p.id === t.project)?.color }}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                    onClick={() => edit(t)}
                  >
                    {t.planned === stamp ? '◷ ' : ''}
                    {t.due === stamp ? '⚑ ' : ''}
                    {t.repeat !== 'None' ? '↻ ' : ''}
                    {t.type === 'Meeting' ? 'Meeting · ' : ''}
                    {t.title}
                  </button>
                ))}
            </section>
          )
        })}
      </div>
    </>
  )
}
