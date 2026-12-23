<script setup>
import { computed, ref } from 'vue';
import { useElementSize } from '@vueuse/core';
import CalendarPage from './CalendarPage.vue';

import defaults from './wall-background.json';
import { finishes } from './paperFinishes';

const props = defineProps({
  calendarSize: { type: Number, default: 100 },
  background: { type: Object, default: () => defaults },
  paper: { type: Object, default: () => finishes.Matte },
});
const room = ref(null);
const aspect = ref(1);
const { width, height } = useElementSize(room);
// Scale the photograph independently of the paper. Cover the entire wall
// even when moving a photo that has no spare height at its original crop.
const photoStyle = computed(() => {
  const offset = height.value * props.background.vertical / 100;
  const coverHeight = Math.max(height.value, width.value * aspect.value);
  const photoHeight = Math.max(coverHeight * props.background.zoom / 100, height.value + 2 * Math.abs(offset));
  return { height: photoHeight + 'px', top: (height.value - photoHeight) / 2 + offset + 'px' };
});
// Keep the same 12 × 18 inch layout as print, including font and pattern sizes.
const scale = computed(() => Math.max(0, Math.min(
  width.value * 0.68 / 1152,
  height.value * 0.55 / 1728,
  (height.value * 0.77 - 94) / 1728,
)) * props.calendarSize / 100);

const paperStyle = computed(() => ({
  transform: `translate(-50%, -50%) scale(${scale.value})`,
  '--grain': props.paper.paperTexture / 100,
  '--saturation': props.paper.inkSaturation / 100,
  '--warmth': props.paper.paperWarmth / 250,
  '--softness': 3 + props.paper.shadowSoftness * 0.8 + 'px',
  '--lift': props.paper.cornerLift / 100,
  '--light': props.paper.ambientLighting / 100,
}));
</script>

<template>
  <div ref="room" class="room" aria-label="Calendar hanging on a wall">
    <img
      src="./wall.jpg"
      alt=""
      class="absolute left-1/2 w-auto max-w-none -translate-x-1/2"
      :style="photoStyle"
      @load="aspect = $event.target.naturalHeight / $event.target.naturalWidth"
    />
    <div class="paper" :style="paperStyle">
      <div class="sheet" :data-material="paper.material">
        <CalendarPage class="ink h-full w-full overflow-hidden" />
        <div class="texture" aria-hidden="true" />
      </div>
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
}
.paper::before {
  content: '';
  position: absolute;
  inset: 65% 2% 0;
  border-radius: 50% / 10%;
  box-shadow: 0 calc(50px * var(--lift)) var(--softness) #32150280;
  opacity: var(--lift);
}
.sheet {
  position: relative;
  isolation: isolate;
  height: 100%;
  overflow: hidden;
  background: white;
  border-radius: 0 0 18% 16% / 0 0 calc(44px * var(--lift)) calc(32px * var(--lift));
  box-shadow: 2px 4px 6px #37190742, 12px 20px var(--softness) #41250e40;
}
.ink { filter: saturate(var(--saturation)); }
.texture, .sheet::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.texture {
  opacity: var(--grain);
  background-image: url('./paper-grain.svg');
  mix-blend-mode: soft-light;
}
.sheet[data-material="Linen"] .texture {
  background-image: repeating-linear-gradient(90deg, #fff8 0 2px, #0003 2px 5px),
    repeating-linear-gradient(#fff8 0 2px, #0003 2px 6px), url('./paper-grain.svg');
}
.sheet[data-material="Recycled"] .texture {
  background-size: 340px 340px;
  mix-blend-mode: multiply;
  opacity: calc(var(--grain) * .4);
}
.sheet::after {
  content: '';
  background:
    radial-gradient(ellipse 38% 9% at 100% 100%, rgb(255 255 255 / var(--lift)), transparent),
    linear-gradient(118deg, rgb(255 248 219 / calc(.52 * var(--light))), transparent 52%, rgb(69 36 9 / calc(.34 * var(--light)))),
    rgb(255 211 144 / var(--warmth));
  box-shadow: inset 2px 2px 2px #fff6, inset -2px -3px 3px #3b25162b;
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
