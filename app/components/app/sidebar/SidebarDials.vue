<script setup>
import { watchEffect } from 'vue';
import { DialRoot, useDialKit } from 'dialkit/vue';
import 'dialkit/styles.css';

const emit = defineEmits(['width', 'transition']);
const settings = useDialKit('Sidebar', { width: [20, 18, 30, 0.5] });
const motion = useDialKit('View transition', {
  easing: { type: 'easing', duration: 0.25, ease: [0.23, 1, 0.32, 1] },
});
watchEffect(() => {
  const { ease, duration } = motion.value.easing;
  if (ease) emit('transition', {
    '--view-easing': 'cubic-bezier(' + ease.join(', ') + ')',
    '--view-duration': duration + 's',
  });
});
watchEffect(() => emit('width', settings.value.width));
</script>

<template>
  <DialRoot position="bottom-left" :default-open="false" />
</template>

<style>
@media print {
  .dialkit-root { display: none !important; }
}
</style>
