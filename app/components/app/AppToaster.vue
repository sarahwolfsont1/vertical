<script setup>
  import { CircleCheck, CircleAlert, X } from 'lucide-vue-next';
  import { dismissToast, toasts } from '@/lib/toast';
</script>

<template>
  <!-- Always mounted so screen readers hear new messages. -->
  <div
    aria-live="polite"
    class="inspector-theme pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col items-end gap-2 print:hidden"
  >
    <TransitionGroup
      enter-from-class="translate-y-2 opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="motion-safe:transition motion-safe:duration-200 motion-safe:ease-out"
      leave-active-class="motion-safe:transition motion-safe:duration-150"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        :role="toast.kind === 'error' ? 'alert' : 'status'"
        class="pointer-events-auto flex w-full items-start gap-2.5 rounded-lg border bg-background px-3.5 py-3 text-xs shadow-lg"
      >
        <CircleAlert v-if="toast.kind === 'error'" class="mt-px size-4 shrink-0 text-destructive" aria-hidden="true" />
        <CircleCheck v-else class="mt-px size-4 shrink-0 text-emerald-600" aria-hidden="true" />
        <p class="flex-1 leading-snug">{{ toast.message }}</p>
        <button
          type="button"
          class="-m-1 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Dismiss"
          @click="dismissToast(toast.id)"
        >
          <X class="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
