// Run from the repo root: node_modules/.bin/esbuild tests/ics-start-times.js --bundle --platform=node --format=esm --external:vue --external:pinia | node --input-type=module
import { nextTick, watchEffect } from 'vue'
import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { useCalendarStore } from '../app/stores/calendarStore.js'

setActivePinia(createPinia())
const store = useCalendarStore()
store.currentYear = 2026
store.currentMonth = 0

const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:practice
SUMMARY:Practice
DTSTART:20260130T153000
DTEND:20260130T163000
RRULE:FREQ=DAILY;COUNT=2
END:VEVENT
BEGIN:VEVENT
UID:holiday
SUMMARY:Holiday
DTSTART;VALUE=DATE:20260101
DTEND;VALUE=DATE:20260102
END:VEVENT
BEGIN:VEVENT
UID:midnight
SUMMARY:Countdown
DTSTART:20260112T000000
END:VEVENT
BEGIN:VEVENT
UID:appointment
SUMMARY:Appointment
DTSTART:20260131T091500
END:VEVENT
END:VCALENDAR`

await store.importICSFile(new File([ics], 'events.ics'))
const names = day => store.currentEvents[day].map(event => event.name).sort()
assert.deepEqual(names(1), ['Holiday'])
assert.deepEqual(names(12), ['Countdown, 12:00 AM'])
assert.deepEqual(names(30), ['Practice, 3:30 PM'])
assert.deepEqual(names(31), ['Appointment, 9:15 AM', 'Practice, 3:30 PM'])
const practice = store.currentEvents[30][0]
assert.equal(practice.summary, 'Practice')
assert.equal(practice.startTime, '3:30 PM')
assert.equal(store.currentEvents[1][0].startTime, null)

// Subscribe before changing the control, as the mounted calendar does.
const renderedTimes = []
const stop = watchEffect(() => {
  renderedTimes.push(store.currentDays[29].events[0].startTime)
})
store.timeFormat = '12h-lower'
await nextTick()
assert.deepEqual(names(31), ['Appointment, 9:15 am', 'Practice, 3:30 pm'])
assert.equal(store.currentEvents[30][0].startTime, '3:30 pm')
assert.deepEqual(names(1), ['Holiday'])
store.timeFormat = '12h-upper'
await nextTick()
stop()
assert.deepEqual(renderedTimes, ['3:30 PM', '3:30 pm', '3:30 PM'])
assert.deepEqual(names(12), ['Countdown, 12:00 AM'])

// Thursday through Sunday, with an overlapping event and a midnight end.
const trips = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:visit
SUMMARY:Visit
DTSTART;VALUE=DATE:20260108
DTEND;VALUE=DATE:20260111
END:VEVENT
BEGIN:VEVENT
UID:trip
SUMMARY:Trip
DTSTART:20260108T140000
DTEND:20260112T000000
END:VEVENT
BEGIN:VEVENT
UID:weekend
SUMMARY:Weekend
DTSTART;VALUE=DATE:20260131
DTEND;VALUE=DATE:20260203
END:VEVENT
END:VCALENDAR`
await store.importICSFile(new File([trips], 'trips.ics'))
const row = day => store.currentDays[day - 1]
const lines = day => row(day).continuations.map(event => event.summary)
assert.deepEqual(row(8).events.map(event => event.name), ['Trip, 2:00 PM', 'Visit'])
assert.deepEqual(lines(8), [])
assert.deepEqual(row(9).events, [])
assert.deepEqual(lines(9), ['Trip', 'Visit'])
assert.deepEqual(lines(10), lines(9))
assert.deepEqual(row(9).continuations.map(event => event.isFirstLine), [true, true])
assert.deepEqual(row(10).continuations.map(event => event.isFirstLine), [false, false])
assert.deepEqual(row(10).continuations.map(event => event.lineEnd), [null, 'cap'])
assert.equal(row(11).continuations[0].lineEnd, 'cap')
store.highlightEvent(row(8).events[0], true)
assert.deepEqual(row(10).continuations.map(event => event.highlighted), [true, false])
assert.deepEqual(lines(11), ['Trip'])
assert.deepEqual(lines(12), [])
assert.deepEqual(lines(31), [])
store.currentMonth = 1
assert.deepEqual(lines(1), [])
assert.equal(row(1).events[0].name, 'Weekend, continued')
assert.equal(row(1).events[0].continued, true)
assert.deepEqual(lines(2), ['Weekend'])
assert.equal(row(2).continuations[0].isFirstLine, true)
assert.equal(row(2).continuations[0].lineEnd, "cap")
assert.deepEqual(lines(3), [])

