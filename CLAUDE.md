# CLAUDE.md – Foto-Collage

## Links
- **Repository:** https://github.com/franzpoplavski-blip/foto-collage
- **App (GitHub Pages):** https://franzpoplavski-blip.github.io/foto-collage/
- **Change history:** https://github.com/franzpoplavski-blip/foto-collage/commits/main
- **Pages settings:** https://github.com/franzpoplavski-blip/foto-collage/settings/pages
- **Local:** `C:\AI\Projects\FotoCollagePrinter`

A simple photo-collage generator that runs entirely in the browser. It is for family and friends, so it must work without explanation. The UI is available in 20 languages (see "Languages"); the default follows the device language. The user's language is German: reply in German.

## Fixed constraints (from the user interview, 2026-12-20)
- Runs locally in the browser on Windows, Linux, Android and iOS. Photos never leave the device: no upload, no backend, no tracking.
- It ships two ways from the same file:
  - `index.html` alone works by double-click (file://);
  - a PWA on GitHub Pages for iOS, because iOS won't run local HTML.
- **No dependencies, no build step, no CDN.** Everything is inline in `index.html`. The user has installed Node and Python (2026-12-20); they may only be on PATH in a new shell. They are optional, for tests or tools, never as an app dependency.
- Core feature: arrange photos freely (move, scale, rotate, crop within the frame). Extras: starter templates and text. **No saving**: a collage is made once.
- Output: PNG and PDF at 300 dpi; printing via the browser print dialog (AirPrint on iPad/iPhone).
- Formats: 10×15, 13×18, A4, square 15×15 (portrait or landscape). Typically 6–15 photos.
- Mouse and touch are equally important. Bars scroll sideways at ≤760 px instead of wrapping.

## Files
- `index.html`: the whole app (CSS, HTML, one JS IIFE)
- `sw.js`: service worker, cache-first with background refresh. **Bump `CACHE` (`foto-collage-vN`) on every release**, or installed apps keep old files.
- `manifest.webmanifest`, `icons/`: PWA. The PNG icons were generated with PowerShell/System.Drawing to match `icons/icon.svg`.
- `README.md`: user guide in German; `README.en.md`: the same in English. Both link to each other at the top. Keep them in step when one changes.

## Architecture of `index.html` (JS)
- **Languages (i18n):**
  - Dictionary `I18N` at the start of the script: 20 languages, in the order of the user's list, each with the same 82 keys. `LANGS` holds the selection with native names, `RTL_LANGS` = ar, ur.
  - Translate only with `t(key, {param})`. Placeholders are `{size}`, `{msg}` and `{n}`. Missing keys fall back to `en`, then `de`.
  - **No UI text may be hard-coded.** In the HTML use `data-i18n` (textContent), `data-i18n-title`, `-placeholder`, `-aria` and `-alt`. In JS use `t()`. Don't name local variables `t`: they shadow the function and give a TDZ error.
  - `applyLanguage()` sets the texts, `lang`/`dir` on `<html>`, font names (`font_<key>`) and the drop text (`data-drop` → CSS `attr()`), then calls `updateUI()`.
  - `detectLanguage()`: a stored choice (`localStorage['fotoCollage.lang']`) wins, then `navigator.languages`. zh-HK/MO → `yue`, other zh → `zh`, unknown → `en`.
  - Numbers via `fmtNum()` with `Intl` (`INTL_LOCALE`: zh-CN, zh-HK, en-NG).
  - RTL: the whole UI is mirrored; only `#zoomCtl` stays `direction: ltr`. The canvas is unaffected.
  - Except for de/en, the translations were written by Claude without native-speaker review (pcm, mr, te, ta, bn, ur especially). Corrections are welcome.
  - **When adding a new UI text:** add the key to **all 20** languages. The `sprachen` test checks that every language has every key and the same placeholders.
- **Units:** the whole model is in **mm** on the page; the origin is top-left. `pageSize()` returns `{W,H}`.
- **`state`:** `format, landscape, bg, gap, template, items[], selected, layoutDirty, cropMode`. The order of `items` is the z-order (last = on top).
- **Image item:** `{type:'image', id, order, src (objectURL of the original), iw, ih, preview (canvas ≤1400px), x,y (centre), w,h (frame), rot (rad), cx,cy (crop offset −1..1), zoom (≥1), border (mm), borderColor, borderUser}`. The border lies **inside** the frame w×h: the photo fills the inner area `fw×fh` from `coverGeom`, so neighbours can't cover the border. `borderUser` = chosen by the user and kept by `applyTemplate`; otherwise the template decides (only `verstreut` gives a white border).
- **Text item:** `{type:'text', text, font (key of FONTS), bold, color, size (mm = line height/1.2), x,y,w,h,rot}`. `w`/`h` come from `syncText()`. Call it after every text, font or size change.
- **Drawing:** `draw()` renders the preview. Items that stick out past the page edge are drawn faded at 30 %. Then come the crop ghost, snap guides and selection handles in screen px. `drawImageItem(c, it, src, k)`: `k` = canvas px per mm, needed for `shadowBlur`, which ignores the transform.
- **Export:** `renderExport()` renders at 300 dpi, capped at 16 MP (iOS canvas limit). Original images are loaded **one after another** and released again, for iPad memory. `makePdf()` writes a minimal PDF by hand (one page, JPEG as DCTDecode).
- **Export dialog:** after rendering it opens with Save, Share and Print now (keys `save`, `share`, `print_now`). On iOS, share and print need a fresh user gesture, so **never call them directly after async work**.
- **Templates:** `TEMPLATES.{raster,gross,mosaik,verstreut}(imgs, rect, gap, avgAspect)` return cells in mm. `applyTemplate()` lays out all images in `order` order and resets crop, zoom and rotation.
- **`layoutDirty`:** set once the user changes an image by hand. While it is false, adding or deleting photos and changing format or gap re-apply the template; after that the manual layout is kept, and format changes scale proportionally.
- **Interaction:** Tapping a handle without dragging selects the item underneath (handles stick out over neighbours). Pointer Events in `startSingle/updateSingle/startPinch/updatePinch/endPointer`. Gesture kinds: `move, scale (corners, uniform), resize (edges, opposite edge fixed), rotate, crop, pinch, tapEmpty, pan, viewPinch`. Snapping is in `applySnap()`; angles snap to 90° within 3.5°.
- **View zoom (editing only, not in the export):** `view.fit` (whole page) × `view.zoom` (1…`MAX_ZOOM`=5) = `view.s`; `view.panX/panY` in px. `layoutView()` clamps pan so the page never leaves the view, and at zoom 1 pan is always 0. Use `zoomAt(pagePt, screenPt, z)`, `zoomBy(f, screenPt?)` and `resetZoom()`.
  - Two fingers: on the **selected** item they change the item (`pinch`); otherwise they zoom the view (`viewPinch`). `startPinch()` then rolls back an accidental first-finger `move`, including selection and `layoutDirty`.
  - One finger or the mouse on empty space pans the view when zoomed in (`tapEmpty` → `pan`).
  - Ctrl+wheel zooms; the wheel without a selection pans.
  - Format changes reset the zoom. Safari `gesturestart` is suppressed on the stage.
  - `#ctxBar` stays visible as soon as there are items (it shows a hint text when nothing is selected), with a **fixed height of 57 px and no wrapping** (it scrolls sideways and the hint ellipsizes). Otherwise the canvas would change size on the first touch and break two-finger gestures. A test checks this at several widths.
- **Edge handles and cropping (`resizeFrame`):** edges move the frame while the photo stays in place on the page (same size and position); `zoom`, `cx` and `cy` are recalculated. Only when the frame grows past the photo is the photo enlarged as little as necessary.
- **Crop mode** (`state.cropMode`; button `#btnCrop` with `#cropIco` ✂/✓ and `#cropLbl` = `t('crop')`/`t('crop_done')`; or double-tap; Esc leaves it):
  - No normal handles and no rotate handle. Instead `hitCropEdge()` makes a band along every edge and corner grabbable (touch 30 px, mouse 14 px; inside at most 30 % of the frame), and there corners crop as well, never scale.
  - Edges stop at the image edge (`g.crop`).
  - One finger on the photo, including the faded part outside the frame, moves it (`crop`).
  - Pinch zooms around the midpoint of the fingers.
  - Drawn by `drawCropFrame()`: corner brackets, edge bars and thirds lines.
- **Undo:** `beginChange()` / `endChange()` (or `commit(fn)`) snapshot `items` shallowly. The image objects (`preview`, `src`) are shared, so objectURLs are never revoked.
- **HEIC:** there is no decoder. Safari reads HEIC, and iOS converts on selection. Elsewhere a toast appears.
- `window.CollageApp` exposes internals for tests; keep it.

## Testing (headless Edge, works without Node/Python)
**Run after every change:** `powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1` (optionally `-Only <name>` and `-Screenshots`). Exit code 1 on failures. Screenshots and generated pages go to `%TEMP%\foto-collage-tests\`.
- Suites in `tests/*.test.js` (87 checks): `basis` (17), `zoom` (15), `rand` (9), `ausschnitt` (12), `leiste` (4: the canvas doesn't jump when the selection changes), `sprachen` (30: completeness, switching, RTL, detection). The other suites pin the language to German with `setLanguage('de')`. Add new features as a new `*.test.js` file.
- How the suites work:
  - Each file is plain JS (no `<script>` tag); the runner inserts it into a copy of `index.html` before `</body>`.
  - The test generates test photos as canvas blobs, uses `window.CollageApp`, and finally writes `PASS …` / `FAIL …` / `ERROR …` lines into `<pre id="testout">`.
  - The runner starts Edge (or Chrome) headless with its own profile and remote debugging, picks the target **by URL** (the first entries are often extension pages), and polls `#testout` via `Runtime.evaluate`.
- The runner script must be saved as **UTF-8 with BOM**, or Windows PowerShell 5.1 shows the umlauts wrong.
- `--dump-dom` alone does **not** wait for async tests. For a phone view, use `Emulation.setDeviceMetricsOverride` (390×800, mobile); `#app.style.width` alone doesn't trigger the media query.
- Pointer interactions can be simulated with `new PointerEvent(...)`. `setPointerCapture` throws on synthetic events and is wrapped in try/catch for that reason.
- Real touch gestures, AirPrint and iOS installation can only be tested by the user on the iPad or iPhone.

## Deployment
- Repo: `franzpoplavski-blip/foto-collage` (**public**). Pages serves from `main` at `/`: https://franzpoplavski-blip.github.io/foto-collage/
- `gh` is at `C:\Program Files\GitHub CLI\gh.exe` (not on PATH in older shells).
- Commits in this repo must use the GitHub noreply email (`…@users.noreply.github.com`), which is set in the local repo config. Never use a different address. Check with `git log -1 --format='%ae'` before pushing.
- Commit and push only when the user asks. Bump `CACHE` in `sw.js` before each release.
- After pushing, check that `gh api repos/franzpoplavski-blip/foto-collage/pages --jq .status` reports `built` and that the URL returns 200.

## Open points / ideas
- On the phone, the top bar has to be swiped sideways; that may not be obvious.
- On desktop the top bar wraps onto two lines at about 1280 px.
- Waiting on iPad feedback about the reworked crop mode and AirPrint (as of 2026-12-20). The user has confirmed on the iPad that zoom and the language switch work.
- At 500 % zoom the working copy (max. 1400 px) can look slightly soft; the export always uses the original.
- zh-TW (Taiwan) currently gets simplified Mandarin (`zh`). A traditional-script variant would be a 21st language.
- The translations still need native-speaker review (see "Languages").
- Git warns "LF will be replaced by CRLF" on commit (`core.autocrlf`); that is harmless and needs no fix.
