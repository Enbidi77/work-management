import { parseISO, startOfWeek, startOfMonth, addDays, addMonths, format } from 'date-fns'
import { vi, enUS } from 'date-fns/locale'
import { type Data, type Task, type Entry, openTask } from './model'
export function range(date: string, period: string) {
  const d = parseISO(date)
  const start =
    period === 'Weekly'
      ? startOfWeek(d, { weekStartsOn: 1 })
      : period === 'Monthly'
        ? startOfMonth(d)
        : d
  const end = period === 'Monthly' ? addMonths(start, 1) : addDays(start, period === 'Weekly' ? 7 : 1)
  return { start: +start, end: +end }
}
export function overlap(e: Entry, start: number, end: number, now = Date.now()) {
  return Math.max(0, Math.min(end, e.end ?? now) - Math.max(start, e.start))
}
export function report(
  d: Pick<Data, 'entries' | 'activities'>,
  date: string,
  period: string,
  vietnamese: boolean,
  now = Date.now(),
) {
  const { start, end } = range(date, period)
  const last = new Map<string, Task>(),
    done = new Map<string, string>(),
    started = new Set<string>(),
    progress: string[] = [],
    meetings = new Set<string>(),
    bugs = new Set<string>()
  for (const a of [...d.activities].sort((a, b) => a.at - b.at)) {
    if (a.at >= end) continue
    const t = a.snapshot
    last.set(t.id, t)
    if (a.at < start) continue
    if (t.status === 'Done' && (a.event === 'Done' || a.event === 'Created')) {
      done.set(t.id, t.title)
      if (t.type === 'Bug') bugs.add(t.title)
    }
    if (a.event === 'In Progress' || (a.event === 'Created' && t.status === 'In Progress'))
      started.add(t.title)
    if (a.event.startsWith('Progress: ')) progress.push(t.title + ' — ' + a.event.slice(10))
    if (t.type === 'Meeting') meetings.add(t.title)
  }
  const all = [...last.values()].filter(openTask)
  const next = range(format(end, 'yyyy-MM-dd'), period)
  const upcoming = all.filter((t) =>
    [t.planned, t.due].some((x) => x && +parseISO(x) >= end && +parseISO(x) < next.end),
  )
  const ms = d.entries.reduce((n, e) => n + overlap(e, start, end, now), 0)
  const h = Math.floor(ms / 3600000),
    m = Math.floor(ms / 60000) % 60
  const labels = vietnamese
    ? [
        'Hoàn thành',
        'Đang thực hiện',
        'Vướng mắc',
        period === 'Daily' ? 'Ngày mai' : 'Kế tiếp',
        'Đã bắt đầu',
        'Tiến độ',
        'Lỗi đã sửa',
        'Cuộc họp',
      ]
    : [
        'Completed',
        'In Progress',
        'Blockers',
        period === 'Daily' ? 'Tomorrow' : 'Next period',
        'Started',
        'Progress notes',
        'Bugs fixed',
        'Meetings',
      ]
  const sections = [
    [...done.values()],
    all.filter((t) => ['In Progress', 'Testing', 'In Review'].includes(t.status)).map((t) => t.title),
    all.filter((t) => t.status === 'Blocked').map((t) => t.blocker || t.title),
    upcoming.map((t) => t.next || t.title),
    [...started],
    progress,
    [...bugs],
    [...meetings],
  ]
  const fmt = (stamp: number) => format(stamp, 'd MMMM yyyy', { locale: vietnamese ? vi : enUS })
  const title = vietnamese
    ? 'Báo cáo công việc ' + { Daily: 'hằng ngày', Weekly: 'hằng tuần', Monthly: 'hằng tháng' }[period]
    : period + ' Work Report'
  const total = vietnamese
    ? `Tổng thời gian: ${h} giờ ${m} phút.`
    : `Total tracked time: ${h} hour${h === 1 ? '' : 's'} ${m} minute${m === 1 ? '' : 's'}.`
  return [
    title +
      '\n' +
      (vietnamese ? 'Ngày: ' : 'Date: ') +
      fmt(start) +
      (period === 'Daily' ? '' : ' – ' + fmt(end - 1)),
    ...sections
      .map((s, i) => labels[i] + ':\n' + (s.length ? s.map((x) => '- ' + x).join('\n') : '—'))
      .filter((_, i) => i < 4 || sections[i].length),
    total,
  ].join('\n\n')
}
