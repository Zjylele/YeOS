import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { fixture } from './fixture.mjs'
import { createDesktop } from '../server/desktop.mjs'

test('游客、管理员、发布权限与 SQLite 持久化', async (t) => {
  const f = await fixture(48319)
  t.after(() => f.cleanup())
  const { origin, code, password } = f
  async function req(route, body, cookie = '', source = origin) {
    const r = await fetch(origin + '/api/' + route, {
      method: body ? 'POST' : 'GET',
      headers: { origin: source, cookie, connection: 'close', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
  const account = { name: 'owner', password }
  assert.equal((await req('catalog')).status, 401)
  assert.equal((await req('guest', { name: '  ' })).status, 400)
  assert.equal((await req('login', account)).status, 403)
  const a = (await req('login', { ...account, code })).cookie
  assert.ok(a)
  assert.ok(!existsSync(f.dir + '/setup.txt'))
  const g = (await req('guest', { name: 'owner', admin: true })).cookie
  const get = async (c) => (await req('catalog', undefined, c)).data
  assert.equal((await get(g)).user.admin, false)
  for (const op of ['save', 'remove', 'folder', 'remove-folder'])
    assert.equal((await req(op, {}, g)).status, 403)
  assert.equal((await req('folder', { name: 'test' }, a, 'https://example.org')).status, 403)
  assert.equal((await req('folder', { name: 'test' }, a)).status, 200)
  assert.equal((await req('folder', { name: 'test' }, a)).status, 409)
  const w = {
    folder: 4,
    title: 'demo',
    url: 'https://example.com/',
    mode: 'tab',
    description: 'example',
    icon: 'web',
    position: 1,
    pinned: true,
    visibility: 'public',
  }
  for (const url of [
    'javascript:alert(1)',
    'https://user:pass@example.net',
    'data:text/plain,hi',
    'http://test.com',
    'bad url',
  ])
    assert.equal((await req('save', { ...w, url }, a)).status, 400)
  for (const v of ['public', 'private', 'offline'])
    assert.equal((await req('save', { ...w, visibility: v, title: v }, a)).status, 200)
  assert.deepEqual(
    (await get(g)).works.map((w) => w.title),
    ['public'],
  )
  assert.equal((await get(a)).works.length, 3)
  const output = execFileSync(process.execPath, ['server/backup.mjs'], {
    env: { ...process.env, DATA_DIR: f.dir, BACKUP_DIR: f.dir },
    encoding: 'utf8',
  })
  const backupFile = output.trim().slice(output.indexOf(f.dir))
  const copy = new DatabaseSync(backupFile, { readOnly: true })
  try {
    assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM works').get().n, 3)
  } finally {
    copy.close()
  }
  assert.equal((await req('remove-folder', { id: 4 }, a)).status, 400)
  assert.equal((await req('save', { ...w, id: 1, visibility: 'private' }, a)).status, 200)
  assert.deepEqual((await get(g)).works, [])
  assert.equal((await req('logout', {}, a)).status, 200)
  assert.equal((await req('catalog', undefined, a)).status, 401)
  await f.stop()
  const server = createDesktop({ origin, dir: f.dir })
  await new Promise((r) => server.listen(48319, '127.0.0.1', r))
  try {
    const c = (await req('login', account)).cookie
    assert.equal((await get(c)).works.length, 3)
    for (const id of [1, 2, 3]) assert.equal((await req('remove', { id }, c)).status, 200)
    assert.equal((await req('remove-folder', { id: 4 }, c)).status, 200)
    for (let i = 0; i < 5; i++)
      assert.equal((await req('login', { ...account, password: password + '0' })).status, 403)
    assert.equal((await req('login', account)).status, 429)
  } finally {
    await new Promise((r) => server.close(r))
  }
})