await store.importICSFile(new File([`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:tour
SUMMARY:Tour
DTSTART:20261231T140000
DTEND:20270202T000000
END:VEVENT
END:VCALENDAR`], 'tour.ics'))
store.currentMonth = 11
assert.equal(row(31).events[0].name, 'Tour, 2:00 PM')
store.currentYear = 2027
store.currentMonth = 0
assert.equal(row(1).events[0].name, 'Tour, continued')
assert.equal(row(1).events[0].startTime, null)
assert.deepEqual(lines(2), ['Tour'])
assert.equal(row(30).continuations[0].lineEnd, null)
assert.equal(row(31).continuations[0].lineEnd, 'arrow')
store.currentMonth = 1
assert.equal(row(1).events[0].name, 'Tour, continued')
assert.deepEqual(lines(2), [])

store.currentMonth = 0
const changes = []
const stopDisplay = watchEffect(() => {
  changes.push(row(2).events[0]?.name ?? 'line')
})
store.multiDayDisplay = 'repeat'
await nextTick()
assert.equal(row(1).events[0].name, 'Tour, continued')
assert.equal(row(2).events[0].name, 'Tour')
assert.equal(row(2).events[0].startTime, null)
assert.deepEqual(lines(2), [])
store.multiDayDisplay = 'line'
await nextTick()
stopDisplay()
assert.deepEqual(changes, ['line', 'Tour', 'line'])

store.currentYear = 2026
store.multiDayDisplay = 'repeat'
assert.deepEqual(row(8).events.map(event => event.name), ['Trip, 2:00 PM', 'Visit'])
assert.deepEqual(row(9).events.map(event => event.name), ['Trip', 'Visit'])
assert.deepEqual(lines(9), [])
assert.equal(row(30).events[0].name, 'Practice, 3:30 PM')

// Edit just one recurring occurrence and move it outside its original month.
const original = row(30).events[0]
const edit = { name: '  Rehearsal  ', start: '2026-02-14', end: '2026-02-16', important: true }
assert.equal(store.saveEvent(original, { ...edit, end: '2026-02-13' }), false)
assert.equal(store.saveEvent(original, { ...edit, name: ' ' }), false)
assert.equal(store.saveEvent(original, edit), true)
assert.equal(store.currentMonth, 1)
assert.equal(row(14).events[0].name, 'Rehearsal, 3:30 PM')
assert.equal(row(14).events[0].highlighted, true)
store.multiDayDisplay = 'line'
assert.equal(row(16).continuations[0].lineEnd, 'cap')
assert.equal(row(17).continuations.length, 0)
store.currentMonth = 0
assert.equal(row(30).events.length, 0)
assert.equal(row(31).events.find(e => e.summary === 'Practice').highlighted, false)
store.currentMonth = 1
store.removeEvent(row(16).continuations[0])
assert.equal(row(14).events.length, 0)
store.currentMonth = 0
assert.equal(row(30).events.length, 0)
assert.ok(row(31).events.some(e => e.summary === 'Practice'))

store.createLocalEvent({ name: 'Local', startDate: new Date(2026, 0, 4), endDate: new Date(2026, 0, 4, 1) })
store.saveEvent(row(4).events[0], { name: 'Workshop', start: '2026-01-05', end: '2026-01-07', important: true })
assert.equal(row(4).events.length, 0)
assert.equal(row(5).events[0].name, 'Workshop')
assert.equal(row(7).continuations[0].highlighted, true)
store.saveEvent(row(7).continuations[0], { name: 'Workshop', start: '2026-01-05', end: '2026-01-05', important: false })
assert.equal(row(6).continuations.length, 0)
assert.equal(row(5).events[0].highlighted, false)
store.removeEvent(row(5).events[0])
assert.equal(row(5).events.length, 0)

// The add and edit popovers use the same inclusive date range.
store.multiDayDisplay = 'line'
assert.equal(store.saveEvent(null, { name: '   ', start: '2026-03-07', end: '2026-03-09' }), false)
assert.equal(store.saveEvent(null, { name: 'Retreat', start: '2026-03-07', end: '2026-03-09', important: true }), true)
assert.equal(store.currentMonth, 2)
assert.equal(row(7).events[0].name, 'Retreat')
assert.equal(row(7).events[0].highlighted, true)
assert.equal(row(9).continuations[0].lineEnd, 'cap')
assert.equal(row(10).continuations.length, 0)
assert.equal(store.saveEvent(null, { name: 'Lunch', start: '2026-03-12', end: '2026-03-12', important: false }), true)
assert.equal(row(12).events[0].name, 'Lunch')
assert.equal(row(13).continuations.length, 0)

