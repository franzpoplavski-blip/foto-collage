# Photo Collage

🌐 [Deutsch](README.md) · **English**

A simple collage maker that runs entirely in the browser. Your photos never leave your device.

**Open the app:** https://franzpoplavski-blip.github.io/foto-collage/

## How to use

1. Tap **Photos** and choose your pictures (or drag them onto the page). They are arranged according to the chosen **Layout**.
2. After that, everything can be changed freely:
   - Drag to move a photo, use the corners to resize it and the circle on top to rotate it (touch: zoom and rotate with two fingers).
   - The dots on the sides change the photo frame.
   - **Crop** (or double-tap a photo) to trim it:
     - Dragging edges and corners crops the photo. The photo stays in place, and the edges stop at the edge of the picture. The whole edge can be grabbed, not just a dot.
     - One finger moves the photo inside its frame, two fingers zoom it.
     - **✓ Done** ends cropping.
   - **Border**: no border, a white border or a black border, each with a light shadow. A border you choose yourself is kept when the photos are rearranged.
   - **Text** adds a title; double-tap it to edit.
3. **Zoom the view** to work more precisely when there are many photos:
   - Use the **− / + buttons at the bottom right**. Tapping the percentage shows the whole page again.
   - **iPad/phone:** two fingers on the background or on a photo that is *not selected* zoom the view. One finger on an empty area moves it. Two fingers on the *selected* photo change the photo instead.
   - **PC:** Ctrl + mouse wheel (or a touchpad gesture) zooms; the mouse wheel alone, or dragging on an empty area, moves the view.
4. **As image (PNG)**, **As PDF** or **Print**. The export is made at 300 dpi in the chosen paper size.

Keyboard: Del deletes, the arrow keys move (with Shift in larger steps), Ctrl+Z undoes, Esc ends cropping or clears the selection, + / − zoom, 0 shows the whole page.

## Languages

The app is available in 21 languages:
- English, Mandarin (Simplified and Traditional), Hindi, Spanish, Arabic, French, Bengali
- Portuguese, Indonesian, Urdu, Russian, German, Japanese, Nigerian Pidgin
- Marathi, Telugu, Turkish, Tamil, Cantonese (Traditional), Vietnamese

The language follows the device language automatically. It can be changed with 🌐 at the top, and the choice is remembered. Arabic and Urdu are shown right to left.

Apart from German and English, the translations have not been checked by native speakers. Corrections are welcome.

## Getting it onto your devices

Open https://franzpoplavski-blip.github.io/foto-collage/ in the browser on any device. If you install the app, you can also use it offline:

- **Windows, Linux, Android:** choose *Install app* or *Add to Home screen* in the menu of Chrome or Edge.
- **iPhone/iPad:** add it in Safari with *Share → Add to Home Screen*.
  Printing: **Print → Print now** opens the AirPrint dialog. Alternatively, print the PDF via **Share… → Print**.

After an update, close the app completely once and open it again.

On a PC it also works without internet or installation: download the whole folder and double-click `index.html`.

## Files

- `index.html`, `css/`, `js/`: the app
- `lang/`: the texts, one file per language
- `manifest.webmanifest`, `sw.js`, `icons/`: only for the installable version (PWA)
- `tests/`: automated tests (see below)
- `docs/plan.md`: open points
- `AGENTS.md`: technical notes for further development with AI agents (`CLAUDE.md` points to it)

Source code: https://github.com/franzpoplavski-blip/foto-collage

After changing the files, increase the version number `CACHE` in `sw.js` so that installed apps get the update.

## Tests

Automated browser tests (in Edge without a visible window; only PowerShell is needed):

```
powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only zoom -Screenshots
```

Each `tests\*.test.js` file is inserted into a copy of `index.html`. It reports lines with `PASS …` or `FAIL …`, and the script exits with code 1 on failures. Real touch gestures and AirPrint can only be checked on the device.

## Known limitations

- Only Safari can read HEIC photos (on iPhone/iPad they are converted automatically when you choose them). On Windows and Android, save them as JPG first.
- Borderless printing and the exact paper size depend on the printer and the print dialog.
- Nothing is saved: reloading the page starts a new collage.
