import { reactive } from 'vue'

// A small app-wide queue for brief messages shown in the bottom-right corner.
export const toasts = reactive([])
let nextId = 1

export function dismissToast(id) {
  const index = toasts.findIndex(toast => toast.id === id)
  if (index !== -1) toasts.splice(index, 1)
}

export function showToast(message, { kind = 'success', duration = kind === 'error' ? 8000 : 4000 } = {}) {
  const id = nextId++
  toasts.push({ id, message, kind })
  if (toasts.length > 3) toasts.shift()
  setTimeout(() => dismissToast(id), duration)
  return id
}
