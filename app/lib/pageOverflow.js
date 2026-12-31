// How many points the date grid runs past the sheet's bottom margin. Uses
// layout sizes, so zoom and the wall transform don't change the result. Kept
// self-contained: the PDF server passes it to the headless browser as-is.
export function measurePageOverflow(sheet) {
  const grid = sheet?.querySelector('[data-date-grid]')
  if (!grid) return 0
  const top = grid.offsetParent === sheet ? 0 : sheet.offsetTop
  const bottom = grid.offsetTop - top + grid.offsetHeight
  const limit = sheet.clientHeight - parseFloat(getComputedStyle(sheet).paddingBottom)
  const points = (bottom - limit) * 0.75
  return points >= 1 ? Math.round(points) : 0
}
