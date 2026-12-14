import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { prepare, token } from './auth.mjs'

function requireValue(ok, msg = '输入内容有误', status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { status })
}
function field(v, max, min = 1) {
  requireValue(typeof v === 'string' && v.trim().length >= min && v.trim().length <= max)
  return v.trim()
}
function choice(v, list) {
  requireValue(list.includes(v))
  return v
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}
const icons = ['web', 'tools', 'game', 'pc', 'folder', 'heart', 'star', 'disc']
const ttl = 8 * 3600 * 1000
export function createDesktop({ dir, origin }) {
  const site = new URL(origin)
  const secure = site.protocol === 'https:'
  requireValue(
    origin === site.origin && (secure || site.hostname === '127.0.0.1'),
    'SITE_ORIGIN 必须为 HTTPS 域名或本地开发地址，不带路径',
  )
  const cookieName = secure ? '__Host-yeos' : 'yeos'
  const { db, owner, login } = prepare(dir)
  const sessions = new Map(),
    limits = new Map()
  const sweep = setInterval(() => {
    for (const store of [sessions, limits])
      for (const [key, val] of store) if (val.until <= Date.now()) store.delete(key)
  }, 60000).unref()
  const server = createServer(async (req, res) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src https:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    function send(data, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    try {
      requireValue(req.headers.host === site.host, '地址不匹配', 403)
      const path = req.url.split('?')[0]
      if (!path.startsWith('/api/')) {
        const asset = path === '/' ? '/index.html' : path
        requireValue(
          req.method === 'GET' && /^\/(?:assets\/)?[\w-]+\.[a-z0-9]+$/.test(asset) && types[extname(asset)],
          '未找到页面',
          404,
        )
        const bytes = await readFile(join('dist', asset))
        res.writeHead(200, {
          'Content-Type': types[extname(asset)],
          'Cache-Control': asset.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
        })
        return res.end(bytes)
      }
      const sid = req.headers.cookie
        ?.split('; ')
        .find((c) => c.startsWith(cookieName + '='))
        ?.slice(cookieName.length + 1)
      let user = sessions.get(sid)
      if (user?.until <= Date.now()) {
        sessions.delete(sid)
        user = null
      }
      const identity = () => (user ? { name: user.name, admin: user.admin } : null)
      function session(next) {
        sessions.delete(sid)
        const key = next ? token() : ''
        if (next) sessions.set(key, { ...next, until: Date.now() + ttl })
        res.setHeader(
          'Set-Cookie',
          cookieName +
            '=' +
            key +
            '; Path=/; SameSite=Strict; HttpOnly' +
            (secure ? '; Secure' : '') +
            (next ? '' : '; Max-Age=0'),
        )
        return send(next)
      }
      if (req.method === 'GET') {
        if (path === '/api/me') return send({ user: identity(), setup: !owner() })
        requireValue(user, '请重新登录', 401)
        if (path === '/api/catalog') {
          const works = db
            .prepare(
              'SELECT * FROM works ' +
                (user.admin ? '' : "WHERE visibility='public' ") +
                'ORDER BY position,id DESC',
            )
            .all()
          return send({
            folders: db.prepare('SELECT * FROM folders ORDER BY id').all(),
            works,
            user: identity(),
          })
        }
        return send({ error: '无此接口' }, 404)
      }
      requireValue(
        req.method === 'POST' &&
          req.headers.origin === origin &&
          req.headers['content-type'] === 'application/json',
        '请求来源无效',
        403,
      )
      const ip = secure ? req.headers['x-real-ip'] || req.socket.remoteAddress : req.socket.remoteAddress
      const rate = (key, max) => {
        let limit = limits.get(key)
        if (!limit || limit.until <= Date.now()) {
          limit = { count: 0, until: Date.now() + 60000 }
          limits.set(key, limit)
        }
        requireValue(++limit.count <= max, '操作频繁，请稍后重试', 429)
      }
      rate('api:' + ip, 160)
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        requireValue(size <= 16384, '请求过大', 413)
        chunks.push(chunk)
      }
      const b = JSON.parse(Buffer.concat(chunks).toString())
      requireValue(b && typeof b === 'object')
      if (path === '/api/logout') return session(null)
      if (path === '/api/guest') {
        rate('guest:' + ip, 30)
        requireValue(sessions.size < 5000, '请稍后再试', 503)
        return session({ name: field(b.name, 20), admin: false })
      }
      if (path === '/api/login') {
        rate('auth:' + ip, 6)
        rate('total-auth', 30)
        const name = field(b.name, 32)
        requireValue(
          typeof b.password === 'string' && b.password.length >= 12 && b.password.length <= 128,
          '密码应为 12–128 个字符',
        )
        requireValue(await login(name, b.password, field(b.code ?? '', 64, 0)), '账号、密码或设置码错误', 403)
        return session({ name, admin: true })
      }
      requireValue(user, '请重新登录', 401)
      requireValue(user.admin, '仅管理员可操作', 403)
      const id = Number.isSafeInteger(b.id) && b.id > 0 ? b.id : 0
      if (path === '/api/folder') {
        const name = field(b.name, 16)
        if (id)
          requireValue(db.prepare('UPDATE folders SET name=? WHERE id=?').run(name, id).changes, '分类不存在')
        else db.prepare("INSERT INTO folders(name,icon) VALUES(?,'folder')").run(name)
      } else if (path === '/api/remove-folder') {
        requireValue(db.prepare('SELECT COUNT(*) AS n FROM folders').get().n > 1, '请保留一个分类')
        requireValue(
          !db.prepare('SELECT 1 FROM works WHERE folder=?').get(id),
          '请先移走分类内的作品（含下架作品）',
        )
        db.prepare('DELETE FROM folders WHERE id=?').run(id)
      } else if (path === '/api/save') {
        const url = URL.parse(field(b.url, 2048))
        requireValue(
          url?.protocol === 'https:' && !url.username && !url.password && url.origin !== origin,
          '请使用独立站点的 HTTPS 地址，不含账号密码',
        )
        requireValue(
          Number.isInteger(b.folder) && db.prepare('SELECT 1 FROM folders WHERE id=?').get(b.folder),
          '请选择有效分类',
        )
        requireValue(Number.isInteger(b.position) && b.position >= 0 && b.position <= 9999, '序号应为 0–9999')
        const data = [
          b.folder,
          field(b.title, 40),
          url.href,
          field(b.description, 200, 0),
          choice(b.icon, icons),
          choice(b.mode, ['tab', 'frame']),
          choice(b.visibility, ['public', 'private', 'offline']),
          b.pinned ? 1 : 0,
          b.position,
        ]
        if (id)
          requireValue(
            db
              .prepare(
                'UPDATE works SET folder=?,title=?,url=?,description=?,icon=?,mode=?,visibility=?,pinned=?,position=? WHERE id=?',
              )
              .run(...data, id).changes,
            '作品已移除',
          )
        else
          db.prepare(
            'INSERT INTO works(folder,title,url,description,icon,mode,visibility,pinned,position) VALUES(?,?,?,?,?,?,?,?,?)',
          ).run(...data)
      } else if (path === '/api/remove') {
        db.prepare('DELETE FROM works WHERE id=?').run(id)
      } else return send({ error: '无此接口' }, 404)
      return send({ ok: true })
    } catch (e) {
      if (e.status) return send({ error: e.message }, e.status)
      if (e instanceof SyntaxError) return send({ error: '无效数据' }, 400)
      if (e.code === 'ENOENT') return send({ error: '文件未找到' }, 404)
      if (e.errcode === 2067) return send({ error: '该分类已存在' }, 409)
      console.error('Server error', e.code)
      send({ error: '服务暂不可用' }, 500)
    }
  })
  server.on('close', () => {
    clearInterval(sweep)
    db.close()
  })
  return server
}
