<script setup lang="ts">
import { ref, onMounted, watch, nextTick, defineAsyncComponent } from 'vue'
import {
  Sun,
  Moon,
  Maximize,
  Minimize,
  Wifi,
  WifiOff,
  UserRound,
  ArrowRight,
  KeyRound,
  ArrowLeft,
  ShieldCheck,
  LogOut,
  TriangleAlert,
} from '@lucide/vue'
import Pixel from './Pixel.vue'
import { api, message, type User } from './api'
const Desktop = defineAsyncComponent(() => import('./Desktop.vue'))
const inputs = ref<HTMLElement>()
const editing = ref(false)
function focusFirst() {
  inputs.value?.querySelector('input')?.focus()
}
const user = ref<User | null>(null),
  setup = ref(false),
  admin = ref(false),
  ready = ref(false),
  busy = ref(false),
  error = ref(''),
  nickname = ref(''),
  account = ref(''),
  password = ref(''),
  code = ref(''),
  hint = ref(false)
watch(user, () => (editing.value = false))
const night = ref(localStorage.night === 'true'),
  still = ref(localStorage.still === 'true'),
  online = ref(navigator.onLine)
const full = ref(false),
  clock = ref(''),
  date = ref('')
function tick() {
  const d = new Date()
  clock.value = d.toTimeString().slice(0, 5)
  date.value = d.getMonth() + 1 + '月' + d.getDate() + '日 周' + '日一二三四五六'[d.getDay()]
}
tick()
setInterval(tick, 10000)
document.addEventListener('fullscreenchange', () => (full.value = !!document.fullscreenElement))
async function fullscreen() {
  try {
    if (full.value) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    alert('当前浏览器不支持全屏模式')
  }
}
const canFull = document.fullscreenEnabled
watch(night, (v) => (localStorage.night = String(v)))
watch(still, (v) => (localStorage.still = String(v)))
function mode(next: boolean) {
  admin.value = next
  hint.value = false
  password.value = ''
  code.value = ''
  error.value = ''
  if (!user.value) nextTick(focusFirst)
}
async function restore() {
  try {
    const data = await api<{ user: User | null; setup: boolean }>('me')
    setup.value = data.setup
    if (user.value?.name !== data.user?.name || user.value?.admin !== data.user?.admin) user.value = data.user
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(async () => {
  await restore()
  if (matchMedia('(pointer: fine)').matches && document.activeElement === document.body) focusFirst()
})
window.addEventListener('expired', () => {
  user.value = null
  mode(false)
  error.value = '会话已结束，请重新登录。'
})
window.addEventListener('online', () => {
  online.value = true
  restore()
})
window.addEventListener('offline', () => (online.value = false))
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('yeos-session') : null
if (channel) channel.onmessage = () => location.reload()
async function login() {
  if (busy.value) return
  if (!ready.value) {
    error.value = ''
    await restore()
    if (!ready.value || user.value) return
  }
  if (!(admin.value ? account.value : nickname.value).trim()) {
    error.value = admin.value ? '请输入账号' : '请先输入昵称'
    inputs.value
      ?.querySelector<HTMLInputElement>(admin.value ? '[name="account"]' : '[name="nickname"]')
      ?.focus()
    return
  }
  busy.value = true
  error.value = ''
  try {
    user.value = admin.value
      ? await api<User>('login', { name: account.value, password: password.value, code: code.value.trim() })
      : await api<User>('guest', { name: nickname.value })
    if (admin.value) setup.value = false
    mode(false)
    nickname.value = ''
    account.value = ''
    channel?.postMessage('in')
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}
async function logout() {
  try {
    await api('logout', {})
    user.value = null
    mode(false)
    channel?.postMessage('out')
    await restore()
  } catch (e) {
    alert(message(e))
  }
}
</script>
<template>
  <main :class="{ night, still }">
    <div class="wallpaper"></div>
    <header class="system" :inert="editing">
      <div class="brand"><img src="/mark.svg" alt="" /> YeOS</div>
      <aside>
        <button @click="night = !night" :title="night ? '切换晴天' : '切换夜景'">
          <Sun v-if="!night" /><Moon v-else />
        </button>
        <button v-if="canFull" @click="fullscreen" :title="full ? '退出全屏' : '全屏'">
          <Minimize v-if="full" /><Maximize v-else />
        </button>
        <Wifi v-if="online" aria-label="在线" /><WifiOff v-else aria-label="离线" />
        <time
          ><span>{{ date }}</span> {{ clock }}</time
        >
        <button v-if="user" @click="logout" title="退出登录"><LogOut /></button>
      </aside>
    </header>
    <section v-if="!user" class="login-area">
      <div class="box login">
        <div class="bar">
          <div>
            <KeyRound v-if="admin" /><UserRound v-else />{{
              hint ? '登录帮助' : admin ? (setup ? '初始化管理员' : '管理员登录') : '游客登录'
            }}
          </div>
          <button class="wbtn" @click="hint = !hint" :title="hint ? '返回' : '登录帮助'">
            {{ hint ? '×' : '?' }}
          </button>
        </div>
        <form @submit.prevent="login" v-if="!hint">
          <div class="identity">
            <div class="mascot"><i>✦</i><Pixel name="pc" /><i>✦</i></div>
            <div>
              <h1>YeOS</h1>
              <p>
                {{ admin ? (setup ? '设置你的管理员账号' : '欢迎回来，管理员') : '欢迎来到我的作品桌面' }}
              </p>
            </div>
          </div>
          <div class="inputs" ref="inputs" @input="error = ''">
            <template v-if="admin">
              <label class="field" v-if="setup"
                ><ShieldCheck /><input
                  v-model="code"
                  aria-label="一次性设置码"
                  placeholder="一次性设置码"
                  required
                  autocomplete="off"
              /></label>
              <label class="field"
                ><UserRound /><input
                  v-model="account"
                  name="account"
                  maxlength="32"
                  aria-label="管理员账号"
                  placeholder="管理员账号"
                  autocomplete="username"
                  required
              /></label>
              <label class="field"
                ><KeyRound /><input
                  v-model="password"
                  maxlength="128"
                  minlength="12"
                  type="password"
                  aria-label="管理员密码"
                  :placeholder="setup ? '设置密码（至少 12 位）' : '管理员密码'"
                  :autocomplete="setup ? 'new-password' : 'current-password'"
                  required
              /></label>
              <small v-if="setup">设置码保存在服务器的 .data/setup.txt</small>
            </template>
            <label v-else class="field"
              ><UserRound /><input
                aria-label="昵称"
                name="nickname"
                v-model="nickname"
                maxlength="20"
                autocomplete="nickname"
                placeholder="输入昵称即可参观，无需注册"
            /></label>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
            <button class="btn primary enter" :disabled="busy">
              {{
                !ready && error
                  ? '重新连接'
                  : busy
                    ? '正在登录…'
                    : admin && setup
                      ? '创建并进入'
                      : '进入桌面'
              }}<ArrowRight />
            </button>
            <button type="button" class="swap" @click="mode(!admin)">
              <ArrowLeft v-if="admin" /><ShieldCheck v-else />{{ admin ? '返回游客登录' : '管理员登录' }}
            </button>
          </div>
        </form>
        <div v-else class="help">
          <Pixel name="pc" />
          <h2>欢迎来到 YeOS</h2>
          <p>输入昵称即可参观，无须注册。单击文件夹，选择作品即可试用。</p>
          <p>管理员可以添加、整理和发布作品。首次设置需要服务器上的一次性设置码。</p>
          <button class="btn" @click="hint = false">返回登录</button>
        </div>
      </div>
    </section>
    <Desktop
      v-else
      :key="user.name + user.admin"
      :user="user"
      v-model:night="night"
      v-model:still="still"
      @logout="logout"
      @reset="restore"
      @editing="editing = $event"
    />
    <div v-if="!online" class="offline"><TriangleAlert /> 网络已断开</div>
    <div class="rotate">
      <div class="phone">↻</div>
      <b>请旋转设备至横屏</b><span>横屏后继续使用 YeOS</span>
    </div>
  </main>
</template>
