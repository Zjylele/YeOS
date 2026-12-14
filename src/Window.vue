<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Minus, Square, X, Copy } from '@lucide/vue'
import Pixel from './Pixel.vue'
const props = defineProps<{
  title: string
  icon: string
  active: boolean
  z: number
  offset: number
  compact?: boolean
}>()
const emit = defineEmits(['focus', 'min', 'close'])
const el = ref<HTMLElement>()
const max = ref(false),
  drag = ref(false)
const w = ref(props.compact ? 412 : 790),
  h = ref(props.compact ? 395 : 494),
  x = ref(0),
  y = ref(0)
const style = computed(() => ({
  width: w.value + 'px',
  height: h.value + 'px',
  left: x.value + 'px',
  top: y.value + 'px',
  zIndex: props.z,
}))
const clamp = (v: number, limit: number) => Math.min(Math.max(v, 0), Math.max(limit, 0))
const singleWindow = matchMedia('(max-height: 640px), (max-width: 900px), (pointer: coarse)')
let positioned = false
function fit(center = false) {
  // Leave the desktop geometry intact while CSS fills the touch viewport.
  if (singleWindow.matches) return
  const parent = el.value!.parentElement!
  const width = parent.clientWidth,
    height = parent.clientHeight
  if (!width || !height) return
  w.value = Math.min(w.value, width - 10)
  h.value = Math.min(h.value, height - 10)
  const n = (props.offset % 5) * 19
  x.value = clamp(center || !positioned ? (width - w.value) / 2 + n : x.value, width - w.value)
  y.value = clamp(center || !positioned ? (height - h.value) / 2 + n : y.value, height - h.value)
  positioned = true
}
const ro = new ResizeObserver(() => fit())
onMounted(() => {
  fit(true)
  ro.observe(el.value!.parentElement!)
})
onBeforeUnmount(() => ro.disconnect())
function move(e: PointerEvent, resize = false) {
  if (singleWindow.matches || max.value || e.button !== 0 || (e.target as HTMLElement).closest('button'))
    return
  const grip = e.currentTarget as HTMLElement
  const parent = el.value!.parentElement!
  grip.setPointerCapture(e.pointerId)
  drag.value = true
  const sx = x.value,
    sy = y.value,
    sw = w.value,
    sh = h.value
  grip.onpointermove = (p) => {
    const dx = p.clientX - e.clientX,
      dy = p.clientY - e.clientY
    if (resize) {
      w.value = Math.max(340, Math.min(parent.clientWidth - sx, sw + dx))
      h.value = Math.max(240, Math.min(parent.clientHeight - sy, sh + dy))
    } else {
      x.value = clamp(sx + dx, parent.clientWidth - sw)
      y.value = clamp(sy + dy, parent.clientHeight - sh)
    }
  }
  grip.onlostpointercapture = () => {
    drag.value = false
    grip.onpointermove = null
  }
}
</script>
<template>
  <section
    ref="el"
    role="dialog"
    :aria-label="title"
    class="box win"
    :class="{ max, active, drag }"
    :style="style"
    @pointerdown="emit('focus')"
    @focusin="emit('focus')"
  >
    <div class="bar" @pointerdown="move" @dblclick.self="max = !max">
      <div>
        <Pixel :name="icon" /><span>{{ title }}</span>
      </div>
      <nav>
        <button title="最小化" class="wbtn" @click="emit('min')"><Minus /></button>
        <button class="wbtn maximize" :title="max ? '还原' : '最大化'" @click="max = !max">
          <Copy v-if="max" /><Square v-else />
        </button>
        <button title="关闭" class="wbtn" @click="emit('close')"><X /></button>
      </nav>
    </div>
    <slot />
    <div v-if="!max" class="grip" @pointerdown="move($event, true)"></div>
  </section>
</template>
