import { Buffer } from 'node:buffer'
import { access } from 'node:fs/promises'
import process from 'node:process'
import { constants } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { measurePageOverflow } from '../app/lib/pageOverflow.js'

// Renders a snapshot of the print page with headless Chromium so downloads
// don't depend on the browser's print dialog or its remembered destination.
// The snapshot is untrusted: scripts are off and the only network requests
// allowed are Google Fonts and this server's own files.

const maxBytes = 40 * 1024 * 1024
const allowedHosts = new Set(['fonts.googleapis.com', 'fonts.gstatic.com'])
const chromeCandidates = [
  process.env.CHROME_PATH,
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  ...(process.env.PATH ?? '').split(':').filter(Boolean).flatMap(dir => [`${dir}/chromium`, `${dir}/google-chrome`]),
].filter(Boolean)

class ExportError extends Error {}

async function findChrome() {
  for (const path of chromeCandidates) {
    try {
      await access(path, constants.X_OK)
      return path
    } catch {
      // Not installed here; try the next location.
    }
  }
  throw new ExportError('PDF export is unavailable: no Chromium found. Set CHROME_PATH and restart the server.')
}

let browser
function getBrowser() {
  if (browser) return browser
  browser = findChrome().then(executablePath => puppeteer.launch({
    executablePath,
    headless: true,
    // Containers run as root, where Chromium's sandbox can't start.
    args: process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox', '--disable-dev-shm-usage'] : ['--disable-dev-shm-usage'],
  })).then(instance => {
    instance.on('disconnected', () => { browser = null })
    return instance
  }, error => {
    browser = null
    throw error
  })
  return browser
}

export async function renderPdf(html, ownOrigin) {
  const page = await (await getBrowser()).newPage()
  try {
    await page.setJavaScriptEnabled(false)
    await page.setRequestInterception(true)
    page.on('request', request => {
      const url = request.url()
      if (url.startsWith('data:')) return request.continue()
      try {
        const { protocol, host, origin } = new URL(url)
        if (origin === ownOrigin || (protocol === 'https:' && allowedHosts.has(host))) return request.continue()
      } catch {
        // Unparseable URLs are blocked below.
      }
      request.abort()
    })
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 })
    await page.emulateMediaType('print')
    // Page scripts are off; puppeteer's own evaluate still runs.
    const overflow = await page.evaluate(measurePageOverflow, await page.$('body > *'))
    // Always one 12 x 18 in sheet; anything past the bottom is cut off.
    const pdf = await page.pdf({ printBackground: true, width: '12in', height: '18in', pageRanges: '1', timeout: 30000 })
    return { pdf, overflow }
  } finally {
    await page.close().catch(() => {})
  }
}

export function registerPdfExport(server, { port }) {
  const ownOrigin = `http://127.0.0.1:${port}`
  // One render at a time keeps memory predictable on a small machine.
  let queue = Promise.resolve()
  let waiting = 0

  server.post('/api/export-pdf', { bodyLimit: maxBytes }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    // Only the app's own pages may ask. Compare hosts: behind Fly's proxy the
    // browser says https while this server sees http.
    if (req.headers.origin && hostOf(req.headers.origin) !== req.headers.host) return reply.code(403).send()
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply.code(415).send()
    const html = req.body?.html
    if (typeof html !== 'string' || !html.startsWith('<!doctype html>')) return reply.code(400).send({ message: 'Invalid calendar snapshot.' })
    if (waiting >= 3) return reply.code(429).send({ message: 'Too many exports. Try again shortly.' })

    waiting++
    const job = queue.then(() => renderPdf(base(html, ownOrigin), ownOrigin))
    queue = job.catch(() => {})
    try {
      const { pdf, overflow } = await job
      return reply.type('application/pdf').header('X-Calendar-Overflow', String(overflow)).send(Buffer.from(pdf))
    } catch (error) {
      req.log.error(error)
      const message = error instanceof ExportError ? error.message : 'Could not create the PDF. Try again.'
      return reply.code(503).send({ message })
    } finally {
      waiting--
    }
  })
}

function hostOf(origin) {
  try {
    return new URL(origin).host
  } catch {
    return null
  }
}

// Resolve relative asset paths (fonts, CSS urls) against this server.
function base(html, origin) {
  return html.replace('<head>', `<head><base href="${origin}/">`)
}
