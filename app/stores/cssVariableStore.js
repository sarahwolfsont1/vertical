import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import { defaultPreset } from "../components/app/calendar/stylePresets.js";

export const useCssVariables = defineStore('cssVariablesStore', () => {
  // Saved designs replace this when the store loads from storage.
  const variables = ref({ ...defaultPreset.variables })
  const target    = computed(() => window?.document?.documentElement)

  function bindVariable(
    key,
    toCss   = (value) => value,
    fromCss = (value) => value
  ) {
    const comp = computed({
      get: ()      => fromCss(readVariable(key)),
      set: (value) => setVariable(key, toCss(value))
    })

    Object.defineProperty(comp, 'cssProperty', {
      value: key,
      writable: false,
      enumerable: false,
    })

    return comp;
  }

  function bindVariableFloat(key, unit) {
    return bindVariable(
      key,
      (value) => `${value}${unit}`,
      (value) => parseFloat(value)
    )
  }

  function setVariable(key, value) {
    variables.value[key] = value
  }

  function readVariable(key) {
    return variables.value[key] || (
      window.getComputedStyle(target.value).getPropertyValue(key)?.trim()
    );
  }

  function clearVariable(key) {
    delete variables.value[key]
  }

  function applyPreset(preset) {
    variables.value = { ...preset.variables }
  }

  function clearStore() {
    variables.value = { ...defaultPreset.variables }
  }

  // Snapshot keys so removing overrides also restores the stylesheet defaults.
  // Immediate, so a first visit applies the default preset too.
  watch(() => ({ ...variables.value }), (next, previous = {}) => {
    if (typeof window === 'undefined') return
    const style = target.value.style
    for (const key of Object.keys(previous)) {
      if (!(key in next)) style.removeProperty(key)
    }
    for (const [key, value] of Object.entries(next)) {
      if (previous[key] !== value) style.setProperty(key, value)
    }
  }, { immediate: true })

  return {
    variables,
    bindVariable,
    bindVariableFloat,
    setVariable,
    readVariable,
    clearVariable,
    applyPreset,
    clearStore,
  }
}, {
  persist: true
})
