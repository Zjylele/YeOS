import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const derive = promisify(scrypt)
export const token = () => randomBytes(32).toString('base64url')
export const digest = (s) => createHash('sha256').update(s).digest()
export function prepare(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(dir, 'desktop.sqlite'))
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY CHECK(id=1), name TEXT, salt TEXT, hash BLOB);
    CREATE TABLE IF NOT EXISTS folders (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, icon TEXT);
    CREATE TABLE IF NOT EXISTS works (id INTEGER PRIMARY KEY AUTOINCREMENT, folder INTEGER NOT NULL REFERENCES folders(id),
      title TEXT, url TEXT, description TEXT, icon TEXT, mode TEXT, visibility TEXT, pinned INTEGER, position INTEGER);`)
  if (!db.prepare('SELECT 1 FROM folders LIMIT 1').get()) {
    db.exec("INSERT INTO folders(name,icon) VALUES('网页项目','web'),('小工具','tools'),('小游戏','game')")
  }
  const file = join(dir, 'setup.txt')
  const owner = () => db.prepare('SELECT * FROM owner WHERE id=1').get()
  if (!owner() && !existsSync(file)) writeFileSync(file, token().slice(0, 18), { mode: 0o600, flag: 'wx' })
  async function login(name, password, code) {
    const before = owner()
    if (
      !before &&
      (!existsSync(file) || !timingSafeEqual(digest(code), digest(readFileSync(file, 'utf8').trim())))
    )
      return false
    const salt = before?.salt ?? token()
    const hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
    if (before) return timingSafeEqual(hash, before.hash) && name === before.name
    if (owner()) return false
    db.prepare('INSERT INTO owner VALUES(1,?,?,?)').run(name, salt, hash)
    rmSync(file, { force: true })
    return true
  }
  return { db, owner, login }
}
