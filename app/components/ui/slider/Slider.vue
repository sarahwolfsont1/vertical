<script setup>
import { SliderRoot, SliderTrack, SliderRange, SliderThumb } from 'radix-vue';

defineProps({
  compact: Boolean,
  label: { type: String, required: true },
  modelValue: { type: Number, required: true },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
});
defineEmits(['update:modelValue']);
</script>

<template>
  <div :class="compact ? 'w-32' : 'space-y-1 py-1'">
    <div class="flex items-center justify-between text-xs font-medium">
      <span :class="{ 'sr-only': compact }">{{ label }}</span>
      <slot name="value">
        <span class="text-muted-foreground tabular-nums">{{ modelValue }} pt</span>
      </slot>
    </div>
    <SliderRoot
      class="relative flex h-5 w-full touch-none select-none items-center"
      :model-value="[modelValue]"
      :min="min"
      :max="max"
      :step="1"
      @update:model-value="$emit('update:modelValue', $event[0])"
    >
      <SliderTrack class="relative h-1 w-full grow overflow-hidden rounded-full bg-muted-foreground/20">
        <SliderRange class="absolute h-full bg-primary" />
      </SliderTrack>
      <SliderThumb
        :aria-label="label"
        :aria-valuetext="modelValue + ' points'"
        class="block h-3.5 w-3.5 rounded-full border-2 border-primary bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </SliderRoot>
  </div>
</template>
