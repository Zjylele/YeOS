<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { X, ExternalLink } from '@lucide/vue'
import { api, launch, message, type Work, type Folder } from './api'
import Pixel from './Pixel.vue'
const props = defineProps<{ work?: Work; folder?: Folder; kind: 'folder' | 'work'; folders: Folder[] }>()
const emit = defineEmits(['close', 'saved'])
const draft = ref<Work>(
  props.work
    ? { ...props.work }
    : {
        id: 0,
        title: '',
        url: '',
        icon: props.folder?.icon || 'web',
        description: '',
        folder: props.folder?.id || props.folders[0].id,
        position: 100,
        mode: 'tab',
        pinned: false,
        visibility: 'public',
      },
)
const name = ref(props.folder?.name || ''),
  err = ref(''),
  busy = ref(false),
  deleting = ref(false),
  discarding = ref(false)
const form = ref<HTMLFormElement>()
const snapshot = () => JSON.stringify(props.kind === 'folder' ? name.value : draft.value)
const initial = snapshot()
function firstField() {
  const field = form.value?.querySelector<HTMLInputElement>('input')
  if (field && matchMedia('(pointer: fine)').matches) field.focus()
  else form.value?.focus()
}
onMounted(firstField)
function cancel() {
  if (busy.value) return
  if (deleting.value || discarding.value) {
    deleting.value = discarding.value = false
    nextTick(firstField)
  } else if (initial !== snapshot()) {
    discarding.value = true
    err.value = ''
    form.value?.focus()
  } else emit('close')
}
function chooseIcon(e: Event) {
  if (props.work || iconSelected) return
  draft.value.icon =
    props.folders.find((f) => f.id === Number((e.target as HTMLSelectElement).value))?.icon || 'web'
}
let iconSelected = false
function selectIcon(icon: string) {
  iconSelected = true
  draft.value.icon = icon
}
const icons = {
  web: '网页',
  tools: '试剂瓶',
  game: '手柄',
  pc: '电脑',
  folder: '文件夹',
  heart: '爱心',
  star: '星星',
  disc: '光盘',
}
function confirmRemoval() {
  deleting.value = true
  err.value = ''
  form.value?.focus()
}
function trial() {
  try {
    launch(draft.value.url)
    err.value = ''
  } catch {
    err.value = '请输入独立站点的 HTTPS 地址'
  }
}
async function submit() {
  if (busy.value) return
  if (discarding.value) return emit('close')
  busy.value = true
  err.value = ''
  try {
    if (props.kind === 'folder')
      await api(deleting.value ? 'remove-folder' : 'folder', { id: props.folder?.id, name: name.value })
    else await api(deleting.value ? 'remove' : 'save', draft.value)
    emit('saved', deleting.value ? '已移除' : '已保存')
  } catch (e) {
    err.value = message(e)
    deleting.value = false
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="veil" @keydown.esc.stop="!$event.isComposing && cancel()">
    <section class="box editor" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <div class="bar">
        <div id="editor-title">
          {{ kind === 'work' ? (work ? '编辑作品' : '添加作品') : folder ? '管理分类' : '新建分类' }}
        </div>
        <button class="wbtn" title="关闭表单" @click="cancel"><X /></button>
      </div>
      <form ref="form" tabindex="-1" @submit.prevent="submit">
        <div class="editor-fields">
          <p v-if="discarding">还有未保存的改动，确定放弃吗？</p>
          <p v-else-if="deleting">
            确定移除「{{
              kind === 'work' ? work?.title : folder?.name
            }}」吗？此操作无法撤销，已部署的应用不受影响。
          </p>
          <label v-else-if="kind === 'folder'"
            >分类名称<input required v-model.trim="name" placeholder="例如：创意实验" maxlength="16"
          /></label>
          <template v-else>
            <div class="row">
              <label
                >作品名称<input required v-model="draft.title" placeholder="输入名称" maxlength="40"
              /></label>
              <label
                >所在分类<select v-model="draft.folder" @change="chooseIcon">
                  <option v-for="f in folders" :key="f.id" :value="f.id">{{ f.name }}</option>
                </select></label
              >
            </div>
            <label
              >作品地址
              <div class="flex">
                <input required type="url" v-model.trim="draft.url" placeholder="https://" /><button
                  type="button"
                  class="btn"
                  @click="trial"
                >
                  <ExternalLink />试开
                </button>
              </div></label
            >
            <label
              >简介<input v-model="draft.description" placeholder="选填，最多 200 字" maxlength="200"
            /></label>
            <div class="icons">
              <button
                type="button"
                v-for="(label, i) in icons"
                :title="label"
                :class="{ chosen: i === draft.icon }"
                :aria-pressed="i === draft.icon"
                @click="selectIcon(i)"
              >
                <Pixel :name="i" />
              </button>
            </div>
            <div class="row">
              <label
                >打开方式<select v-model="draft.mode">
                  <option value="tab">新标签页</option>
                  <option value="frame">内置浏览器</option>
                </select></label
              >
              <label
                >可见范围<select v-model="draft.visibility">
                  <option value="public">公开</option>
                  <option value="private">仅管理员</option>
                  <option value="offline">已下架</option>
                </select></label
              >
            </div>
            <div class="row">
              <label
                >排序（小号在前）<input
                  type="number"
                  v-model.number="draft.position"
                  required
                  min="0"
                  max="9999" /></label
              ><label class="check"
                ><input
                  type="checkbox"
                  v-model="draft.pinned"
                  :true-value="1"
                  :false-value="0"
                />显示在桌面</label
              >
            </div>
            <small v-if="draft.visibility !== 'public'">此设置只影响作品目录，不会限制原网址的访问。</small>
          </template>
        </div>
        <div class="error" v-if="err" role="alert">{{ err }}</div>
        <footer>
          <button
            v-if="!deleting && !discarding && (kind === 'work' ? work : folder)"
            type="button"
            class="danger"
            @click="confirmRemoval"
          >
            移除
          </button>
          <button type="button" class="btn" @click="cancel">
            {{ discarding ? '继续编辑' : '取消' }}
          </button>
          <button class="btn primary" :disabled="busy">
            {{ discarding ? '放弃更改' : deleting ? '确定移除' : '保存' }}
          </button>
        </footer>
      </form>
    </section>
  </div>
</template>
