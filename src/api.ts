export type User = { name: string; admin: boolean }
export type Folder = { id: number; name: string; icon: string }
export type Work = {
  id: number
  title: string
  folder: number
  description: string
  url: string
  icon: string
  mode: 'tab' | 'frame'
  visibility: 'public' | 'private' | 'offline'
  pinned: number | boolean
  position: number
}
export type Catalog = { user: User; works: Work[]; folders: Folder[] }
export async function api<T = unknown>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    '/api/' + path,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  ).catch(() => {
    throw new Error('无法连接桌面服务，请检查网络。')
  })
  if (r.status === 401) window.dispatchEvent(new Event('expired'))
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || '操作失败，请重试')
  return data
}
export function launch(url: string) {
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.origin === location.origin)
    throw new Error('请使用独立站点的 HTTPS 地址')
  window.open(parsed.href, '_blank', 'noopener,noreferrer')
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : '出现意外错误'
}
