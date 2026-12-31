<script setup>
import { computed } from 'vue'

// Shows only the cropped part of an image, filling whatever size the parent
// gives this frame. Offsets are percentages, so it crops the same at any scale.
const props = defineProps({
  image: { type: Object, required: true },
  alt: { type: String, default: '' },
})

const imageStyle = computed(() => {
  const { x, y, w, h } = props.image.crop
  return {
    width: 10000 / w + '%',
    height: 10000 / h + '%',
    left: -x / w * 100 + '%',
    top: -y / h * 100 + '%',
  }
})
</script>

<template>
  <div class="relative overflow-hidden">
    <img
      :src="image.url"
      :alt="alt"
      draggable="false"
      class="absolute max-w-none select-none"
      :style="imageStyle"
    />
    <slot />
  </div>
</template>
