import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragCrop, fitRatio } from '../app/components/app/calendar/cropMath.js'

const full = { x: 0, y: 0, w: 100, h: 100 }
const ratio = (crop, aspect) => aspect * crop.w / crop.h
const inside = crop => crop.x >= -1e-9 && crop.y >= -1e-9 && crop.x + crop.w <= 100 + 1e-9 && crop.y + crop.h <= 100 + 1e-9

test('free edges trim a tall image', () => {
  const crop = dragCrop(dragCrop(full, 'n', 0, 20, null, 2 / 3), 's', 0, -30, null, 2 / 3)
  assert.deepEqual(crop, { x: 0, y: 20, w: 100, h: 50 })
})

test('edges stop at the minimum size and the image bounds', () => {
  assert.equal(dragCrop(full, 'e', -200, 0, null, 1).w, 5)
  assert.deepEqual(dragCrop({ x: 10, y: 10, w: 50, h: 50 }, 'move', 80, -30, null, 1), { x: 50, y: 0, w: 50, h: 50 })
})

test('fitRatio centers the largest crop of a ratio', () => {
  const crop = fitRatio(full, 1.5, 2 / 3)
  assert.ok(Math.abs(ratio(crop, 2 / 3) - 1.5) < 1e-9)
  assert.equal(crop.w, 100)
  assert.ok(Math.abs(crop.y + crop.h / 2 - 50) < 1e-9)
})

test('locked drags keep the ratio and stay inside the image', () => {
  const start = { x: 10, y: 40, w: 50, h: 20 }
  for (const handle of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    for (const [dx, dy] of [[30, 30], [-30, -30], [80, -10], [-5, 90]]) {
      const crop = dragCrop(start, handle, dx, dy, 1, 1)
      assert.ok(Math.abs(ratio(crop, 1) - 1) < 1e-9, handle + ' keeps ratio')
      assert.ok(inside(crop), handle + ' stays inside')
    }
  }
})
