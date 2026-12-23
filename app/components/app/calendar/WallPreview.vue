<script setup>
import { computed, ref } from 'vue';
import { useElementSize } from '@vueuse/core';
import CalendarPage from './CalendarPage.vue';

const room = ref(null);
const { width, height } = useElementSize(room);
// Keep the same 12 × 18 inch layout as print, including font and pattern sizes.
const scale = computed(() => Math.max(0, Math.min(
  width.value * 0.68 / 1152,
  height.value * 0.55 / 1728,
  (height.value * 0.77 - 94) / 1728,
)));
</script>

<template>
  <div ref="room" class="room" aria-label="Calendar hanging on a wall">
    <img src="./wall.jpg" alt="" class="absolute inset-0 size-full object-cover" />
    <div class="paper" :style="{ transform: 'translate(-50%, -50%) scale(' + scale + ')' }">
      <CalendarPage class="h-full w-full overflow-hidden" />
    </div>
  </div>
</template>

<style scoped>
.room {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #e9dfcf;
}
.paper {
  position: absolute;
  left: 50%;
  top: max(46%, calc(50px + 38.5%));
  width: 12in;
  height: 18in;
  background: white;
  box-shadow: 2px 4px 6px #37190742, 12px 20px 42px #41250e40;
}
.paper::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(108deg, #fff6d91a, #5a342012);
}
.paper::after {
  content: '';
  position: absolute;
  top: -9px;
  left: calc(50% - 25px);
  width: 50px;
  height: 30px;
  border-radius: 4px;
  background: linear-gradient(#615e56, #22211e 55%, #46433e);
  box-shadow: 2px 5px 6px #0004;
}
</style>
