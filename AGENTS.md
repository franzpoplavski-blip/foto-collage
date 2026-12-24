# AGENTS.md: photo collage

A simple photo collage generator that runs entirely in the browser. It is for family and friends, so it must work without explanation.

- Repository: https://github.com/franzpoplavski-blip/foto-collage (**public**)
- App: https://franzpoplavski-blip.github.io/foto-collage/ (GitHub Pages, serves `main` at `/`). The user only sends this link to others.
- Open points: `docs/plan.md`

## Fixed constraints (from the user)

- Photos never leave the device: no upload, no backend, no tracking. **No saving**: a collage is made once.
- **No dependencies, no build step, no CDN.** Node and Python are fine for tests or tools, never for the app.
- Runs on Windows, Linux, Android and iOS. On GitHub Pages it is an installable app (PWA) that also works offline.
  It must also start with a double-click on `index.html` (`file://`) in the project folder, so no ES modules, no `fetch` of own files.
- Core feature: arrange photos freely (move, scale, rotate, crop within the frame). Extras: starter templates and text. Typically 6–15 photos.
- Formats: 10×15, 13×18, A4, square 15×15 (portrait or landscape). Output: PNG and PDF at 300 dpi, printing via the browser print dialog (AirPrint on iPad/iPhone).
- Mouse and touch are equally important. Bars scroll sideways at ≤760 px instead of wrapping.

## Files

- `index.html`: the HTML, and the order in which the scripts load. `css/app.css`: all styles.
- `lang/<code>.js`: the texts of one language each.
- `js/`: the app, loaded in this order. Each file starts with a comment on how it works; read it before you change the file.
  - `i18n.js` (language tables, `t()`), then the files in `lang/`
  - `config.js` (settings, `state`, the data model of the items), `drawing.js` (view and drawing), `history.js` (undo), `templates.js` (layouts)
  - `gestures.js` (selection, pointer, wheel), `photos.js` (loading), `export.js` (PNG, PDF, print), `ui.js` (bars, buttons, keyboard), `start.js` (applies the language, starts)
- `sw.js`: service worker with the list of all offline files. `manifest.webmanifest`, `icons/`: for the installable app.
- `README.md`: user guide in German; `README.en.md`: the same in English. Keep them in step.

## Rules

- **New file in `js/` or `lang/`:** add it to `index.html` and to `ASSETS` in `sw.js`. The test `offline` compares both lists.
- All scripts share one global scope. A name on the top level may exist only once, also not as a property of `window`.
  Code that runs while loading may only use files that are loaded before.
- **No UI text may be hard-coded.** In the HTML use `data-i18n`, `data-i18n-title`, `-placeholder`, `-aria` and `-alt`, in JS `t(key, {param})`.
  Add a new text to **all 21** languages. The test `sprachen` checks keys and placeholders.
- Don't name a local variable `t` where you need the function: it shadows it and gives a TDZ error.
- On iOS, **never call share or print directly after async work**; they need a fresh tap.
- `#ctxBar` keeps its fixed height of 57 px and never wraps, or the canvas changes its size and breaks two-finger gestures. The test `leiste` checks it.
- `#topBar` hides labels in steps (`fitTopBar()` in `ui.js`) to save rows. A new control there must still fit into one row at 1280 px in every language.
  The test `topbar` checks it.
- Export: load the original images one after another, and stay within `MAX_EXPORT_AREA`. Both are limits of iPads.
- `window.CollageApp` exposes internals for the tests; keep it.
- The version `CACHE` in `sw.js` goes up with every release, see "Release". Never refresh single files in the service worker, that mixes versions.

## Testing

**Run after every change:** `powershell -NoProfile -ExecutionPolicy Bypass -File tests\run-tests.ps1` (optionally `-Only <name>` and `-Screenshots`).
Exit code 1 on failures. It needs Edge or Chrome, no Node or Python. Never start two runs at the same time, they use the same ports.

- Add new features as a new `tests/*.test.js`: plain JS that uses `window.CollageApp` and writes `PASS …`, `FAIL …` or `ERROR …` lines into `<pre id="testout">`.
  Pin the language with `setLanguage('de')` if the test checks texts.
- The runner puts each test into a copy of `index.html` in `%TEMP%\foto-collage-tests\`. Screenshots go there too.
- Save the runner as **UTF-8 with BOM**, or Windows PowerShell 5.1 shows the umlauts wrong.
- For a phone view, use `Emulation.setDeviceMetricsOverride` (390×800, mobile); the width of `#app` alone doesn't trigger the media query.
- Simulate pointers with `new PointerEvent(...)`.
- Real touch gestures, AirPrint and the installation on iOS can only be tested by the user on the iPad or iPhone. The user confirmed crop mode and AirPrint on 2026-12-24.

## Release

Use the skill `foto-collage-release`. If your tool does not load it on its own, read `.claude/skills/foto-collage-release/SKILL.md` and follow it.
