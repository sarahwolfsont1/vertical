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
      if (items?.length) return items.map(({ family, category, menu }) => ({
        family, category, menu: menu?.replace(/^http:/, 'https:')
      }))
    } catch {
      console.warn('Google Fonts API unavailable. Using bundled catalog.')
    }
  }

  return Object.entries(catalog)
    .flatMap(([category, families]) => families.map(family => ({ family, category })))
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

server.register(fastifyCompress)

await server.register(fastifyVite, {
  root: import.meta.url,
  renderer: '@fastify/vue',
})

await server.vite.ready()
await server.listen({ host: '0.0.0.0', port: 3001 })
