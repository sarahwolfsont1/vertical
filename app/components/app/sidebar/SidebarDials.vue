<script setup>
import { onMounted, ref, watch, watchEffect } from 'vue';
import { DialRoot, useDialKit, useDialKitController } from 'dialkit/vue';
import 'dialkit/styles.css';
import defaults from '../calendar/wall-background.json';
import { finishes } from '../calendar/paperFinishes';

const emit = defineEmits(['width', 'wallPreview']);
const wall = useDialKit('On the wall', {
  calendarSize: [100, 25, 100, 1],
}, { id: 'wall-calendar', persist: true });

const paper = useDialKitController('Paper rendering', {
  material: { type: 'select', options: Object.keys(finishes), default: 'Matte' },
  paperTexture: [finishes.Matte.paperTexture, 0, 100, 1],
  inkSaturation: [finishes.Matte.inkSaturation, 0, 150, 1],
  paperWarmth: [finishes.Matte.paperWarmth, 0, 100, 1],
  shadowSoftness: [finishes.Matte.shadowSoftness, 0, 100, 1],
  cornerLift: [finishes.Matte.cornerLift, 0, 100, 1],
  ambientLighting: [finishes.Matte.ambientLighting, 0, 100, 1],
}, { id: 'wall-paper', persist: true });

const status = ref('');
const background = useDialKit('Wall background', {
  vertical: [defaults.vertical, -25, 25, 1],
  zoom: [defaults.zoom, 100, 200, 1],
  save: { type: 'action', label: 'Save background defaults' },
}, { id: 'wall-background', persist: true, onAction: saveBackground });

watch(background, () => {
  status.value = '';
});

async function saveBackground() {
  const { vertical, zoom } = background.value;
  status.value = 'Saving background…';
  try {
    const response = await fetch('/__dev/wall-background', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vertical, zoom }),
    });
    if (response.status !== 204) throw new Error();
    status.value = 'Saved background · Vertical ' + vertical + '% · Zoom ' + zoom + '%';
  } catch {
    status.value = 'Could not save background. Please retry.';
  }
}

const settings = useDialKit('Sidebar', { width: [20, 18, 30, 0.5] });
const motion = useDialKit('View transition', {
  easing: { type: 'easing', duration: 0.25, ease: [0.23, 1, 0.32, 1] },
}, { id: 'wall-transition', persist: true });

// Wait for all four panels to restore their values before saving a snapshot.
onMounted(() => {
  watch(() => paper.values.value.material, material => paper.setValues(finishes[material]));
  watchEffect(() => {
    const { vertical, zoom } = background.value;
    const { ease, duration } = motion.value.easing;
    emit('wallPreview', {
      background: { vertical, zoom },
      calendarSize: wall.value.calendarSize,
      paper: { ...paper.values.value },
      transition: ease ? {
        '--view-easing': 'cubic-bezier(' + ease.join(', ') + ')',
        '--view-duration': duration + 's',
      } : {},
    });
  });
});
watchEffect(() => emit('width', settings.value.width));
</script>

<template>
  <button v-if="status" class="fixed bottom-12 left-1/2 z-[9999] -translate-x-1/2 rounded-lg bg-zinc-900 px-4 py-2 text-xs text-white shadow-lg print:hidden" @click="status = ''">
    <span role="status">{{ status }}</span> ×
  </button>
  <DialRoot position="bottom-left" :default-open="false" />
</template>

<style>
@media print {
  .dialkit-root { display: none !important; }
}
</style>
