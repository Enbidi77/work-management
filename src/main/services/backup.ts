import Database from 'better-sqlite3'
import { join, dirname, resolve } from 'node:path'
import { mkdirSync, existsSync, renameSync, rmSync, readdirSync } from 'node:fs'
import { format } from 'date-fns'
import { Store } from '../database/store'
export function folder(store: Store) {
  const dir = join(dirname(store.path), 'backups', store.demo ? 'demo' : 'personal')
  mkdirSync(dir, { recursive: true })
  return dir
}
export async function automatic(store: Store) {
  const dir = folder(store)
  const target = join(dir, 'daily-' + format(new Date(), 'yyyy-MM-dd') + '.sqlite')
  if (existsSync(target)) return
  await store.db.backup(target)
  const files = readdirSync(dir)
    .filter((x) => /^daily-\d{4}-\d{2}-\d{2}\.sqlite$/.test(x))
    .sort()
  for (const file of files.slice(0, -14)) rmSync(join(dir, file))
}
export async function restore(store: Store, source: string, migrations: string) {
  if (resolve(source).toLowerCase() === resolve(store.path).toLowerCase())
    throw Error('Choose a backup, not the current workspace')
  const temp = store.path + '.' + crypto.randomUUID()
  const original = new Database(source, { readonly: true, fileMustExist: true })
  try {
    original.pragma('trusted_schema=OFF')
    if (
      original.pragma('integrity_check', { simple: true }) !== 'ok' ||
      original.prepare('PRAGMA foreign_key_check').all().length
    )
      throw Error('Damaged database')
    const schema =
      "SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name"
    if (
      JSON.stringify(original.prepare(schema).all()) !== JSON.stringify(store.db.prepare(schema).all())
    )
      throw Error('This file does not match the current DevDesk schema')
    await original.backup(temp)
  } finally {
    original.close()
  }
  const check = new Store(temp, migrations, store.demo)
  try {
    check.data()
    check.search('test')
  } finally {
    check.db.close()
  }
  const safety = join(folder(store), 'before-restore-' + Date.now() + '.sqlite')
  await store.db.backup(safety)
  store.db.close()
  const prior = store.path + '.previous'
  if (existsSync(prior)) renameSync(prior, prior + '-' + Date.now())
  renameSync(store.path, prior)
  try {
    renameSync(temp, store.path)
    const restored = new Store(store.path, migrations, store.demo)
    rmSync(prior, { force: true })
    return restored
  } catch (e) {
    if (existsSync(store.path)) renameSync(store.path, temp)
    renameSync(prior, store.path)
    throw e
  }
}
