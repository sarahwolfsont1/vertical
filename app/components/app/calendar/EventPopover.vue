<script setup>
import { nextTick, ref } from 'vue'
import { Star, Trash2, X } from 'lucide-vue-next'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { dateInputValue, lastEventDate, useCalendarStore } from '@/stores/calendarStore'

const props = defineProps({
  event: Object,
  date: Date,
  interactive: Boolean,
})
const store = useCalendarStore()
const open = ref(false)
const confirming = ref(false)
const draft = ref(null)
const keepButton = ref(null)
const deleteButton = ref(null)

function setOpen(value) {
  if (value) {
    const event = props.event
    const start = dateInputValue(event?.startDate ?? props.date)
    const end = event ? dateInputValue(lastEventDate(event)) : start
    draft.value = {
      name: event?.summary ?? event?.name ?? '',
      important: event?.highlighted ?? false,
      start, end, range: start !== end,
    }
    confirming.value = false
  }
  open.value = value
}

function save() {
  const { name, start, end, range, important } = draft.value
  if (store.saveEvent(props.event, { name, start, end: range ? end : start, important })) {
    open.value = false
  }
}

// Confirm in place: the footer swaps to the question while the form and the
// popover keep their size and position. Focus lands on Keep, the safe choice.
async function askToDelete() {
  confirming.value = true
  await nextTick()
  keepButton.value?.$el.focus()
}

async function cancelDelete() {
  confirming.value = false
  await nextTick()
  deleteButton.value?.$el.focus()
}

// Escape backs out of the question before it closes the popover.
function onEscape(event) {
  if (!confirming.value) return
  event.preventDefault()
  cancelDelete()
}

function remove() {
  open.value = false
  store.removeEvent(props.event)
}
</script>

<template>
  <slot v-if="!interactive" />
  <Popover v-else :open="open" @update:open="setOpen">
    <PopoverTrigger as-child><slot /></PopoverTrigger>
    <PopoverContent
      v-if="draft"
      :aria-label="event ? 'Edit event' : 'Add event'"
      :side-offset="8"
      :collision-padding="12"
      @escape-key-down="onEscape"
      class="inspector-theme w-80 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] overflow-auto rounded-xl p-4 print:hidden"
    >
      <div class="mb-3 flex items-center justify-between">
        <h3 class="text-sm font-semibold">{{ event ? 'Edit event' : 'Add event' }}</h3>
        <Button type="button" variant="ghost" size="icon" class="size-7" aria-label="Close" @click="open = false">
          <X class="size-4" />
        </Button>
      </div>
      <form class="grid gap-4 text-sm" @submit.prevent="save">
        <label class="grid gap-1.5 text-xs font-medium">
          Event name
          <input v-model="draft.name" required class="field" />
        </label>
        <fieldset>
          <legend class="mb-1.5 text-xs font-medium">Event type</legend>
          <div class="flex gap-4">
            <label class="flex cursor-pointer items-center gap-2">
              <input v-model="draft.important" type="radio" name="event-type" :value="false" class="size-4 accent-primary" />
              Standard
            </label>
            <label class="flex cursor-pointer items-center gap-2">
              <input v-model="draft.important" type="radio" name="event-type" :value="true" class="size-4 accent-primary" />
              Important
              <Star aria-hidden="true" class="size-4" :class="{ 'fill-current': draft.important }" />
            </label>
          </div>
        </fieldset>
        <div class="grid gap-3">
          <label class="grid gap-1.5 text-xs font-medium">
            {{ draft.range ? 'Start date' : 'Date' }}
            <input v-model="draft.start" type="date" required class="field" />
          </label>
          <label class="flex cursor-pointer items-center gap-2">
            <input v-model="draft.range" type="checkbox" class="size-4 accent-primary"
              @change="draft.end = draft.end < draft.start ? draft.start : draft.end" />
            Date range
          </label>
          <label v-if="draft.range" class="grid gap-1.5 text-xs font-medium">
            End date (inclusive)
            <input v-model="draft.end" type="date" required :min="draft.start" class="field" />
            <span v-if="draft.end && draft.end < draft.start" role="alert" class="text-destructive">
              Choose an end date on or after the start date.
            </span>
          </label>
        </div>
        <p v-if="event?.recurrenceUid != null" class="text-xs text-muted-foreground">Changes apply to this occurrence only.</p>
        <div
          v-if="confirming"
          role="group"
          aria-label="Confirm delete"
          class="flex items-center justify-end gap-2 border-t pt-3"
        >
          <p class="mr-auto flex min-w-0 items-center gap-1.5 text-xs font-medium text-destructive" aria-live="polite">
            <Trash2 class="size-3.5 shrink-0" aria-hidden="true" />
            Delete this event?
          </p>
          <Button ref="keepButton" type="button" variant="ghost" size="sm" @click="cancelDelete">Keep</Button>
          <Button type="button" variant="destructive" size="sm" @click="remove">Delete</Button>
        </div>
        <div v-else class="flex items-center justify-end gap-2 border-t pt-3">
          <Button v-if="event" ref="deleteButton" type="button" variant="ghost" size="sm" class="mr-auto gap-1 text-destructive" @click="askToDelete">
            <Trash2 class="size-3.5" /> Delete
          </Button>
          <Button type="button" variant="ghost" size="sm" @click="open = false">Cancel</Button>
          <Button type="submit" size="sm" :disabled="!draft.name.trim()">{{ event ? 'Save' : 'Add event' }}</Button>
        </div>
      </form>
    </PopoverContent>
  </Popover>
</template>

<style scoped>
.field {
  @apply h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring;
}
</style>
