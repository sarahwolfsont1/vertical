import assert from 'node:assert/strict'
import test from 'node:test'
import { Readable } from 'node:stream'
import Fastify from 'fastify'
import { calendarUrl, fetchCalendar, registerCalendarImport } from '../api/calendar-import.js'

const embed = 'https://calendar.google.com/calendar/embed?src=bvsd.org_8efj3js4clid7aknnpld82g0fs%40group.calendar.google.com&ctz=America%2FDenver'
const feed = 'https://calendar.google.com/calendar/ical/bvsd.org_8efj3js4clid7aknnpld82g0fs%40group.calendar.google.com/public/basic.ics'
const publicAddress = async () => ({ address: '142.250.72.14' })
function response(body, location) {
  return Object.assign(Readable.from([Buffer.from(body)]), {
    statusCode: location ? 302 : 200,
    headers: { location },
  })
}

test('Google embed and webcal links resolve to HTTPS feeds', () => {
  assert.equal(calendarUrl(embed).href, feed)
  assert.equal(calendarUrl('webcal://example.org/a.ics?x=1').href, 'https://example.org/a.ics?x=1')
  assert.throws(() => calendarUrl(embed + '&src=another'))
})

test('imports an embed URL through the API with a simulated calendar response', async t => {
  const app = Fastify()
  t.after(() => app.close())
  const calendar = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Sample\r\nEND:VCALENDAR'
  registerCalendarImport(app, url => fetchCalendar(url, publicAddress, async (target, address) => {
    assert.equal(target.href, feed)
    assert.equal(address, '142.250.72.14')
    return response(calendar)
  }))
  const result = await app.inject({ method: 'POST', url: '/api/calendar-import', payload: { url: embed } })
  assert.equal(result.statusCode, 200)
  assert.equal(result.headers['cache-control'], 'no-store')
  assert.deepEqual(result.json(), { text: calendar, source: 'calendar.google.com' })
})

test('rejects non-public addresses, including on redirects', async () => {
  for (const url of ['file:///example', 'http://example.org', 'https://user:pass@example.org', 'https://example.org:8080']) {
    assert.throws(() => calendarUrl(url))
  }
  for (const address of ['127.0.0.1', '10.0.0.2', '169.254.169.254', '::1']) {
    const resolve = async host => host === 'calendar.google.com' ? publicAddress() : { address }
    let calls = 0
    await assert.rejects(fetchCalendar(embed, resolve, async () => {
      calls++
      return response('', 'https://other.example.org/calendar.ics')
    }), /public HTTPS/)
    assert.equal(calls, 1)
  }
})

test('rejects login pages and oversized responses', async () => {
  await assert.rejects(fetchCalendar(embed, publicAddress, async () => response('<html>Sign in</html>')), /direct iCal/)
  await assert.rejects(fetchCalendar(embed, publicAddress, async () => response(Buffer.alloc(5242881))), /5 MB/)
})
