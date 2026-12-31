# VertiCal Calendar

calendar app for building printable, oversized tabloid sized monthly calendars,
with iCal import and lots of customization of themes/styles.

pronounced `verti-cal`

![demo screenshot, feb 2025](./docs/vertical-screenshot.png)

## Core Features

- Month/year calendar view
- Local & ICS calendar support
- Deep style customization:
  - Fonts, colors, borders
  - Background patterns
  - Grid layout
- Export PDF (or print with Cmd/Ctrl-P) at 12"x18" page size

## Stack

- Vue 3
- Vite
- Tailwind CSS
- Radix Vue components + shadcn/ui styles
- Pinia stores
- ICAL.js
- Fastify SSR

## Structure

```
.
├── api/
├── app/
│   ├── components/
│   │   ├── app/     # app-specific
│   │   └── ui/      # shadcn/generic UI
│   ├── lib/         # utils
│   ├── pages/
│   └── stores/      # pinia stores
├── server.js        # fastify
└── vite.config.js
```

## Stores

- `calendarStore`: events & view state
- `cssVariableStore`: theme vars
- `settingsStore`: user prefs

## Dev Quick Start

```bash
npm i
npm run dev
```

The server uses a bundled list of open-source families from [Google Fonts metadata](https://fonts.google.com/metadata/fonts). Optionally set `GOOGLE_API_KEY` in `.env` for a live catalog. Google Fonts are enabled by default; users can turn them off in the font editor.

### PDF download

The **PDF** button renders the page on the server with headless Chromium.
Install Chromium so `chromium` is on your `PATH`, or set `CHROME_PATH` in `.env`
to its executable, then restart the server. The Docker image installs it.

## Build

```bash
npm run build
```

## Props

Background patterns from:
- [css-pattern.com](https://css-pattern.com/)
- [magicpattern.design](https://www.magicpattern.design/tools/css-backgrounds)

UI components based on [shadcn/ui](https://ui.shadcn.com/) + [Radix Vue](https://www.radix-vue.com/)

## License

[MIT License](./LICENSE)

Copyright Jonathan Raphaelson, 2025

## Author a style preset

Use **Design → Style presets** to choose a starting point. Adjust the calendar
in the editor, then run this in the browser's developer console to get a preset
entry (Chrome and Firefox DevTools):

```js
copy(JSON.stringify({
  name: 'My new style',
  variables: JSON.parse(localStorage.getItem('cssVariablesStore')).variables,
}, null, 2))
```

Paste the entry into the `stylePresets` array in
`app/components/app/calendar/stylePresets.js` with a unique name and a trailing
comma. Reload to try it. Each preset replaces all CSS overrides. Omitted values
come from `CalendarStyle.module.css`. New visitors and Reset Theme get
`defaultPreset` (Pixel Pop).

The browser remembers the current design. The picker shows Custom if the
overrides differ from every preset. Choosing another preset replaces those edits.
Events, dates, time format, multi-day display mode, and wall preview settings
are separate from the preset.

## Preset thumbnails

Each preset's picker thumbnail is drawn from its own variables, so a new
preset gets one automatically. The design is "double ghost": two outlined
copies of the numeral `2` in the day-number typeface, offset like a
misregistered print.

- **Tile:** 4:3, the preset's page colour or pattern. Sizes use container
  units (`cqw`), so the design scales with the tile.
- **First outline:** day-number font, weight, and style at `130cqw`,
  positioned `left: -10cqw; bottom: -46cqw` so it's cropped by the bottom and
  left edges. Transparent fill with a `0.9cqw` stroke in the day-number colour.
- **Second outline:** the same glyph at `left: 14cqw; bottom: -52cqw`, stroked
  in the accent.
- **Accent:** the first of year, weekday, month, and highlighted-event colours
  that is at least 120 apart (RGB distance) from the day-number colour, so the
  outlines never blur together. Pixel Pop's year pink is too close to its day
  pink, so it uses weekday orange. Non-hex colours fall back to the year colour.
- **Fonts:** the picker loads only the `2` glyph for each preset's Google font,
  so thumbnails show the real typeface before the preset is chosen.

The rule lives in `app/components/app/calendar/presetThumbnail.js` and the
drawing in `app/components/app/sidebar/StylePresets.vue`. To change the look,
edit those two files and update this section. `tests/preset-thumbnail.test.js`
checks the accent choice.

## Fly builds

The Docker build uses `docker/fastify-vite.tar.gz` because source uploads can
omit Git submodules. It contains the two local npm packages and their license.
When updating the Fastify submodule, regenerate the snapshot from its pinned
revision and commit both changes together.

```sh
git -C vendor/fastify-vite archive HEAD LICENSE packages/fastify-vite packages/fastify-vue | gzip -n > docker/fastify-vite.tar.gz
```

To verify the snapshot, compare these two commit IDs.

```sh
git rev-parse :vendor/fastify-vite
gzip -dc docker/fastify-vite.tar.gz | { git get-tar-commit-id; cat >/dev/null; }
```
