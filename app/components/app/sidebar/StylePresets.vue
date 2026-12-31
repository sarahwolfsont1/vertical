<script setup>
import { computed, onUnmounted, watchEffect } from 'vue'
import { Check } from 'lucide-vue-next'
import { useState } from '/:hooks.js'
import { useCssVariables } from '@/stores/cssVariableStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { familyQuery } from '@/lib/fontWeights'
import { matchingPreset, stylePresets } from '../calendar/stylePresets'
import { thumbnailAccent, thumbnailNumeral as numeral } from '../calendar/presetThumbnail'
import styles from '../calendar/CalendarStyle.module.css'

const theme = useCssVariables()
const settings = useSettingsStore()
const selected = computed(() => matchingPreset(theme.variables))

// Load only that glyph for each preset's Google font, so thumbnails show the
// real typeface before the preset is chosen.
const { googleFonts } = useState()
const catalog = new Map(googleFonts?.map(font => [font.family, font]))
const links = new Map()
watchEffect(() => {
  if (!settings.allowGoogle || typeof document === 'undefined') return
  for (const preset of stylePresets) {
    const font = catalog.get(preset.variables['--calendar_day-of-month_font-family'])
    if (!font || links.has(font.family)) continue
    const params = new URLSearchParams({ family: familyQuery(font), text: numeral, display: 'swap' })
    const link = Object.assign(document.createElement('link'), {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?' + params,
    })
    document.head.appendChild(link)
    links.set(font.family, link)
  }
})
onUnmounted(() => links.forEach(link => link.remove()))
</script>

<template>
  <fieldset class="min-w-0 px-4 pb-3">
    <legend class="w-full py-3 text-xs font-semibold">
      Style presets
      <span v-if="!selected" class="float-right font-normal text-muted-foreground">Custom</span>
    </legend>
    <div class="grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
      <button
        v-for="preset in stylePresets"
        :key="preset.name"
        type="button"
        :aria-pressed="selected === preset"
        class="relative rounded-md border bg-background p-1 text-xs font-medium hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-pressed:border-primary aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary"
        @click="theme.applyPreset(preset)"
      >
        <span
          aria-hidden="true"
          :class="[styles.presetPreview, styles['calendar-page-pattern-' + (preset.variables['--calendar_page_background-pattern'] ?? 'circles')]]"
          :style="{ ...preset.variables, '--thumbnail_accent': thumbnailAccent(preset.variables) }"
          class="sample mb-1.5 block rounded-sm"
        >
          <span class="ghost">{{ numeral }}</span>
          <span class="ghost ghost_accent">{{ numeral }}</span>
        </span>
        <Check v-if="selected === preset" aria-hidden="true" class="absolute right-1 top-1 size-4 rounded-full bg-primary p-0.5 text-white" />
        {{ preset.name }}
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
/* "Double ghost": see presetThumbnail.js and README, "Preset thumbnails".
   Sizes use container units so the design scales with the tile. */
.sample {
  --calendar_page_background-size: 16px !important;
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  container-type: inline-size;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--calendar_page_color) 10%, transparent);
}
.ghost {
  position: absolute;
  left: -10cqw;
  bottom: -46cqw;
  font-family: var(--calendar_day-of-month_font-family);
  font-weight: var(--calendar_day-of-month_font-weight);
  font-style: var(--calendar_day-of-month_font-style);
  font-size: 130cqw;
  line-height: 1;
  color: transparent;
  -webkit-text-stroke: 0.9cqw var(--calendar_day-of-month_color);
}
.ghost_accent {
  left: 14cqw;
  bottom: -52cqw;
  -webkit-text-stroke-color: var(--thumbnail_accent);
}
</style>
