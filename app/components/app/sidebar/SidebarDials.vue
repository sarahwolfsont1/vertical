<script setup>
import { watchEffect } from 'vue';
import { DialRoot, useDialKit } from 'dialkit/vue';
import 'dialkit/styles.css';

const emit = defineEmits(['width']);
const settings = useDialKit('Sidebar', { width: [20, 18, 30, 0.5] });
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
