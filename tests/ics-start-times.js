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
const lines = day => row(day).continuations.map(event => [event.summary, event.lane])
assert.deepEqual(row(8).events.map(event => event.name), ['Visit', 'Trip, 2:00 PM'])
assert.deepEqual(lines(8), [])
assert.deepEqual(row(9).events, [])
assert.deepEqual(lines(9), [['Visit', 1], ['Trip', 2]])
assert.deepEqual(lines(10), lines(9))
assert.deepEqual(row(9).continuations.map(event => event.isFirstLine), [true, true])
assert.deepEqual(row(10).continuations.map(event => event.isFirstLine), [false, false])
assert.deepEqual(row(10).continuations.map(event => event.lineEnd), ['cap', null])
assert.equal(row(11).continuations[0].lineEnd, 'cap')
store.highlightEvent(row(8).events[1], true)
assert.deepEqual(row(10).continuations.map(event => event.highlighted), [false, true])
assert.deepEqual(lines(11), [['Trip', 2]])
assert.deepEqual(lines(12), [])
assert.deepEqual(lines(31), [])
store.currentMonth = 1
assert.deepEqual(lines(1), [])
assert.equal(row(1).events[0].name, 'Weekend, continued')
assert.equal(row(1).events[0].continued, true)
assert.deepEqual(lines(2), [['Weekend', 1]])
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
assert.deepEqual(lines(2), [['Tour', 1]])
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
assert.deepEqual(row(8).events.map(event => event.name), ['Visit', 'Trip, 2:00 PM'])
assert.deepEqual(row(9).events.map(event => event.name), ['Visit', 'Trip'])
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
