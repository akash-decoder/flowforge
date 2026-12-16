import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { seed, update, type Workspace, type Command } from '../workspace'
import { workspaceDirectory } from './config'

// A single workspace per local installation. Serialize competing event deliveries.
export function transaction(cmd?: Command, dir = workspaceDirectory()) {
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(join(dir, 'workspace.sqlite'))
  try {
    db.exec(
      'PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY,body TEXT NOT NULL); BEGIN IMMEDIATE',
    )
    const row = db.prepare('SELECT body FROM workspace WHERE id=1').get()
    const state: Workspace = row ? JSON.parse(String(row.body)) : seed()
    const result = cmd ? update(state, cmd) : undefined
    if (cmd) db.prepare('INSERT OR REPLACE INTO workspace VALUES(1,?)').run(JSON.stringify(state))
    db.exec('COMMIT')
    return { state, result }
  } finally {
    db.close()
  }
}
