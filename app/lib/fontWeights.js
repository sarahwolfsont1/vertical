// Normalize Google Web Fonts API names and the bundled metadata's compact names.
export function fontFaces(variants = ['400']) {
  return variants.map(variant => {
    const name = variant.replace('regular', '400').replace('italic', 'i')
    return { italic: name.endsWith('i'), weight: parseInt(name, 10) || 400 }
  }).sort((a, b) => a.italic - b.italic || a.weight - b.weight)
}

export function familyQuery({ family, variants }) {
  const faces = fontFaces(variants)
  if (faces.some(face => face.italic)) {
    return family + ':ital,wght@' + faces.map(face => Number(face.italic) + ',' + face.weight).join(';')
  }
  return family + ':wght@' + faces.map(face => face.weight).join(';')
}

export function availableWeights(font, italic) {
  if (!font) return [100, 200, 300, 400, 500, 600, 700, 800, 900]
  const faces = fontFaces(font.variants)
  const matching = faces.filter(face => face.italic === italic)
  return (matching.length ? matching : faces).map(face => face.weight)
}

// Follow CSS font matching when a new family lacks the requested weight.
export function resolveWeight(value, weights) {
  const target = value === 'bold' ? 700 : parseInt(value, 10) || 400
  const lower = weights.filter(weight => weight <= target).at(-1)
  const higher = weights.find(weight => weight >= target)
  if (target === 400 && higher === 500) return higher
  return target <= 500 ? lower ?? higher : higher ?? lower
}
