// Preset thumbnails ("double ghost"): two outlined copies of one numeral in
// the day-number typeface, offset like a misregistered print. The first is in
// the day-number colour, the second in an accent picked from the preset.
// See README, "Preset thumbnails".

export const thumbnailNumeral = '2'

// Roles tried in order for the accent. The first that is clearly different
// from the day-number colour wins, so the two outlines never blur together.
const accentRoles = [
  '--calendar_year_color',
  '--calendar_day-of-week_color',
  '--calendar_month_color',
  '--calendar_content-highlight_color',
]
const minimumDistance = 120

function rgb(value) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value?.trim() ?? '')?.[1]
  if (!hex) return null
  const full = hex.length === 3 ? [...hex].map(c => c + c).join('') : hex
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16))
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

// A CSS colour for the second outline. Colours that aren't plain hex (var(),
// inherit) can't be compared, so the year colour is the fallback.
export function thumbnailAccent(variables) {
  const day = rgb(variables['--calendar_day-of-month_color'])
  if (day) {
    for (const role of accentRoles) {
      const color = rgb(variables[role])
      if (color && distance(color, day) >= minimumDistance) return variables[role]
    }
  }
  return 'var(--calendar_year_color)'
}
