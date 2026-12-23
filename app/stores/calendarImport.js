import { toRaw } from 'vue'
import { sha256 } from 'ohash'

// Feed links may contain private tokens. Only keep a stable identifier.
export function sourceId(url) {
  const link = new URL(url.trim().replace(/^webcal:\/\//i, 'https://'))
  link.hash = ''
  if (link.hostname === 'calendar.google.com' && link.pathname === '/calendar/embed') {
    const id = link.searchParams.get('src')
    if (id) return sourceId('https://calendar.google.com/calendar/ical/' + encodeURIComponent(id) + '/public/basic.ics')
  }
  return 'feed-' + sha256(link.href)
}

export function recordId(event) {
  return JSON.stringify([event.uid, event.recurrenceId?.toUnixTime() ?? null])
}

export function eventDetails(summary, start, end, allDay) {
  return JSON.stringify([summary?.trim().replace(/\s+/g, ' ').toLowerCase(), +start, +end, allDay])
}

// Ignore export timestamps and vendor metadata. Recurrence rules affect the
// printed calendar even when the first occurrence is identical.
function signature(event) {
  const rules = ['rrule', 'rdate', 'exdate'].flatMap(name =>
    event.component.getAllProperties(name).map(prop => prop.toICALString())
  )
  return JSON.stringify([
    eventDetails(event.summary, event.startDate.toJSDate(), event.endDate.toJSDate(), event.startDate.isDate),
    event.recurrenceId?.toUnixTime(), rules.sort(),
  ])
}

export function records(calendar) {
  return [...calendar.events, ...calendar.exceptions].map(event => toRaw(event))
}

export function mergeImport(calendars, incoming) {
  const known = new Map()
  const signatures = new Set()
  for (const calendar of calendars.values()) {
    for (const event of records(calendar)) {
      known.set(recordId(event), event)
      signatures.add(signature(event))
    }
  }

  const previous = calendars.get(incoming.id)
  const merged = new Map()
  if (previous) {
    for (const event of records(previous)) merged.set(recordId(event), event)
  }
  const stats = { added: 0, updated: 0, skipped: 0 }
  for (const event of records(incoming)) {
    const id = recordId(event)
    const prior = known.get(id)
    const details = signature(event)
    const stale = prior && (event.sequence ?? 0) < (prior.sequence ?? 0)
    if (prior) {
      if (stale || signature(prior) === details) stats.skipped++
      else stats.updated++
    } else if (signatures.has(details)) {
      stats.skipped++
    } else {
      stats.added++
    }
    // Keep a source copy even for matches so either calendar can be removed.
    const selected = stale ? prior : event
    merged.set(id, selected)
    known.set(id, selected)
    signatures.add(details)
  }
  const calendar = { ...incoming, events: [], exceptions: [] }
  for (const event of merged.values()) {
    const list = event.isRecurrenceException() ? calendar.exceptions : calendar.events
    list.push(event)
  }
  return { calendar, stats }
}
