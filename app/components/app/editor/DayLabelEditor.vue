<script setup>
import { SwitchRoot, SwitchThumb } from 'radix-vue';
import FontEditor from './FontEditor.vue';

defineProps({
  title: { type: String, required: true },
  prefix: { type: String, required: true },
});
const visible = defineModel({ type: Boolean, required: true });
</script>

<template>
  <div class="min-w-0 space-y-2">
    <div class="flex items-center justify-between text-xs">
      <span class="font-medium">{{ title }}</span>
      <label class="flex cursor-pointer items-center gap-2 text-muted-foreground">
        Hide
        <SwitchRoot
          :aria-label="'Hide ' + title.toLowerCase()"
          :checked="!visible"
          class="inline-flex h-4 w-7 shrink-0 items-center rounded-full border-2 border-transparent bg-input transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=checked]:bg-primary"
          @update:checked="visible = !$event"
        >
          <SwitchThumb class="block size-3 rounded-full bg-background shadow-sm transition-transform data-[state=checked]:translate-x-3" />
        </SwitchRoot>
      </label>
    </div>
    <fieldset
      :aria-label="title"
      :disabled="!visible"
      :inert="!visible"
      class="min-w-0 disabled:opacity-50"
    >
      <slot />
      <FontEditor :prefix="prefix" />
    </fieldset>
  </div>
</template>
