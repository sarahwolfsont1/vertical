<script setup>
import EventPopover from './EventPopover.vue'
import CalendarStyle from './CalendarStyle.module.css'

defineProps({
  interactive: Boolean,
  event: { type: Object, required: true },
})
</script>

<template>
  <EventPopover :event="event" :interactive="interactive">
    <component
      :is="interactive ? 'button' : 'div'"
      :type="interactive ? 'button' : undefined"
      :class="[
        'relative m-1 flex min-w-0 items-center rounded-md px-2',
        interactive && 'cursor-pointer hover:bg-black/5 focus-visible:outline focus-visible:outline-2 data-[state=open]:bg-black/5',
        CalendarStyle.col_content_event,
        event.highlighted && CalendarStyle.col_content_highlighted,
      ]"
      :data-range-start="event.multiDay ? event.key : undefined"
      :title="event.name"
    >
      <span class="relative top-0.5 flex min-w-0">
        <span class="truncate">{{ event.summary ?? event.name }}</span>
        <span v-if="event.continued" class="shrink-0 whitespace-nowrap">, continued</span>
        <span v-else-if="event.startTime" class="shrink-0 whitespace-nowrap">, {{ event.startTime }}</span>
      </span>
    </component>
  </EventPopover>
</template>
