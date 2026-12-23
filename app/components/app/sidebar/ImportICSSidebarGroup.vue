<script setup>
import { onUnmounted, ref } from 'vue'
import { Link2, LoaderCircle, TrashIcon } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { DropTarget } from '@/components/ui/drop-target'
import { Input } from '@/components/ui/input'
import { useCalendarStore } from '@/stores/calendarStore'

const store = useCalendarStore()
const url = ref('')
const busy = ref(false)
const error = ref('')
const status = ref('')
let controller
onUnmounted(() => controller?.abort())

function summary({ added, updated, skipped }) {
  return `${added} added · ${updated} updated · ${skipped} skipped`
}

async function importFiles(files) {
  error.value = ''
  status.value = ''
  const totals = { added: 0, updated: 0, skipped: 0 }
  let imported = false
  for (const file of files) {
    try {
      const { stats } = await store.importICSFile(file)
      for (const key of Object.keys(totals)) totals[key] += stats[key]
      imported = true
    } catch {
      error.value = 'Could not read ' + file.name + '. Choose a valid iCal file.'
    }
  }
  if (imported) status.value = summary(totals)
}

async function importLink() {
  if (busy.value || !url.value.trim()) return
  busy.value = true
  error.value = ''
  status.value = ''
  controller = new AbortController()
  try {
    const response = await fetch('/api/calendar-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.value.trim() }),
      signal: controller.signal,
    })
    if (response.status === 404) {
      error.value = 'URL import is unavailable. Restart the Vertical server and try again.'
      return
    }
    const result = await response.json()
    if (!response.ok) {
      error.value = result.message || 'Could not import this calendar.'
      return
    }
    const file = new File([result.text], result.source + '.ics', { type: 'text/calendar' })
    const calendar = await store.importICSFile(file, url.value)
    url.value = ''
    status.value = summary(calendar.stats)
  } catch (reason) {
    if (reason.name !== 'AbortError') error.value = 'Import failed. Check your connection and the calendar link.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="grid min-w-0 gap-2" @submit.prevent="importLink">
    <label for="calendar-url" class="text-xs font-medium">Calendar URL</label>
    <Input
      id="calendar-url"
      v-model="url"
      type="url"
      placeholder="https:// or webcal://"
      autocomplete="off"
      autocapitalize="none"
      :spellcheck="false"
      aria-describedby="calendar-url-hint"
      :disabled="busy"
      required
      class="rounded-md text-sm shadow-none"
    />
    <p id="calendar-url-hint" class="text-xs leading-relaxed text-muted-foreground">
      Paste a public iCal or Google Calendar embed link. Imports once and won’t auto-sync.
    </p>
    <Button type="submit" size="sm" class="gap-2 rounded-md" :disabled="busy || !url.trim()">
      <LoaderCircle v-if="busy" class="size-4 motion-safe:animate-spin" aria-hidden="true" />
      <Link2 v-else class="size-4" aria-hidden="true" />
      {{ busy ? 'Importing…' : 'Import from URL' }}
    </Button>
  </form>
  <p v-if="error" role="alert" class="break-words text-xs text-destructive">{{ error }}</p>
  <p v-if="status" role="status" class="break-words text-xs text-muted-foreground">{{ status }}</p>
  <div class="flex items-center gap-2 text-xs text-muted-foreground">
    <span class="grow border-t" />or<span class="grow border-t" />
  </div>
  <DropTarget multiple accept=".ics" :disabled="busy" @selected="importFiles">
    <template #label>Drop .ics files or click to browse</template>
  </DropTarget>
  <ul v-if="store.icsCalendars.size" class="min-w-0 space-y-2 border-t pt-3">
    <li v-for="cal in store.icsCalendars.values()" :key="cal.id" class="flex items-center justify-between gap-2">
      <small class="truncate" :title="cal.name">{{ cal.name }}</small>
      <Button
        size="icon" variant="ghost" class="size-7 shrink-0 text-muted-foreground hover:text-destructive"
        :aria-label="'Remove ' + cal.name"
        @click="store.removeICSFile(cal); status = ''"
      >
        <TrashIcon class="size-4" />
      </Button>
    </li>
  </ul>
</template>
