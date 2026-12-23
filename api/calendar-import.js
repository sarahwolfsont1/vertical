import { lookup } from 'node:dns/promises'
import { get } from 'node:https'
import { isIPv4 } from 'node:net'
import ipaddr from 'ipaddr.js'

const maxBytes = 5 * 1024 * 1024
const invalidLink = 'Enter a public HTTPS or webcal calendar link.'
class ImportError extends Error {}

export function calendarUrl(input) {
  if (typeof input !== 'string') throw new ImportError(invalidLink)
  let url
  try {
    url = new URL(input.trim().replace(/^webcal:\/\//i, 'https://'))
  } catch {
    throw new ImportError(invalidLink)
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) {
    throw new ImportError(invalidLink)
  }
  if (url.hostname === 'calendar.google.com' && url.pathname === '/calendar/embed') {
    const ids = url.searchParams.getAll('src')
    if (ids.length !== 1 || !ids[0].includes('@')) {
      throw new ImportError('Use a Google Calendar link with one calendar or its public iCal address.')
    }
    return new URL('https://calendar.google.com/calendar/ical/' + encodeURIComponent(ids[0]) + '/public/basic.ics')
  }
  return url
}

function download(url, address, signal) {
  // Pin the checked address while retaining the hostname for TLS and the Host header.
  return new Promise((resolve, reject) => {
    get(url, {
      agent: false, signal, family: 4,
      lookup: (_host, _options, done) => done(null, address, 4),
      headers: { Accept: 'text/calendar, application/octet-stream;q=0.9' },
    }, resolve).on('error', reject)
  })
}

export async function fetchCalendar(input, resolve = lookup, request = download) {
  let url = calendarUrl(input)
  const signal = AbortSignal.timeout(15000)
  for (let hop = 0; hop <= 4; hop++) {
    const { address } = await resolve(url.hostname, { family: 4 })
    if (!isIPv4(address) || ipaddr.parse(address).range() !== 'unicast') {
      throw new ImportError(invalidLink)
    }
    const response = await request(url, address, signal)
    if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
      response.destroy()
      url = calendarUrl(new URL(response.headers.location, url).href)
      continue
    }
    if (response.statusCode !== 200) {
      response.destroy()
      throw new ImportError('Calendar unavailable. Check that it is public and the link is current.')
    }
    const chunks = []
    let size = 0
    for await (const chunk of response) {
      size += chunk.length
      if (size > maxBytes) throw new ImportError('This calendar exceeds the 5 MB import limit.')
      chunks.push(chunk)
    }
    const text = Buffer.concat(chunks).toString('utf8').trim()
    if (!/^BEGIN:VCALENDAR\r?\n/i.test(text) || !/\nEND:VCALENDAR$/i.test(text)) {
      throw new ImportError('Use a direct iCal (.ics) link or a public Google Calendar embed link.')
    }
    return { text, source: url.hostname }
  }
  throw new ImportError('Too many redirects. Try the direct iCal link.')
}

export function registerCalendarImport(server, load = fetchCalendar) {
  let active = 0
  server.post('/api/calendar-import', { bodyLimit: 8192 }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply.code(415).send()
    if (active >= 8) return reply.code(429).send({ message: 'Too many imports. Try again shortly.' })
    active++
    try {
      return await load(req.body?.url)
    } catch (error) {
      if (error instanceof ImportError) return reply.code(400).send({ message: error.message })
      return reply.code(502).send({ message: 'Could not reach the calendar. Check the link or try again later.' })
    } finally {
      active--
    }
  })
}
