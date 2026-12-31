<script setup>
import { Plus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import EventPopover from './EventPopover.vue'

defineProps({ date: { type: Date, required: true } })
</script>

<template>
  <EventPopover :date="date" interactive>
    <Button
      type="button"
      variant="outline"
      size="icon"
      class="inspector-theme mx-2 size-7 self-center rounded-md border-input bg-background text-muted-foreground shadow-none hover:border-primary hover:bg-muted hover:text-primary focus-visible:ring-2 data-[state=open]:border-primary data-[state=open]:bg-primary data-[state=open]:text-primary-foreground"
      :aria-label="'Add event for ' + date.toLocaleDateString(undefined, { dateStyle: 'long' })"
      title="Add event"
    >
      <Plus aria-hidden="true" />
    </Button>
  </EventPopover>
</template>
