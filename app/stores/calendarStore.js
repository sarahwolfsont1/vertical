import { ref, computed, shallowReactive, toRaw } from 'vue';
import { defineStore } from 'pinia';
import { partition, some } from 'lodash-es';
import ICAL from 'ical.js';
import { sha256 } from 'ohash'
import { eventDetails, mergeImport, recordId, records, sourceId } from './calendarImport.js'
import { JSBT } from '@cheprasov/jsbt/src/JSBT';

let internalUid = new Date().valueOf()
function makeInternalUid(prefix) {
  internalUid = internalUid + 1
  return `${prefix}-uid-${internalUid}`
}

export function monthName(monthIdx, style = 'long') {
  const date = new Date(2023, monthIdx, 1);
  return date.toLocaleDateString('en-US', { month: style });
}

export function weekdayName(dayIndex, style = 'long') {
  // jan 1, 2023 was a sunday, so adding index gives us a valid weekday
  const date = new Date(2023, 0, 1 + dayIndex);
  return date.toLocaleDateString('en-US', { weekday: style });
}

export const YearOptions = [
  { label: '2024', value: 2024 },
  { label: '2025', value: 2025 },
  { label: '2026', value: 2026 },
  { label: '2027', value: 2027 },
  { label: '2028', value: 2028 },
  { label: '2029', value: 2029 },
  { label: '2030', value: 2030 },
];

export const MonthOptions = [];
for (let i = 0; i < 12; i++) {
  MonthOptions.push({ label: monthName(i), value: i });
}

async function makeCalendarFromICS(file) {
  const content = await file.text()
  const jcal    = ICAL.parse(content)
  const calcomp = new ICAL.Component(jcal)
  const vevents = calcomp.getAllSubcomponents("vevent")

  const mapped = vevents.map(v => {
    const event = new ICAL.Event(v)
    if (!event.uid) event.uid = "generated-" + sha256(v.toString())

    try {
      // Validate before expanding recurrences. Keep the original exclusive end.
      event.startDate.toJSDate()
      event.endDate.toJSDate()

      return event;
    }
    catch (e) {
      return null;
    }
  }).filter(c => c !== null);

  const [exceptions, events] = partition(mapped, e => e.isRecurrenceException())
  return {
    id: file.name,
    name: calcomp.getFirstPropertyValue('x-wr-calname') || file.name,
    events,
    exceptions
  }
}

const eventNames = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

const startTimeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

function formatEventTime(event, format) {
  if (event.type !== 'ics') return event
  if (event.allDay) return { ...event, name: event.summary, startTime: null }

  const time = startTimeFormat.format(event.startDate)
  const startTime = format === '12h-lower' ? time.toLowerCase() : time
  return { ...event, name: `${event.summary}, ${startTime}`, startTime }
}

function makeEventFromICS(event, occurrence = event) {
  const startDate = occurrence.startDate.toJSDate()
  const summary = event.summary || 'Untitled event'
  return {
    uid: event.uid,
    summary,
    allDay: occurrence.startDate.isDate,
    startDate,
    endDate: occurrence.endDate.toJSDate(),
    type: 'ics'
  }
}

const recurrenceIterMax = 1000;
function* expandRecurrencesFor(event, calendar, month, year) {
  const mstart = new Date(year, month, 1)
  const mend   = new Date(year, month + 1, 1, 0, 0, 0, -1)

  const estart = event.startDate.toJSDate();
  const eend   = event.endDate.toJSDate();

  if (!event.isRecurring()) {
    if (eend >= mstart && estart <= mend) {
      yield { ...makeEventFromICS(event), recurrenceUid: event.recurrenceId?.toUnixTime() }
    }

    return;
  }

  const exceptions = calendar.exceptions;
  const exdates    = new Set();

  // collect exception dates
  event.component.getAllProperties("exdate").forEach(exdate => {
    exdates.add(
      exdate.getFirstValue().toJSDate().getTime()
    );
  })
  
  let next;
  let itercount = 0;

  const iterator = event.iterator();
  while((next = iterator.next()) && itercount < recurrenceIterMax) {
    const occurrence = event.getOccurrenceDetails(next)
    const ostart     = occurrence.startDate.toJSDate()
    const oend       = occurrence.endDate.toJSDate()

    // we're done if we've passed the end of the month
    if (ostart > mend) break;

    // skip if we're excluded
    if (exdates.has(ostart.getTime())) continue;

    // skip if there's an exception, we'll use those instead
    if (some(exceptions, ex => ex.uid === event.uid && toRaw(ex.recurrenceId).toJSDate().getTime() === ostart.getTime())) continue;

    // if the occurence overlaps, yield it
    if (oend >= mstart && ostart <= mend && ostart >= estart) {
      yield {
        ...makeEventFromICS(event, occurrence),
        recurrenceUid: occurrence.recurrenceId.toUnixTime(),
        itercount,
      }
    }

    itercount++;
  }

  if (itercount === recurrenceIterMax)
    console.warn("bailed out of occurrence iterator after", itercount, "iterations, event:", event, "next occurence:", next)
}

