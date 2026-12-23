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
