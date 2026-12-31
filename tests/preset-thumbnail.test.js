import { test } from 'node:test'
import assert from 'node:assert/strict'
import { thumbnailAccent } from '../app/components/app/calendar/presetThumbnail.js'
import { stylePresets } from '../app/components/app/calendar/stylePresets.js'

const preset = name => stylePresets.find(entry => entry.name === name).variables

test('the accent is the first role clearly different from the day numbers', () => {
  assert.equal(thumbnailAccent(preset('Swiss')), '#d90d0d')
  // Pixel Pop's year pink is too close to its day pink, so weekday orange wins.
  assert.equal(thumbnailAccent(preset('Pixel Pop')), '#fc6b0e')
})

test('colours that cannot be compared fall back to the year colour', () => {
  assert.equal(thumbnailAccent({}), 'var(--calendar_year_color)')
  assert.equal(thumbnailAccent({ '--calendar_day-of-month_color': '#000', '--calendar_year_color': '#111' }), 'var(--calendar_year_color)')
})
