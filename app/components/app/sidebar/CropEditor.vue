<script setup>
import { computed, ref } from 'vue'
import { useElementSize } from '@vueuse/core'
import { dragCrop } from '@/components/app/calendar/cropMath'

// Shows the whole image with the crop rectangle on top. Drag inside the
// rectangle to move it, or drag a handle to trim that side or corner.
const props = defineProps({
  image: { type: Object, required: true },
  label: { type: String, required: true },
  // Width-to-height ratio the crop keeps, or null for free cropping.
  ratio: { type: Number, default: null },
})
const emit = defineEmits(['update:crop'])

const handles = [
  { id: 'nw', label: 'top-left corner', class: 'left-0 top-0 cursor-nwse-resize' },
  { id: 'n', label: 'top edge', class: 'left-1/2 top-0 cursor-ns-resize' },
  { id: 'ne', label: 'top-right corner', class: 'left-full top-0 cursor-nesw-resize' },
  { id: 'e', label: 'right edge', class: 'left-full top-1/2 cursor-ew-resize' },
  { id: 'se', label: 'bottom-right corner', class: 'left-full top-full cursor-nwse-resize' },
  { id: 's', label: 'bottom edge', class: 'left-1/2 top-full cursor-ns-resize' },
  { id: 'sw', label: 'bottom-left corner', class: 'left-0 top-full cursor-nesw-resize' },
  { id: 'w', label: 'left edge', class: 'left-0 top-1/2 cursor-ew-resize' },
]

const frame = ref(null)
const { width, height } = useElementSize(frame)
// Tall images would push the controls far down; cap the editor's height.
const frameStyle = computed(() => ({
  aspectRatio: props.image.aspect,
  width: `min(100%, ${280 * props.image.aspect}px)`,
}))
const cropStyle = computed(() => {
  const { x, y, w, h } = props.image.crop
  return { left: x + '%', top: y + '%', width: w + '%', height: h + '%' }
})

let drag = null
function start(event, handle) {
  if (event.button !== 0) return
  event.stopPropagation()
  drag = { handle, x: event.clientX, y: event.clientY, crop: { ...props.image.crop } }
  frame.value.setPointerCapture(event.pointerId)
}
function move(event) {
  if (!drag || !width.value || !height.value) return
  const dx = (event.clientX - drag.x) / width.value * 100
  const dy = (event.clientY - drag.y) / height.value * 100
  emit('update:crop', dragCrop(drag.crop, drag.handle, dx, dy, props.ratio, props.image.aspect))
}
function end() {
  drag = null
}

// Arrow keys move the crop; with Alt they trim from the bottom-right corner.
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function nudge(event) {
  const direction = arrows[event.key]
  if (!direction) return
  event.preventDefault()
  const step = event.shiftKey ? 5 : 1
  const handle = event.altKey ? 'se' : 'move'
  emit('update:crop', dragCrop(props.image.crop, handle, direction[0] * step, direction[1] * step, props.ratio, props.image.aspect))
}
</script>

<template>
  <div
    ref="frame"
    class="relative mx-auto touch-none select-none overflow-hidden rounded-md bg-muted"
    :style="frameStyle"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
  >
    <img :src="image.url" :alt="label" draggable="false" class="absolute inset-0 size-full max-w-none" />
    <div
      role="application"
      tabindex="0"
      :aria-label="'Crop for ' + label + '. Drag to move, drag the handles to trim. Arrow keys move; Alt with arrow keys resizes.'"
      class="group absolute cursor-move shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] outline outline-1 outline-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-sky-400"
      :style="cropStyle"
      @pointerdown="start($event, 'move')"
      @keydown="nudge"
    >
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-0 transition-opacity group-hover:opacity-100 group-active:opacity-100">
        <span v-for="cell in 9" :key="cell" class="border border-white/30" />
      </div>
      <span
        v-for="handle in handles"
        :key="handle.id"
        aria-hidden="true"
        :title="'Drag the ' + handle.label"
        :class="['absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-zinc-900/40 bg-white shadow', handle.class]"
        @pointerdown="start($event, handle.id)"
      />
    </div>
  </div>
</template>
