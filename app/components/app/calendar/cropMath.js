// Crop rectangles are { x, y, w, h } in percentages of the image. A lock is a
// width-to-height ratio of the cropped image; in percentage space that ratio
// becomes ratio / imageAspect.

export const MIN_SIZE = 5

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

// The largest rectangle with this ratio that fits inside `within`, centered on it.
export function fitRatio(within, ratio, imageAspect) {
  const k = ratio / imageAspect
  let w = within.w
  let h = w / k
  if (h > within.h) {
    h = within.h
    w = h * k
  }
  return { x: within.x + (within.w - w) / 2, y: within.y + (within.h - h) / 2, w, h }
}

// Applies a drag of (dx, dy) percent to a crop. `handle` is 'move' or a
// compass direction: n, s, e, w, ne, nw, se, sw.
export function dragCrop(start, handle, dx, dy, lock, imageAspect) {
  if (handle === 'move') {
    return {
      ...start,
      x: clamp(start.x + dx, 0, 100 - start.w),
      y: clamp(start.y + dy, 0, 100 - start.h),
    }
  }

  let left = start.x
  let top = start.y
  let right = start.x + start.w
  let bottom = start.y + start.h
  if (handle.includes('w')) left = clamp(left + dx, 0, right - MIN_SIZE)
  if (handle.includes('e')) right = clamp(right + dx, left + MIN_SIZE, 100)
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - MIN_SIZE)
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + MIN_SIZE, 100)
  if (!lock) return { x: left, y: top, w: right - left, h: bottom - top }

  // With a locked ratio the dragged side leads and the other follows. Corners
  // grow from the opposite corner; edges grow from the middle of their side.
  const k = lock / imageAspect
  const horizontal = /[ew]/.test(handle)
  const vertical = /[ns]/.test(handle)
  let w = right - left
  let h = bottom - top
  if (horizontal && (!vertical || w / k >= h)) h = w / k
  else w = h * k

  const centerX = start.x + start.w / 2
  const centerY = start.y + start.h / 2
  const roomX = !horizontal ? 2 * Math.min(centerX, 100 - centerX)
    : handle.includes('w') ? start.x + start.w : 100 - start.x
  const roomY = !vertical ? 2 * Math.min(centerY, 100 - centerY)
    : handle.includes('n') ? start.y + start.h : 100 - start.y
  const scale = Math.min(1, roomX / w, roomY / h)
  w *= scale
  h *= scale

  const x = !horizontal ? centerX - w / 2 : handle.includes('w') ? start.x + start.w - w : start.x
  const y = !vertical ? centerY - h / 2 : handle.includes('n') ? start.y + start.h - h : start.y
  return { x, y, w, h }
}