// A calendar imported after revisiting a cached month must show up immediately.
store.currentMonth = 3
assert.equal(row(10).events.length, 0)
store.currentMonth = 2
assert.equal(row(7).events[0].name, 'Retreat')
store.currentMonth = 3
assert.equal(row(10).events.length, 0)
const feed = await store.importICSFile(new File([`BEGIN:VCALENDAR
VERSION:2.0
X-WR-CALNAME:Sample dates
BEGIN:VEVENT
UID:sample
SUMMARY:Conference
DTSTART;VALUE=DATE:20260410
DTEND;VALUE=DATE:20260411
END:VEVENT
END:VCALENDAR`], 'calendar.google.com.ics'))
assert.equal(feed.name, 'Sample dates')
assert.equal(row(10).events[0].name, 'Conference')
await store.removeICSFile(feed)
assert.equal(row(10).events.length, 0)

// A highlighted one-day event imported first must not take the range's anchor.
const march = { start: '2027-03-22', important: false }
store.saveEvent(null, { ...march, name: 'Teacher workday', end: march.start, important: true })
store.saveEvent(null, { ...march, name: 'Spring Break', end: '2027-03-26' })
assert.deepEqual(row(22).events.map(e => e.name), ['Spring Break', 'Teacher workday'])
assert.equal(row(23).continuations[0].key, row(22).events[0].key)
store.saveEvent(null, { ...march, name: 'arts camp', end: '2027-03-24' })
assert.deepEqual(row(22).events.map(e => e.name), ['arts camp', 'Spring Break', 'Teacher workday'])
assert.deepEqual(row(23).continuations.map(e => e.key), row(22).events.slice(0, 2).map(e => e.key))
assert.equal(row(25).continuations[0].key, row(22).events[1].key)

// Reimports count source events, not every expanded recurring date.
store.resetStore(true)
store.currentYear = 2026
store.currentMonth = 0
const schoolFile = (text = ics, filename = 'school.ics') => new File([text], filename)
const first = await store.importICSFile(schoolFile())
assert.deepEqual(first.stats, { added: 4, updated: 0, skipped: 0 })
const again = await store.importICSFile(schoolFile())
assert.deepEqual(again.stats, { added: 0, updated: 0, skipped: 4 })
assert.equal(store.icsCalendars.size, 1)
assert.deepEqual(names(31), ['Appointment, 9:15 AM', 'Practice, 3:30 PM'])
store.removeEvent(row(30).events[0])
store.saveEvent(row(12).events[0], { name: 'My countdown', important: true, start: '2026-01-12', end: '2026-01-12' })
const changed = ics.replace('T091500','T094500').replace('T000000','T001500')
assert.deepEqual((await store.importICSFile(schoolFile(changed))).stats, { added: 0, updated: 2, skipped: 2 })
assert.equal(row(30).events.length, 0)
assert.equal(row(12).events.length, 1)
assert.equal(row(12).events[0].highlighted, true)
assert.equal(row(12).events[0].summary, 'My countdown')
assert.deepEqual(names(31), ['Appointment, 9:45 AM', 'Practice, 3:30 PM'])

const web = 'https://calendar.google.com/calendar/embed?src=school%40example.org'
const webFile = () => schoolFile(changed, 'calendar.google.com.ics')
const online = await store.importICSFile(webFile(), web)
assert.equal(online.stats.skipped, 4)
assert.equal((await store.importICSFile(webFile(), web)).stats.skipped, 4)
assert.equal(store.icsCalendars.size, 2)
assert.equal(row(30).events.length, 0)
assert.equal(row(31).events.length, 2)
await store.removeICSFile(first)
assert.equal(row(12).events[0].summary, 'My countdown')
assert.equal(row(30).events.length, 0)
assert.equal(row(31).events.length, 2)

const other = await store.importICSFile(schoolFile(changed.replace('UID:appointment','UID:other'), 'shared.ics'))
assert.equal(other.stats.skipped, 4)
assert.equal(row(31).events.length, 2)
await store.removeICSFile(online)
assert.equal(row(31).events.length, 2)
await store.removeICSFile(other)
assert.equal(row(31).events.length, 0)