// Use local calendar dates, including across daylight-saving changes.
export function dateInputValue(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-')
}

export function lastEventDate(event) {
  return event.endDate > event.startDate
    ? new Date(event.endDate.getTime() - 1)
    : event.startDate
}

function eventKey(event) {
  if (event.key) return event.key
  return event.type === 'ics'
    ? JSON.stringify([event.uid, event.recurrenceUid ?? null])
    : event.uid
}

export const useCalendarStore = defineStore('calendarStore', () => {
  const today = new Date()

  const timeFormat = ref('12h-upper')
  const multiDayDisplay = ref('line')
  const lineTexture = ref('clean')
  const currentMonth = ref(today.getMonth())
  const currentYear = ref(today.getFullYear())
  const currentCacheKey = computed(() => `${currentMonth.value}-${currentYear.value}`)

  const localEvents = ref(new Map())
  const icsCalendars = ref(new Map())
  // Imported edits keep the original occurrence key even when moved to another month.
  const importedEdits = ref(new Map())

  const highlightedEvents = ref(new Set())
  const hiddenEvents = ref(new Set())

  const expandedCache = shallowReactive(new Map())
  const expandedEvents = computed(() => {
    if (!expandedCache.has(currentCacheKey.value)) {
      const events = new Set()
      // Expand each UID once, with its exceptions, even across sources.
      const unique = new Map()
      for (const calendar of icsCalendars.value.values()) {
        for (const event of records(calendar)) {
          unique.set(recordId(event), { event, calendarId: calendar.id })
        }
      }
      const exceptions = [...unique.values()].filter(item => item.event.isRecurrenceException()).map(item => item.event)
      for (const { event, calendarId } of unique.values()) {
        for (const recurrence of expandRecurrencesFor(event, { exceptions }, currentMonth.value, currentYear.value)) {
          events.add({ ...recurrence, calendarId })
        }
      }

      expandedCache.set(currentCacheKey.value, events);
    }

    return expandedCache.get(currentCacheKey.value)
  })

  const currentEvents = computed(() => {
    const result = {}
    const mstart = new Date(currentYear.value, currentMonth.value, 1)
    const mend = new Date(currentYear.value, currentMonth.value + 1, 1, 0, 0, 0, -1)

    // Replace occurrences in place to preserve row order. Include edits moved
    // into this month even when the original occurrence is outside the cache.
    const imported = new Map()
    // Match before applying overrides so a renamed, moved or deleted event
    // cannot reappear via a second feed under its original name.
    const matches = new Map()
    for (const event of expandedEvents.value) {
      const details = eventDetails(event.summary, event.startDate, event.endDate, event.allDay)
      const key = eventKey(event)
      const existing = matches.get(details)
      if (existing && !importedEdits.value.has(key)) continue
      if (existing) imported.delete(existing)
      matches.set(details, key)
      imported.set(key, event)
    }
    for (const [key, edit] of importedEdits.value) imported.set(key, edit)
    for (const event of [...localEvents.value.values(), ...imported.values()]) {
      if (event.deleted) continue
      // ICS end times are exclusive. Keep instantaneous events on their start day.
      const end = lastEventDate(event)
      if (end < mstart || event.startDate > mend)
        continue;

      if (hiddenEvents.value.has(event.uid) || hiddenEvents.value.has(instanceUid(event)))
        continue;

      const displayEvent = event.startDate < mstart
        ? { ...event, name: event.summary + ', continued', continued: true, startTime: null }
        : formatEventTime(event, timeFormat.value)
      const multiDay = dateInputValue(event.startDate) !== dateInputValue(end)
      const startDay = event.startDate < mstart ? 1 : event.startDate.getDate()
      const endDay = end > mend ? mend.getDate() : end.getDate()

      for (let day = startDay; day <= endDay; day++) {
        result[day] = result[day] || []
        const laterDay = day > startDay
        const drawLine = laterDay && multiDayDisplay.value === 'line'
        const label = laterDay && !drawLine
          ? { ...event, name: event.summary, startTime: null }
          : displayEvent
        result[day].push({
          ...label,
          key: eventKey(event),
          multiDay,
          isContinuation: drawLine,
          isFirstLine: drawLine && day === startDay + 1,
          lineEnd: drawLine && day === endDay ? (end > mend ? 'arrow' : 'cap') : null,
          highlighted: event.important ?? highlightedEvents.value.has(event.uid)
        })
      }
    }

    return result
  })

  const currentDays = computed(() => {
    const last = new Date(currentYear.value, currentMonth.value + 1, 1);
    const days = [];

    const events = currentEvents.value;
    for (let day = 1; ; day++) {
      const date = new Date(currentYear.value, currentMonth.value, day);
      if (date >= last)
        break;

      const ordered = [...(events[day] || [])].sort((a, b) => {
        if (a.multiDay !== b.multiDay) return a.multiDay ? -1 : 1
        return a.multiDay ? eventNames.compare(a.summary, b.summary) : 0
      })
      const [continuations, starts] = partition(ordered, event => event.isContinuation)
      days.push({
        date,
        weekday: date.getDay(),
        events: starts,
        continuations
      });
    }

    return days;
  })

  function instanceUid(event) {
    if (event.recurrenceUid) {
      return `${event.uid}-${event.recurrenceUid}`
    }

    return event.uid;
  }

  function saveEvent(event, { name, start, end, important }) {
    const summary = name.trim()
    if (!summary || !start || !end || end < start) return false
    const startDate = new Date(start + 'T00:00:00')
    const endDate = new Date(end + 'T00:00:00')
    if (!Number.isFinite(+startDate) || !Number.isFinite(+endDate)) return false
    if (!event) {
      // The form includes the last day, while calendar ranges end at midnight after it.
      endDate.setDate(endDate.getDate() + 1)
      createLocalEvent({ name: summary, summary, important, startDate, endDate, allDay: true })
      currentYear.value = startDate.getFullYear()
      currentMonth.value = startDate.getMonth()
      return true
    }
    const original = event.startDate
    startDate.setHours(original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds())
    // Preserve the original end clock time when it fits the selected dates.
    // An exclusive midnight end belongs to the previous calendar day.
    const finish = event.endDate
    endDate.setHours(finish.getHours(), finish.getMinutes(), finish.getSeconds(), finish.getMilliseconds())
    const midnight = finish.getHours() === 0 && finish.getMinutes() === 0 && finish.getSeconds() === 0
    if (event.allDay || midnight || endDate < startDate) {
      endDate.setHours(24, 0, 0, 0)
    }
    const moved = start !== dateInputValue(original)
    const changes = {
      summary, name: summary, important,
      startDate: moved ? startDate : original,
      endDate: !moved && end === dateInputValue(lastEventDate(event)) ? finish : endDate,
    }
    if (event.type === 'local') {
      localEvents.value.set(event.uid, { ...localEvents.value.get(event.uid), ...changes })
    } else {
      const { uid, calendarId, recurrenceUid, allDay, type } = event
      const key = eventKey(event)
      importedEdits.value.set(key, { key, uid, calendarId, recurrenceUid, allDay, type, ...changes })
    }
    if (moved) {
      currentYear.value = startDate.getFullYear()
      currentMonth.value = startDate.getMonth()
    }
    return true
  }

  function removeEvent(event, all = false) {
    if (event.type == 'local')
      return removeLocalEvent(event)

    if (all) return hideEvent(event, true, true)
    importedEdits.value.set(eventKey(event), { calendarId: event.calendarId, deleted: true })
  }

  function hideEvent(event, state, all = false) {
    const id = all ? event.uid : instanceUid(event)

    if (state) {
      hiddenEvents.value.add(id)
    } else {
      hiddenEvents.value.delete(id)
    }
  }

  function highlightEvent(event, state) {
    if (state) {
      highlightedEvents.value.add(event.uid);
    } else {
      highlightedEvents.value.delete(event.uid);
    }
  }

  function createLocalEvent(event) {
    const uid = makeInternalUid("local-event");
    localEvents.value.set(uid, { ...event, uid, type: 'local' });
  }

  function removeLocalEvent(event) {
    localEvents.value.delete(event.uid);
  }

  async function importICSFile(file, url) {
    const incoming = await makeCalendarFromICS(file)
    if (url) {
      incoming.id = sourceId(url)
      // Recognize a web import saved before feed identifiers were available.
      const old = icsCalendars.value.get(file.name)
      if (!icsCalendars.value.has(incoming.id) && old && old.name === incoming.name && !old.source) {
        const ids = new Set(records(old).map(recordId))
        if (records(incoming).some(event => ids.has(recordId(event)))) incoming.id = old.id
      }
      incoming.source = sourceId(url)
      for (const cal of icsCalendars.value.values()) {
        if (cal.source === incoming.source) incoming.id = cal.id
      }
    }
    const { calendar, stats } = mergeImport(icsCalendars.value, incoming)
    expandedCache.clear()
    icsCalendars.value.delete(calendar.id)
    icsCalendars.value.set(calendar.id, calendar)
    return { ...calendar, stats }
  }

  async function previewICSFile(file) {
    const content = await file.text()
    const jcal    = ICAL.parse(content)
    const calcomp = new ICAL.Component(jcal)

    return {
      file,
      name: calcomp.getFirstPropertyValue('x-wr-calname') || file.name,
      color: calcomp.getFirstPropertyValue('color') || '#4477FF',
    }
  }

  async function removeICSFile(calendar) {
    expandedCache.clear();
    icsCalendars.value.delete(calendar.id);
    const remaining = new Map()
    for (const source of icsCalendars.value.values()) {
      for (const event of records(source)) remaining.set(event.uid, source.id)
    }
    for (const [key, edit] of importedEdits.value) {
      if (edit.calendarId !== calendar.id) continue
      const [uid] = JSON.parse(key)
      if (remaining.has(uid)) edit.calendarId = remaining.get(uid)
      else importedEdits.value.delete(key)
    }
  }

  function resetStore(hard = false) {
    hiddenEvents.value.clear()
    highlightedEvents.value.clear()

    if (hard) {
      importedEdits.value.clear()
      icsCalendars.value.clear();
      localEvents.value.clear();

      expandedCache.clear();
    }
  }
  
  return {
    timeFormat,
    multiDayDisplay,
    lineTexture,
    currentEvents,

    currentDays,
    currentMonth,
    currentYear,

    icsCalendars,
    importedEdits,
    saveEvent,
    localEvents,

    createLocalEvent,
    removeLocalEvent,

    previewICSFile,
    importICSFile,
    removeICSFile,

    highlightEvent,
    highlightedEvents,

    hideEvent,
    hiddenEvents,

    removeEvent,
    resetStore
  }
}, {
  persist: {
    debug: true,
    pick: ["timeFormat", "multiDayDisplay", "lineTexture", "icsCalendars", "importedEdits", "localEvents", "currentMonth", "currentYear", "hiddenEvents", "highlightedEvents"],
    serializer: {
      deserialize: input => {
        const res = JSBT.decode(input)

        const icsCalendars = new Map();
        res.icsCalendars.entries().forEach(([k, v]) => {
          const events     = v.events.map((e) => ICAL.Event.fromJSBT(e))
          const exceptions = v.exceptions.map((e) => ICAL.Event.fromJSBT(e))
          icsCalendars.set(k, { ...v, events, exceptions })
        })

        // Older edits used [calendar, uid, start time]. A stable UID survives
        // schedule updates and imports of the same event from another source.
        const importedEdits = new Map()
        for (const [key, edit] of res.importedEdits ?? []) {
          const parts = JSON.parse(key)
          let stable = key
          if (parts.length === 3) {
            const [source, uid, start] = parts
            const master = icsCalendars.get(source)?.events.find(event => event.uid === uid)
            const recurrence = edit.recurrenceUid ?? (master?.isRecurring() ? start / 1000 : null)
            stable = JSON.stringify([uid, recurrence])
          }
          importedEdits.set(stable, { ...edit, key: stable })
        }
        return { ...res, icsCalendars, importedEdits }
      },
      serialize: data => {
        return JSBT.encode(toRaw(data))
      }
    }
  }
})

ICAL.Event.prototype.toJSBT = function () {
  return { ics: this.toString() }
}

ICAL.Event.fromJSBT = function (data) {
  if (data.__jsbtConstructorName === '_Event') {
    const jevent = ICAL.parse(data.ics)
    const vevent = new ICAL.Component(jevent)
    return new ICAL.Event(vevent)
  }

  throw "not an event!"
}

