import { computed, ref, shallowReactive } from 'vue';
import { defineStore } from 'pinia';
import { useCalendarStore } from './calendarStore';

// Photos can be several megabytes, beyond what localStorage holds, so the
// files live in IndexedDB keyed by month ("2027-0" is January 2027). Each
// record keeps the file, its crop rectangle (percentages of the image), and
// the name of the crop shape it is locked to (null when free).
const DB_NAME = 'vertical'
const STORE = 'monthImages'

export const fullCrop = Object.freeze({ x: 0, y: 0, w: 100, h: 100 })

let database
function openDatabase() {
  if (database) return database
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}

async function transact(mode, run) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = run(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(request?.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function naturalAspect(url) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image.naturalWidth / image.naturalHeight || 1)
    image.onerror = () => resolve(1)
    image.src = url
  })
}

export function monthKey(year, month) {
  return `${year}-${month}`
}

export const useMonthImages = defineStore('monthImageStore', () => {
  const calendar = useCalendarStore()
  // key -> { file, url, aspect, crop, lock }, rebuilt from IndexedDB each session.
  const images = shallowReactive(new Map())
  const loaded = ref(false)
  // Whether the month heading is text or this month's image. Months without an
  // image fall back to text so no page is left without a heading.
  const mode = ref('text')
  // Points the date grid runs past the bottom margin on the interactive page.
  const pageOverflow = ref(0)
  const saveTimers = new Map()

  const currentKey = computed(() => monthKey(calendar.currentYear, calendar.currentMonth))
  const current = computed(() => images.get(currentKey.value) ?? null)
  const currentUrl = computed(() => current.value?.url ?? null)
  const showsImage = computed(() => mode.value === 'image' && Boolean(current.value))

  // A pending crop save would otherwise restore a removed or replaced image.
  function cancelSave(key) {
    clearTimeout(saveTimers.get(key))
    saveTimers.delete(key)
  }

  async function show(key, record) {
    const previous = images.get(key)
    if (previous) URL.revokeObjectURL(previous.url)
    if (!record) {
      images.delete(key)
      return
    }
    // Older records hold the bare file or a focal-point framing; start those uncropped.
    const file = record instanceof Blob ? record : record.file
    const crop = { ...fullCrop, ...(record.crop ?? {}) }
    const lock = record.lock ?? null
    const url = URL.createObjectURL(file)
    images.set(key, { file, url, aspect: await naturalAspect(url), crop, lock })
  }

  async function load() {
    if (loaded.value || typeof indexedDB === 'undefined') return
    loaded.value = true
    const [keys, records] = await Promise.all([
      transact('readonly', store => store.getAllKeys()),
      transact('readonly', store => store.getAll()),
    ])
    await Promise.all(keys.map((key, index) => show(key, records[index])))
  }

  async function setCurrentImage(file) {
    if (!file?.type.startsWith('image/')) throw new Error('Not an image')
    const key = currentKey.value
    cancelSave(key)
    const record = { file, crop: { ...fullCrop }, lock: null }
    await transact('readwrite', store => store.put(record, key))
    await show(key, record)
  }

  async function removeCurrentImage() {
    const key = currentKey.value
    cancelSave(key)
    await transact('readwrite', store => store.delete(key))
    await show(key, null)
  }

  // Dragging updates many times a second; write the last value once it settles.
  function updateCurrent(changes) {
    const key = currentKey.value
    const image = images.get(key)
    if (!image) return
    const next = { ...image, ...changes }
    images.set(key, next)
    clearTimeout(saveTimers.get(key))
    saveTimers.set(key, setTimeout(() => {
      saveTimers.delete(key)
      transact('readwrite', store => store.put({ file: next.file, crop: next.crop, lock: next.lock }, key))
    }, 250))
  }

  return { mode, pageOverflow, current, currentUrl, showsImage, load, setCurrentImage, removeCurrentImage, updateCurrent }
}, {
  persist: { pick: ['mode'] },
})
