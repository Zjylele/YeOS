<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, defineAsyncComponent, watch } from 'vue'
import {
  Pencil,
  FolderPlus,
  Search,
  Plus,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  LockKeyhole,
  LogOut,
  Check,
  Pin,
  UserRound,
  Expand,
  X,
  Folders,
  Monitor,
  ChevronRight,
} from '@lucide/vue'
import Pixel from './Pixel.vue'
import Window from './Window.vue'
import { api, launch, message, type Catalog, type User, type Folder, type Work } from './api'
const Editor = defineAsyncComponent(() => import('./Editor.vue'))
const props = defineProps<{ user: User }>()
const emit = defineEmits(['logout', 'reset', 'editing'])
const night = defineModel<boolean>('night'),
  still = defineModel<boolean>('still')
const apps = {
  files: { title: '作品集', icon: 'folder' },
  browser: { title: '浏览器', icon: 'web' },
  about: { title: '关于我', icon: 'pc' },
  settings: { title: '系统设置', icon: 'gear' },
}
type AppKey = keyof typeof apps
type Win = {
  key: string
  title: string
  icon: string
  z: number
  min: boolean
  work?: Work
  reload: number
  source?: AppKey
}
const windows = ref<Win[]>([]),
  folders = ref<Folder[]>([]),
  works = ref<Work[]>([])
const active = computed(() => windows.value.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0])
const dockApps = computed(() =>
  Object.entries(apps).map(([id, app]) => ({
    ...app,
    key: id as AppKey,
    win: windows.value.find((w) => w.key === id),
  })),
)
const openWorks = computed(() => windows.value.filter((w) => w.work))
const hiddenWindows = ref<string[]>([])
const canRestore = computed(() => !active.value && hiddenWindows.value.length > 0)
function toggleDesktop() {
  if (canRestore.value) {
    for (const w of windows.value) if (hiddenWindows.value.includes(w.key)) w.min = false
    hiddenWindows.value = []
  } else {
    hiddenWindows.value = windows.value.filter((w) => !w.min).map((w) => w.key)
    for (const w of windows.value) w.min = true
  }
}
let z = 1
const query = ref(''),
  address = ref(''),
  current = ref(0),
  menu = ref(false),
  note = ref(localStorage.getItem('yeos-note') !== 'false'),
  toast = ref(''),
  problem = ref(''),
  loading = ref(true)
const hostname = (url: string) => new URL(url).hostname
watch(note, (visible) => localStorage.setItem('yeos-note', String(visible)))
const categoryCounts = computed(() => {
  const counts = new Map<number, number>()
  for (const item of works.value) counts.set(item.folder, (counts.get(item.folder) ?? 0) + 1)
  return counts
})
const activeFolder = computed(() => folders.value.find((f) => f.id === current.value))
const pinned = computed(() => works.value.filter((w) => w.pinned && w.visibility !== 'offline'))
const editor = ref<{ kind: 'folder' | 'work'; work?: Work; folder?: Folder }>()
let returnFocus: HTMLElement | null = null
watch(editor, (value) => {
  emit('editing', !!value)
  if (value) returnFocus = document.activeElement as HTMLElement
  else requestAnimationFrame(() => returnFocus?.focus({ preventScroll: true }))
})
const context = ref<{ left: string; top: string }>()
const match = (work: Work, q: string) =>
  [work.title, work.description, work.url].join(' ').toLowerCase().includes(q.trim().toLowerCase())
