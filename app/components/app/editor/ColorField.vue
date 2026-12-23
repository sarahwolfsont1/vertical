<script setup>
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

defineProps({ label: { type: String, required: true } });
const color = defineModel({ type: String, required: true });
</script>

<template>
  <Label class="flex cursor-pointer items-center justify-between text-xs">
    {{ label }}
    <span class="relative flex h-8 w-28 items-center gap-2 rounded-md border bg-background px-2 shadow-sm hover:border-muted-foreground/50 focus-within:ring-1 focus-within:ring-ring">
      <span class="size-4 rounded-sm border border-black/10" :style="{ backgroundColor: color }" />
      <span aria-hidden="true" class="font-mono text-xs uppercase">{{ color }}</span>
      <Input v-model="color" type="color" class="absolute inset-0 h-full cursor-pointer opacity-0" />
    </span>
  </Label>
</template>
