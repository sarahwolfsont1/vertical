import { familyQuery } from './fontWeights';
import { onUnmounted, watchEffect } from 'vue';
import { useState } from '/:hooks.js';
import { useSettingsStore } from '@/stores/settingsStore';
import { useCssVariables } from '@/stores/cssVariableStore';

export function fontStylesheet(family, preview = false) {
  const params = new URLSearchParams({ family, display: 'swap' });
  if (preview) params.set('text', family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?' + params;
  document.head.appendChild(link);
  return link;
}

// Selections outlive the accordion panels, including when restoring a saved theme.
export function useGoogleFonts() {
  const settings = useSettingsStore();
  const theme = useCssVariables();
  const { googleFonts } = useState();
  const catalog = new Map(googleFonts?.map(font => [font.family, font]));
  const links = new Map();

  watchEffect(() => {
    const active = new Set();
    if (settings.allowGoogle) {
      for (const [key, family] of Object.entries(theme.variables)) {
        if (key.endsWith('_font-family') && catalog.has(family)) active.add(family);
      }
    }
    for (const [family, link] of links) {
      if (!active.has(family)) {
        link.remove();
        links.delete(family);
      }
    }
    for (const family of active) {
      if (!links.has(family)) links.set(family, fontStylesheet(familyQuery(catalog.get(family))));
    }
  });
  onUnmounted(() => links.forEach(link => link.remove()));
}
