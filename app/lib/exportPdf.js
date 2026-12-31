// Builds a self-contained HTML snapshot of the print page and asks the server
// to render it as a PDF. Same-origin CSS is inlined; cross-origin stylesheets
// (Google Fonts) stay as links; images held in memory become data URLs.

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function escapeAttribute(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

// Copies stylesheet source rather than re-serializing rules: Chrome writes a
// `background` shorthand that uses var() back out as empty longhands, which
// drops every page pattern.
async function collectStyles() {
  const links = []
  const sources = []
  for (const sheet of document.styleSheets) {
    if (sheet.disabled) continue
    const node = sheet.ownerNode
    if (node?.tagName === 'STYLE') {
      sources.push(node.textContent)
    } else if (sheet.href && new URL(sheet.href).origin !== location.origin) {
      // Cross-origin sheets (Google Fonts) are fetched by the renderer.
      links.push(sheet.href)
    } else {
      // The Vite dev server answers a stylesheet URL with JavaScript, so use
      // the response only when it really is CSS.
      const response = sheet.href ? await fetch(sheet.href).catch(() => null) : null
      const isCss = response?.ok && response.headers.get('Content-Type')?.startsWith('text/css')
      sources.push(isCss ? await response.text() : Array.from(sheet.cssRules, rule => rule.cssText).join('\n'))
    }
  }
  return { links, css: sources.join('\n') }
}

export async function snapshotPage(element) {
  const clone = element.cloneNode(true)
  for (const image of clone.querySelectorAll('img[src^="blob:"]')) {
    const blob = await (await fetch(image.src)).blob()
    image.src = await blobToDataUrl(blob)
  }

  const { links, css } = await collectStyles()
  const root = document.documentElement
  const htmlStyle = root.getAttribute('style') ?? ''
  const linkTags = links.map(href => `<link rel="stylesheet" href="${escapeAttribute(href)}">`).join('')
  // Keep </style> inside CSS from ending the style element early.
  const safeCss = css.replace(/<\/style/gi, '<\\/style')

  return '<!doctype html>' +
    `<html class="${escapeAttribute(root.className)}" style="${escapeAttribute(htmlStyle)}">` +
    `<head><meta charset="utf-8">${linkTags}<style>${safeCss}</style></head>` +
    `<body style="margin:0">${clone.outerHTML}</body></html>`
}

// Returns the rendered PDF and how many points of the calendar ran past the
// bottom of the sheet (and were cut off).
export async function createPdf(element) {
  const html = await snapshotPage(element)
  const response = await fetch('/api/export-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ html }),
  })
  if (!response.ok) {
    const message = response.status === 404
      ? 'PDF export is unavailable. Restart the Vertical server and try again.'
      : (await response.json().catch(() => null))?.message ?? 'Could not create the PDF.'
    throw new Error(message)
  }
  return {
    blob: await response.blob(),
    overflow: Number(response.headers.get('X-Calendar-Overflow')) || 0,
  }
}
