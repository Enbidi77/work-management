import { QueryClient, useQuery } from '@tanstack/react-query'
import { create } from 'zustand'
import { toast } from 'sonner'
import { format } from 'date-fns'
import type { Bridge, Action, Item, Prefs, Task } from '../../../shared/model'
declare global {
  interface Window {
    desk: Bridge
  }
}
export const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: Infinity } } })
export function useDesk() {
  return useQuery({ queryKey: ['desk'], queryFn: () => window.desk.load() })
}
export function useData() {
  return useDesk().data!
}
export const refresh = () => client.invalidateQueries({ queryKey: ['desk'] })
window.desk.listen(refresh)
export async function run(a: Action) {
  try {
    await window.desk.run(a)
    await refresh()
    return true
  } catch (e) {
    toast.error(String(e).split('Error: ').pop()?.slice(0, 400))
    return false
  }
}
export const save = (...items: Item[]) => run({ op: 'save', items })
export const pref = (p: Prefs) => run({ op: 'prefs', value: p })
export const day = (d: Date | number = new Date()) => format(d, 'yyyy-MM-dd')
export const active = <T extends Item>(items: T[]) => items.filter((x) => x.state === 'active')
export const selected = (t: Task, project: string) => !project || t.project === project
export type UI = {
  selectedId?: string
  focusMode?: boolean
  quick?: boolean
  recent?: string[]
  edit?: Item
  palette?: boolean
  notifications?: boolean
  query: string
  project: string
  context?: { item: Item; x: number; y: number }
  set: (s: Partial<UI>) => void
}
export const useUI = create<UI>((set) => ({ query: '', project: '', set }))
