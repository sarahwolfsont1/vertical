<script setup>
defineProps({
  label: { type: String, required: true },
  name: { type: String, required: true },
  options: { type: Array, required: true },
})
const model = defineModel({ type: String, required: true })
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-2 text-xs font-medium">{{ label }}</legend>
    <div class="grid grid-flow-col auto-cols-fr gap-1 rounded-lg bg-muted p-1">
      <label
        v-for="option in options"
        :key="option.value"
        class="relative cursor-pointer"
      >
        <input
          v-model="model"
          type="radio"
          :name="name"
          :value="option.value"
          :aria-label="option.label"
          class="peer sr-only"
        />
        <span class="block rounded-md py-2 text-center text-xs font-medium tabular-nums text-muted-foreground peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
          {{ option.text }}
        </span>
      </label>
    </div>
  </fieldset>
</template>
