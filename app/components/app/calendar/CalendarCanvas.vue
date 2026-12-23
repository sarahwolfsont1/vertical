<script setup>
import { computed, ref, watch } from 'vue';
import { useElementSize } from '@vueuse/core';
import { Minus, Plus, Maximize, MoveHorizontal } from 'lucide-vue-next';
import CalendarPage from './CalendarPage.vue';

const viewport = ref(null);
const { width, height } = useElementSize(viewport);
const pageWidth = 12 * 96;
const pageHeight = 18 * 96;
const gutter = 24;
const toolbarSpace = 92;
const fitWidth = computed(() => Math.max(0.01, (width.value - gutter * 2) / pageWidth));
const fit = computed(() => Math.max(0.01, Math.min(fitWidth.value, (height.value - toolbarSpace * 2) / pageHeight)));
const minimum = computed(() => Math.min(0.15, fit.value));
const maximum = 3;
const zoom = ref(1);
const x = ref(0);
const y = ref(0);
const mode = ref('fit');

function reset(next = 'fit') {
  mode.value = next;
  zoom.value = next === 'fit' ? fit.value : Math.min(maximum, fitWidth.value);
  x.value = 0;
  y.value = next === 'fit' ? 0 : Math.max(0, (pageHeight * zoom.value - height.value) / 2 + toolbarSpace);
}

function clamp(value, limit) {
  return Math.max(-limit, Math.min(limit, value));
}

function constrain() {
  // Keep a reachable strip of paper in the viewport even after a long drag.
  x.value = clamp(x.value, (width.value + pageWidth * zoom.value) / 2 - 64);
  y.value = clamp(y.value, (height.value + pageHeight * zoom.value) / 2 - 96);
}

watch([width, height], () => {
  if (mode.value === 'free') constrain();
  else reset(mode.value);
}, { immediate: true });

function move(dx, dy, factor = 1, anchorX = 0, anchorY = 0) {
  mode.value = 'free';
  const next = Math.max(minimum.value, Math.min(maximum, zoom.value * factor));
  const ratio = next / zoom.value;
  x.value = anchorX + (x.value - anchorX) * ratio + dx;
  y.value = anchorY + (y.value - anchorY) * ratio + dy;
  zoom.value = next;
  constrain();
}

function point(event) {
  const rect = viewport.value.getBoundingClientRect();
  return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
}

function wheel(event) {
  const anchor = point(event);
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height.value : 1;
  const speed = event.ctrlKey ? 0.01 : 0.002;
  move(0, 0, Math.exp(-event.deltaY * unit * speed), anchor.x, anchor.y);
}

const pointers = new Map();
const dragging = ref(false);
function start(event) {
  if (event.button !== 0 || event.target.closest('button, input, a, [role="button"]') || pointers.size >= 2) return;
  viewport.value.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, point(event));
  dragging.value = true;
}

function drag(event) {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const current = point(event);
  pointers.set(event.pointerId, current);
  const dx = current.x - previous.x;
  const dy = current.y - previous.y;
  if (pointers.size === 1) return move(dx, dy);
  const other = [...pointers.values()].find(p => p !== current);
  const distance = p => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
  move(dx / 2, dy / 2, distance(current) / distance(previous),
    (previous.x + other.x) / 2, (previous.y + other.y) / 2);
}

function end(event) {
  pointers.delete(event.pointerId);
  dragging.value = pointers.size > 0;
}

function keyboard(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const actions = {
    ArrowLeft: () => move(48, 0), ArrowRight: () => move(-48, 0),
    ArrowUp: () => move(0, 48), ArrowDown: () => move(0, -48),
    '+': () => move(0, 0, 1.25), '=': () => move(0, 0, 1.25),
    '-': () => move(0, 0, 0.8), '0': () => reset(),
  };
  if (actions[event.key]) {
    event.preventDefault();
    actions[event.key]();
  }
}
</script>

<template>
  <div class="overflow-hidden bg-[#ebecef]">
    <div
      ref="viewport"
      tabindex="0"
      role="region"
      aria-label="Calendar canvas. Drag or use arrow keys to pan. Scroll, pinch or use plus and minus to zoom. Press zero to reset."
      class="absolute inset-0 touch-none select-none overflow-clip focus-visible:outline-offset-[-3px]"
      :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
      @pointerdown="start"
      @pointermove="drag"
      @lostpointercapture="end"
      @pointercancel="end"
      @pointerup="end"
      @wheel.prevent="wheel"
      @keydown.self="keyboard"
    >
      <div
        class="absolute left-1/2 top-1/2 h-[18in] w-[12in] origin-top-left bg-white shadow-[0_2px_6px_#18182826,0_16px_48px_#18182821] ring-1 ring-black/10"
        :style="{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ') translate(-50%,-50%)' }"
      >
        <CalendarPage interactive class="h-full w-full" />
      </div>
    </div>
    <div role="group" aria-label="Canvas controls" class="tools absolute bottom-10 right-4 flex items-center rounded-full border bg-white p-1 text-xs font-medium shadow-md">
      <button aria-label="Zoom out" title="Zoom out" :disabled="zoom <= minimum" @click="move(0, 0, 0.8)"><Minus /></button>
      <output class="w-12 text-center tabular-nums">{{ Math.round(zoom * 100) }}%</output>
      <button aria-label="Zoom in" title="Zoom in" :disabled="zoom >= maximum" @click="move(0, 0, 1.25)"><Plus /></button>
      <span class="mx-1 h-4 border-l" />
      <button aria-label="Fit width" title="Fit width" @click="reset('width')"><MoveHorizontal /></button>
      <button class="gap-1.5 px-2.5" title="Fit and center calendar" @click="reset()"><Maximize /> Reset</button>
    </div>
  </div>
</template>

<style scoped>
.tools button {
  @apply flex h-8 min-w-8 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 disabled:opacity-40;
}
.tools svg { @apply size-4; }
</style>
