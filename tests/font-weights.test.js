import test from 'node:test'
import assert from 'node:assert/strict'
import variants from '../api/google-font-variants.json' with { type: 'json' }
import { availableWeights, familyQuery, resolveWeight } from '../app/lib/fontWeights.js'

test('bundled Inter includes 600 and 800 for regular and italic', () => {
  const font = { family: 'Inter', variants: variants.Inter.split(' ') }
  for (const italic of [false, true]) {
    const weights = availableWeights(font, italic)
    assert.ok(weights.includes(600) && weights.includes(800))
  }
  assert.match(familyQuery(font), /0,600;0,700;0,800/)
  assert.match(familyQuery(font), /1,600;1,700;1,800/)
})

test('live catalog variants produce sorted Google CSS2 tuples', () => {
  const font = { family: 'Example', variants: ['italic', '800', 'regular', '600italic'] }
  assert.equal(familyQuery(font), 'Example:ital,wght@0,400;0,800;1,400;1,600')
  assert.deepEqual(availableWeights(font, true), [400, 600])
  assert.equal(familyQuery({ family: 'Single', variants: ['regular'] }), 'Single:wght@400')
})

test('legacy and unavailable weights follow CSS font matching', () => {
  const weights = [400, 700]
  assert.equal(resolveWeight('bold', weights), 700)
  assert.equal(resolveWeight('normal', weights), 400)
  assert.equal(resolveWeight('600', weights), 700)
  assert.equal(resolveWeight('800', [400]), 400)
  assert.equal(resolveWeight('400', [300, 500]), 500)
})