const filtered = computed(() =>
  works.value.filter((w) => (!current.value || w.folder === current.value) && match(w, query.value)),
)
const available = computed(() =>
  works.value.filter((w) => w.visibility !== 'offline' && match(w, address.value)),
)
const root = computed(() => !current.value && !query.value.trim())
const shownWorks = computed(() =>
  root.value ? [...filtered.value].sort((a, b) => Number(b.pinned) - Number(a.pinned)) : filtered.value,
)
function clearSearch(e: Event, browser = false) {
  if (browser) address.value = ''
  else query.value = ''
  const field = (e.currentTarget as HTMLElement).closest('.search')?.querySelector('input')
  field?.focus()
}
function firstMatch(e: KeyboardEvent, items: Work[], source: AppKey) {
  if (!e.isComposing && items.length && items[0].visibility !== 'offline') run(items[0], source)
}
let timer: number
function notify(text: string) {
  toast.value = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (toast.value = ''), 2800)
}
function focus(w: Win) {
  hiddenWindows.value = []
  if (active.value !== w || w.min) {
    w.z = ++z
    w.min = false
  }
}
function close(w: Win) {
  windows.value = windows.value.filter((x) => x !== w)
}
function toggle(w: Win) {
  if (active.value === w) w.min = true
  else focus(w)
}
function open(key: AppKey, work?: Work, source?: AppKey) {
  hiddenWindows.value = []
  const id = work ? 'work' + work.id : key
  const existing = windows.value.find((w) => w.key === id)
  if (existing) {
    if (work) existing.source = source
    focus(existing)
    return
  }
  const app = work || apps[key]
  windows.value.push({
    key: id,
    title: app.title,
    icon: app.icon,
    min: false,
    z: ++z,
    work,
    reload: 0,
    source,
  })
}
function folder(id = 0) {
  current.value = id
  query.value = ''
  open('files')
}
function run(work: Work, source?: AppKey) {
  if (work.visibility === 'offline') {
    notify('该作品已下架')
    return
  }
  if (work.mode === 'frame') open('browser', work, source)
  else launch(work.url)
}
function back(w: Win) {
  if (w.source) open(w.source)
  else folder(w.work?.folder)
}
function add() {
  if (!folders.value.length) return notify('请等目录加载完成后再添加作品')
  editor.value = { kind: 'work', folder: activeFolder.value }
}
function saved(text: string) {
  editor.value = undefined
  notify(text)
  sync()
}
let request = 0
const syncing = ref(false)
async function sync() {
  const id = ++request
  syncing.value = true
  try {
    const data = await api<Catalog>('catalog')
    if (id !== request) return
    if (data.user.admin !== props.user.admin || data.user.name !== props.user.name) {
      emit('reset')
      return
    }
    folders.value = data.folders
    works.value = data.works
    if (!activeFolder.value) current.value = 0
    const byId = new Map(data.works.map((item) => [item.id, item]))
    windows.value = windows.value.filter((w) => {
      if (!w.work) return true
      const item = byId.get(w.work.id)
      if (!item || item.visibility === 'offline' || item.url !== w.work.url) return false
      w.work = item
      w.title = item.title
      w.icon = item.icon
      return true
    })
    problem.value = ''
  } catch (e) {
    if (id === request) problem.value = message(e)
  } finally {
    if (id === request) {
      loading.value = false
      syncing.value = false
    }
  }
}
async function refresh() {
  await sync()
  if (!syncing.value) notify(problem.value || '作品目录已刷新')
}
function showContext(e: MouseEvent) {
  menu.value = false
  context.value = {
    left: Math.min(e.clientX, innerWidth - 185) + 'px',
    top: Math.min(e.clientY, innerHeight - 208) + 'px',
  }
}
function toggleMenu() {
  menu.value = !menu.value
  context.value = undefined
}
function collapse() {
  context.value = undefined
  menu.value = false
}
function outside(e: Event) {
  if (!(e.target as HTMLElement).closest('.popup,.start')) collapse()
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape' && !editor.value) collapse()
}
function foreground() {
  if (!document.hidden) sync()
}
onMounted(() => {
  open('files')
  sync()
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
  document.addEventListener('visibilitychange', foreground)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
  document.removeEventListener('visibilitychange', foreground)
  clearTimeout(timer)
})
async function expand(e: MouseEvent) {
  const frame = (e.currentTarget as HTMLElement).closest('.win')?.querySelector('iframe')
  try {
    await frame!.requestFullscreen()
  } catch {
    notify('无法全屏，请在新标签页打开')
  }
}
</script>
<template>
  <div class="desk" :inert="!!editor" @contextmenu.self.prevent="showContext">
    <div class="shortcuts" @contextmenu.self.prevent="showContext">
      <button v-for="(app, key) in apps" @click="key === 'files' ? folder() : open(key)" :title="app.title">
        <Pixel :name="app.icon" /><span>{{ app.title }}</span>
      </button>
      <button v-for="p in pinned" @click="run(p)" :title="p.title">
        <Pixel :name="p.icon" /><span>{{ p.title }}</span>
      </button>
    </div>
    <div v-if="note" class="note">
      <button title="收起便签" @click="note = false"><X /></button><b>Hi, {{ user.name }}!</b>
      <p>欢迎来访<span> ✧</span></p>
      <svg
        viewBox="0 0 80 41"
        width="70"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2.6"
      >
        <path
          d="M27 3C4 7 6 36 27 38S55 6 32 3L27 3M22 13v5m10-6v4M20 25q10 9 17-3M53 8l4-5m1 12 8-4m-7 12h8"
        />
      </svg>
    </div>
    <Window
      v-for="(w, i) in windows"
      :key="w.key"
      v-show="!w.min"
      :title="w.key === 'files' && activeFolder ? activeFolder.name : w.title"
      :icon="w.icon"
      :offset="i"
      :z="w.z"
      :active="active === w"
      :compact="['about', 'settings'].includes(w.key)"
      @focus="focus(w)"
      @min="w.min = true"
      @close="close(w)"
    >
      <template v-if="w.key === 'files'">
        <div class="toolbar">
          <button v-if="!root" class="small" title="返回作品集" @click="folder()"><ArrowLeft /></button>
          <div class="search">
            <Search /><input
              type="search"
              v-model="query"
              :placeholder="activeFolder ? '搜索此分类' : '搜索作品'"
              aria-label="搜索作品"
              @keydown.enter="query.trim() && firstMatch($event, shownWorks, 'files')"
              @keydown.esc="clearSearch($event)"
            /><button v-if="query" title="清空搜索" @click="clearSearch($event)"><X /></button>
          </div>
          <button class="small" title="刷新目录" :disabled="syncing" @click="refresh"><RefreshCw /></button>
          <template v-if="user.admin">
            <button
              v-if="root"
              class="small"
              title="新建分类"
              :disabled="loading"
              @click="editor = { kind: 'folder' }"
            >
              <FolderPlus />
            </button>
            <button class="btn primary" :disabled="!folders.length" @click="add"><Plus />添加作品</button>
          </template>
        </div>
        <div class="scroll catalog" :key="current">
          <div class="empty" v-if="problem">{{ problem }}<button class="btn" @click="sync">重试</button></div>
          <div v-else-if="loading" class="empty">正在打开…</div>
          <template v-else>
            <div v-if="root" class="folders" :class="{ compact: works.length }">
              <div v-for="f in folders" :key="f.id" class="folder-tile">
                <button class="tile" @click="folder(f.id)">
                  <div class="folder-art">
                    <Pixel name="folder" /><Pixel v-if="f.icon !== 'folder'" :name="f.icon" />
                  </div>
                  <b>{{ f.name }}</b>
                  <small>{{ categoryCounts.get(f.id) ?? 0 }} 个作品</small>
                </button>
                <button
                  v-if="user.admin"
                  class="edit"
                  :title="'管理分类 ' + f.name"
                  @click="editor = { kind: 'folder', folder: f }"
                >
                  <Pencil />
                </button>
              </div>
            </div>
            <p v-if="root && !works.length" class="catalog-hint">
              {{
                user.admin
                  ? '点击「添加作品」，把第一个项目放到桌面上。'
                  : '暂时还没有公开作品，欢迎下次再来。'
              }}
            </p>
            <div v-else-if="!filtered.length" class="empty">
              <Pixel :name="query ? 'disc' : 'folder'" />{{ query ? '没有匹配的作品' : '这个文件夹还是空的' }}
              <button v-if="user.admin && !query" class="btn" @click="add">添加第一个作品</button>
              <button v-else class="btn" @click="folder()">返回作品集</button>
            </div>
            <div class="list" v-else>
              <h3 class="list-title" v-if="root">全部作品</h3>
              <article v-for="p in shownWorks" :key="p.id">
                <button class="work" :title="p.url" @click="run(p, 'files')">
                  <Pixel :name="p.icon" />
                  <div>
                    <b>{{ p.title }}</b><small>{{ p.description || hostname(p.url) }}</small>
                  </div>
                  <Pin v-if="p.pinned" aria-label="已固定到桌面" /><LockKeyhole
                    v-if="p.visibility === 'private'"
                    aria-label="仅管理员可见"
                  /><small v-if="p.visibility === 'offline'">已下架</small
                  ><ExternalLink v-else-if="p.mode === 'tab'" /><ChevronRight v-else />
                </button>
                <button
                  v-if="user.admin"
                  class="small"
                  :title="'编辑 ' + p.title"
                  @click="editor = { kind: 'work', work: p }"
                >
                  <Pencil />
                </button>
              </article>
            </div>
          </template>
        </div>
        <footer class="status">
          <span>{{ root ? folders.length + ' 个分类 · ' : '' }}{{ filtered.length }} 个作品</span
          ><span>{{ user.admin ? '管理员' : '单击打开' }}</span>
        </footer>
      </template>
      <template v-else-if="w.key === 'browser'">
        <div class="toolbar">
          <button title="回到作品集" class="small" @click="folder()"><Folders /></button>
          <div class="search">
            <Search /><input
              v-model="address"
              type="search"
              placeholder="搜索已收录的作品"
              aria-label="搜索已收录的作品"
              @keydown.enter="address.trim() && firstMatch($event, available, 'browser')"
              @keydown.esc="clearSearch($event, true)"
            /><button v-if="address" title="清空搜索" @click="clearSearch($event, true)"><X /></button>
          </div>
          <button title="刷新目录" class="small" :disabled="syncing" @click="refresh"><RefreshCw /></button>
        </div>
        <div class="scroll">
          <div v-if="problem" class="empty">{{ problem }}<button class="btn" @click="sync">重试</button></div>
          <div v-else-if="loading" class="empty">正在打开…</div>
          <div class="empty" v-else-if="!available.length">
            <Pixel name="web" />{{ address ? '没有匹配的作品' : '还没有可浏览的作品'
            }}<button class="btn" @click="folder()">查看作品集</button>
          </div>
          <div v-else class="list">
            <h3>浏览作品</h3>
            <article v-for="p in available" :key="p.id">
              <button class="work" @click="run(p, 'browser')">
                <Pixel :name="p.icon" />
                <div>
                  <b>{{ p.title }}</b><small>{{ p.url }}</small>
                </div>
              </button>
              <button class="small" title="新标签页打开" @click="launch(p.url)"><ExternalLink /></button>
            </article>
          </div>
        </div>
      </template>
      <template v-else-if="w.work">
        <div class="toolbar">
          <button class="small" title="返回目录" @click="back(w)"><ArrowLeft /></button>
          <button title="重新加载" class="small" @click="w.reload++"><RefreshCw /></button>
          <input class="address" :value="w.work.url" readonly aria-label="网址" />
          <button title="全屏浏览" class="small" @click="expand"><Expand /></button>
          <button class="btn" @click="launch(w.work.url)"><ExternalLink />新标签页</button>
        </div>
        <iframe
          :key="w.reload"
          :title="w.title"
          :src="w.work.url"
          sandbox="allow-scripts allow-same-origin allow-forms allow-pointer-lock"
          allowfullscreen
          referrerpolicy="no-referrer"
        ></iframe>
      </template>
      <div v-else-if="w.key === 'settings'" class="scroll settings">
        <h3>桌面壁纸</h3>
        <div class="row">
          <button class="wall-option" v-for="(v, i) in ['晴日草甸', '星夜山谷']" @click="night = !!i">
            <span :class="{ dusk: i }"></span>{{ v }} <Check v-if="night === !!i" />
          </button>
        </div>
        <label class="check"><input type="checkbox" v-model="still" />减少动画</label>
        <label class="check"><input type="checkbox" v-model="note" />显示欢迎便签</label>
      </div>
      <div v-else class="scroll help">
        <Pixel name="pc" />
        <h2>欢迎来到 YeOS</h2>
        <p>这里收藏了我做的网页、小工具和小游戏。打开「作品集」，单击图标就能体验。</p>
        <button class="btn" @click="folder()">
          查看作品集 <ArrowLeft style="transform: rotate(180deg)" />
        </button>
      </div>
    </Window>
  </div>
  <nav class="dock" :inert="!!editor">
    <button class="start" title="开始菜单" @click="toggleMenu">
      <img src="/mark.svg" alt="" />
    </button>
    <button
      v-for="app in dockApps"
      :key="app.key"
      :title="app.title"
      :class="{ running: app.win, chosen: app.win && active === app.win }"
      @click="app.win ? toggle(app.win) : open(app.key)"
    >
      <Pixel :name="app.icon" />
    </button>
    <button
      v-for="w in openWorks"
      :key="w.key"
      :title="w.title"
      :class="{ running: true, chosen: active === w }"
      @click="toggle(w)"
    >
      <Pixel :name="w.icon" />
    </button>
    <button
      :title="canRestore ? '恢复窗口' : '显示桌面'"
      :class="{ chosen: canRestore }"
      @click="toggleDesktop"
    >
      <Monitor />
    </button>
  </nav>
  <div v-if="context" class="popup box" :style="context" @click="collapse">
    <button @click="folder()"><Folders />打开作品集</button
    ><button @click="refresh"><RefreshCw />刷新目录</button>
    <button v-if="user.admin" @click="add"><Plus />添加作品</button
    ><button @click="open('settings')"><Pixel name="gear" />系统设置</button>
  </div>
  <div v-if="menu" class="popup box menu" @click="collapse">
    <strong><UserRound />{{ user.name }} · {{ user.admin ? '管理员' : '游客' }}</strong>
    <button v-for="(app, key) in apps" @click="open(key)"><Pixel :name="app.icon" />{{ app.title }}</button>
    <button @click="emit('logout')"><LogOut />退出登录</button>
  </div>
  <Editor v-if="editor" v-bind="editor" :folders="folders" @close="editor = undefined" @saved="saved" />
  <div v-if="toast && !editor" class="toast" role="status">{{ toast }}</div>
</template>
