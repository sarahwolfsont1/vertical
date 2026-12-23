// Each preset starts from CalendarStyle.module.css. See README for authoring.
export const stylePresets = [
  { name: 'Original', variables: {} },
  {
    name: 'Letterpress',
    variables: {
      '--calendar_page_background-pattern': 'solid',
      '--calendar_page_background-color-a': '#faf5e9',
      '--calendar_page_color': '#302c27',
      '--calendar_month_font-family': 'serif',
      '--calendar_month_font-size': '40pt',
      '--calendar_month_color': '#903822',
      '--calendar_year_color': '#903822',
      '--calendar_daygrid_border-color': '#b9ab94',
      '--calendar_daygrid_border-radius': '0pt',
      '--calendar_daygrid_border-width': '1pt',
      '--calendar_row_background-color': '#fffdf7',
      '--calendar_row-weekend_background-color': '#f3e6ce',
      '--calendar_day-of-week_color': '#665643',
      '--calendar_content_font-family': 'serif',
      '--calendar_content-highlight_color': '#903822',
      '--calendar_content-highlight_font-weight': 'bold',
    },
  },
  {
    name: 'Evergreen',
    variables: {
      '--calendar_page_background-pattern': 'circles',
      '--calendar_page_background-size': '24pt',
      '--calendar_page_background-color-a': '#153e37',
      '--calendar_page_background-color-b': '#1c4940',
      '--calendar_page_background-color-c': '#255449',
      '--calendar_page_color': '#163f37',
      '--calendar_month_font-weight': 'bold',
      '--calendar_month_color': '#fffdf2',
      '--calendar_year_color': '#d1ebbc',
      '--calendar_daygrid_border-color': '#153e37',
      '--calendar_daygrid_border-radius': '6pt',
      '--calendar_daygrid_border-width': '3pt',
      '--calendar_row_background-color': '#fcfff8',
      '--calendar_row-weekend_background-color': '#daeccf',
      '--calendar_day-of-week_color': '#395e4e',
      '--calendar_content-highlight_color': '#902d41',
      '--calendar_content-highlight_font-weight': 'bold',
    },
  },
]

export function matchingPreset(variables) {
  return stylePresets.find(preset =>
    Object.keys(variables).length === Object.keys(preset.variables).length &&
    Object.entries(preset.variables).every(([key, value]) => variables[key] === value)
  )
}
