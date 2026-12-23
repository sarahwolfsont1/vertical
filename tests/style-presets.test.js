import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import persist from 'pinia-plugin-persistedstate'
import { useCssVariables } from '../app/stores/cssVariableStore.js'
import { matchingPreset, stylePresets } from '../app/components/app/calendar/stylePresets.js'

test('preset edits are isolated, persist on reload and clear on switch', async () => {
  const storage = new Map()
  const style = new Map()
  globalThis.window = {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    document: { documentElement: { style: {
      setProperty: (key, value) => style.set(key, value),
      removeProperty: key => style.delete(key),
    } } },
  }
  function load() {
    const pinia = createPinia().use(persist)
    createApp({}).use(pinia)
    return useCssVariables(pinia)
  }
  const store = load()
  const [original, sample] = stylePresets
  store.applyPreset(sample)
  assert.equal(matchingPreset(store.variables), sample)
  store.setVariable('--calendar_month_color', '#123456')
  assert.equal(matchingPreset(store.variables), undefined)
  await nextTick()
  style.clear()
  const restored = load()
  await nextTick()
  assert.equal(style.get('--calendar_month_color'), '#123456')
  for (const preset of [...stylePresets, original]) {
    restored.applyPreset(preset)
    await nextTick()
    assert.deepEqual(Object.fromEntries(style), preset.variables)
    assert.equal(matchingPreset(restored.variables), preset)
  }
})
