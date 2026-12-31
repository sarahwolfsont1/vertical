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
- Setup for Print-to-PDF, 12"x18" page size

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
come from `CalendarStyle.module.css`. Original uses those defaults.

The browser remembers the current design. The picker shows Custom if the
overrides differ from every preset. Choosing another preset replaces those edits.
Events, dates, time format, multi-day display mode, and wall preview settings
are separate from the preset.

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
