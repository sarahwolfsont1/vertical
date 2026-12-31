import variantsByFamily from './api/google-font-variants.json' with { type: 'json' }
import { registerCalendarImport } from './api/calendar-import.js'
import { registerPdfExport } from './api/pdf-export.js'
import { writeFile } from 'node:fs/promises'
import catalog from './api/google-fonts.json' with { type: 'json' }
import fastify from 'fastify'
import fastifyVite from '@fastify/vite'
import fastifyCompress from '@fastify/compress'

async function loadLocalFonts() {
  return [
    { family: 'sans-serif', category: 'local' },
    { family: 'serif', category: 'local' },
    { family: 'cursive', category: 'local' },
    { family: 'monospace', category: 'local' },
  ]
}

async function loadGoogleFonts() {
  const key = process.env.GOOGLE_API_KEY
  if (key) {
    try {
      const url = new URL('https://www.googleapis.com/webfonts/v1/webfonts')
      url.searchParams.set('key', key)
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (!response.ok) throw new Error('Font catalog unavailable')
      const { items } = await response.json()
      if (items?.length) return items.map(({ family, category, menu, variants }) => ({
        family, category, variants, menu: menu?.replace(/^http:/, 'https:')
      }))
    } catch {
      console.warn('Google Fonts API unavailable. Using bundled catalog.')
    }
  }

  return Object.entries(catalog)
    .flatMap(([category, families]) => families.map(family => ({ family, category, variants: (variantsByFamily[family] ?? '400').split(' ') })))
    .sort((a, b) => a.family.localeCompare(b.family, 'en'))
}

const server = fastify({
  logger: {
    transport: {
      target: '@fastify/one-line-logger'
    }
  }
})

server.decorate('googleFonts', await loadGoogleFonts())
server.decorate('defaultFonts', await loadLocalFonts())

if (process.argv.includes('--dev')) {
  server.post('/__dev/wall-background', { bodyLimit: 256 }, async (request, reply) => {
    if (request.headers.origin !== 'http://' + request.headers.host ||
        !['parsec', 'localhost', '127.0.0.1'].includes(request.hostname.split(':')[0])) {
      return reply.code(403).send()
    }
    const { vertical, zoom } = request.body ?? {}
    if (!Number.isInteger(vertical) || Math.abs(vertical) > 25 ||
        !Number.isInteger(zoom) || zoom < 100 || zoom > 200) {
      return reply.code(400).send()
    }
    const file = new URL('./app/components/app/calendar/wall-background.json', import.meta.url)
    await writeFile(file, JSON.stringify({ vertical, zoom }, null, 2) + '\n')
    return reply.code(204).send()
  })
}

server.register(fastifyCompress)
registerCalendarImport(server)
const port = Number(process.env.PORT) || 3001
registerPdfExport(server, { port })

await server.register(fastifyVite, {
  root: import.meta.url,
  renderer: '@fastify/vue',
})

await server.vite.ready()
await server.listen({ host: '0.0.0.0', port })
