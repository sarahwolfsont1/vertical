<script setup>
import { watchEffect } from 'vue';
import { fontStylesheet } from '@/lib/useGoogleFonts';

const props = defineProps({
  font: { type: Object, required: true },
  style: { type: Object, default: null },
  preview: Boolean,
});

// Only request the characters needed for visible names in the virtualized list.
watchEffect((cleanup) => {
  const font = props.font;
  if (!props.preview || font.category === 'local') return;
  if (!font.menu) {
    const link = fontStylesheet(font.family, true);
    cleanup(() => link.remove());
    return;
  }
  const face = new FontFace('Preview ' + font.family, 'url(' + font.menu + ')');
  document.fonts.add(face);
  cleanup(() => document.fonts.delete(face));
});
</script>

<template>
  <div class="flex w-full min-w-0 items-center justify-between gap-2">
    <span
      class="truncate"
      :class="preview ? 'text-xl' : 'text-sm'"
      :style="{ ...props.style, fontFamily: preview && font.menu ? 'Preview ' + font.family : font.family }"
    >
      {{ font.family }}
    </span>
    <small class="shrink-0 text-muted-foreground">{{ font.category }}</small>
  </div>
</template>
