import { DatabaseSync, backup } from 'node:sqlite'
import { mkdirSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
const dir = process.env.DATA_DIR || '.data'
const db = new DatabaseSync(join(dir, 'desktop.sqlite'), { readOnly: true })
const dest = process.env.BACKUP_DIR || join(dir, 'backups')
mkdirSync(dest, { recursive: true, mode: 0o700 })
const file = join(dest, 'yeos-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite')
try {
  await backup(db, file)
  chmodSync(file, 0o600)
  const copy = new DatabaseSync(file, { readOnly: true })
  try {
    if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('备份校验失败')
  } finally {
    copy.close()
  }
  console.log('已备份并检查数据库', file)
} finally {
  db.close()
}
