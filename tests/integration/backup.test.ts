import { it, expect } from 'vitest'
import { mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../../src/main/database/store'
import { Repository } from '../../src/main/database/repository'
import { automatic, restore, folder } from '../../src/main/services/backup'
import { task } from '../../src/shared/model'
it('validates and restores backups with safety copy', async () => {
  const home = mkdtempSync(join(tmpdir(), 'desk-'))
  const migrations = 'src/main/database/migrations'
  let s = new Store(join(home, 'db.sqlite'), migrations, false)
  try {
    const repo = new Repository(s)
    const t = task.parse({ title: 'Version A' })
    repo.save([t])
    await automatic(s)
    const backup = join(folder(s), readdirSync(folder(s))[0])
    repo.save([{ ...t, title: 'Version B' }])
    s = await restore(s, backup, migrations)
    expect(s.data().tasks[0].title).toBe('Version A')
    const safety = readdirSync(folder(s)).find(
      (f) => f.startsWith('before-restore-') && f.endsWith('.sqlite'),
    )!
    const before = new Store(join(folder(s), safety), migrations, false)
    expect(before.data().tasks[0].title).toBe('Version B')
    before.db.close()
  } finally {
    s.db.close()
    rmSync(home, { recursive: true, force: true })
  }
})
