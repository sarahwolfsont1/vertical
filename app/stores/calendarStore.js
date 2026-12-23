import { ref, computed, toRaw } from 'vue';
import { defineStore } from 'pinia';
import { partition, some } from 'lodash-es';
import ICAL from 'ical.js';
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
    event.uid = event.uid || makeInternalUid("ical-event")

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
      yield makeEventFromICS(event)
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
  return event.key ?? JSON.stringify([event.calendarId, event.uid, event.startDate.getTime()])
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

  const expandedCache = new Map()
  const expandedEvents = computed(() => {
    if (!expandedCache.has(currentCacheKey.value)) {
      const events = new Set()
      for (const calendar of icsCalendars.value.values()) {
        for (const icsEvent of [...calendar.events, ...calendar.exceptions]) {
          const rawICSEvent = toRaw(icsEvent)
          for (const recurrence of expandRecurrencesFor(rawICSEvent, calendar, currentMonth.value, currentYear.value)) {
            events.add({ ...recurrence, calendarId: calendar.id })
          }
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
    for (const event of expandedEvents.value) imported.set(eventKey(event), event)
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
    let lanes = new Map();
    for (let day = 1; ; day++) {
      const date = new Date(currentYear.value, currentMonth.value, day);
      if (date >= last)
        break;

      const [continuations, starts] = partition(events[day] || [], event => event.isContinuation)

      // Keep each line in its column even when an adjacent event ends.
      const active = new Set(continuations.map(event => event.key))
      lanes = new Map([...lanes].filter(([key]) => active.has(key)))
      const occupied = new Set(lanes.values())
      for (const key of active) {
        if (lanes.has(key)) continue
        let lane = 1
        while (occupied.has(lane)) lane++
        lanes.set(key, lane)
        occupied.add(lane)
      }
      days.push({
        date,
        weekday: date.getDay(),
        events: starts,
        continuations: continuations.map(event => ({
          ...event, lane: lanes.get(event.key)
        }))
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

  async function importICSFile(file) {
    const calendar = await makeCalendarFromICS(file)
    if (icsCalendars.value.has(calendar.id)) {
      calendar.id = makeInternalUid("calendar")
    }

    expandedCache.clear();
    icsCalendars.value.set(calendar.id, calendar)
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
    for (const [key, edit] of importedEdits.value) {
      if (edit.calendarId === calendar.id) importedEdits.value.delete(key)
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

        return { ...res, icsCalendars }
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

