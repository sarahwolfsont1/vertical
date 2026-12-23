<script setup>
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import { useCssVariables } from '@/stores/cssVariableStore'
import { matchingPreset, stylePresets } from '../calendar/stylePresets'
import styles from '../calendar/CalendarStyle.module.css'

const theme = useCssVariables()
const selected = computed(() => matchingPreset(theme.variables))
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
          :style="preset.variables"
          class="sample mb-1.5 grid gap-0.5 rounded-sm p-1.5"
        >
          <span>May</span>
          <i v-for="row in 4" :key="row" />
        </span>
        <Check v-if="selected === preset" aria-hidden="true" class="absolute right-1 top-1 size-4 rounded-full bg-primary p-0.5 text-white" />
        {{ preset.name }}
      </button>
    </div>
  </fieldset>
</template>

<style scoped>
.sample {
  --calendar_page_background-size: 16px !important;
  color: var(--calendar_month_color);
  font: var(--calendar_month_font-style) var(--calendar_month_font-weight) 16px/1.2 var(--calendar_month_font-family);
}
.sample i {
  height: 6px;
  background: var(--calendar_row_background-color);
  border: 1px solid var(--calendar_daygrid_border-color);
  border-radius: calc(var(--calendar_daygrid_border-radius) / 5);
}
.sample i:last-child {
  background: var(--calendar_row-weekend_background-color);
}
</style>
