# Foto-Collage

Einfacher Collagen-Generator, der komplett im Browser läuft. Die Fotos verlassen nie das Gerät.

## Benutzen

1. **Fotos** antippen und Bilder auswählen (oder auf die Seite ziehen). Sie werden nach der gewählten **Vorlage** angeordnet.
2. Danach ist alles frei veränderbar:
   - Ziehen verschiebt das Foto, die Ecken vergrößern es, der Kreis oben dreht es (Touch: mit zwei Fingern zoomen und drehen).
   - Die Punkte an den Seiten ändern den Bildrahmen.
   - **Ausschnitt** (oder Foto doppelt antippen): Das Foto im Rahmen verschieben und zoomen.
   - **Text** fügt einen Titel hinzu; doppelt antippen zum Bearbeiten.
3. **Ansicht zoomen**, um bei vielen Fotos genauer zu arbeiten:
   - Mit den Knöpfen **− / + unten rechts**. Ein Tipp auf die Prozentzahl zeigt wieder die ganze Seite.
   - **iPad/Handy:** Zwei Finger auf dem Hintergrund oder auf einem *nicht ausgewählten* Foto zoomen die Ansicht. Ein Finger auf freier Fläche verschiebt sie. Zwei Finger auf dem *ausgewählten* Foto verändern dagegen das Foto.
   - **PC:** Strg + Mausrad (oder Touchpad-Geste) zoomt; das Mausrad allein oder Ziehen auf freier Fläche verschiebt die Ansicht.
4. **Als Bild (PNG)**, **Als PDF** oder **Drucken**. Der Export erfolgt mit 300 dpi im gewählten Papierformat.

Tastatur: Entf löscht, Pfeiltasten verschieben (mit Umschalt in größeren Schritten), Strg+Z macht rückgängig, Esc hebt die Auswahl auf, + / − zoomen, 0 zeigt die ganze Seite.

## Auf Geräte bringen

- **Windows, Linux, Android:** `index.html` per Doppelklick bzw. in der Dateien-App öffnen. Es wird nur diese eine Datei gebraucht.
- **iPhone/iPad:** iOS führt lokale HTML-Dateien nicht aus. Den Ordner deshalb einmal über https bereitstellen (z. B. GitHub Pages), die Adresse in Safari öffnen und über *Teilen → Zum Home-Bildschirm* hinzufügen. Danach läuft die App auch offline.
  Drucken: **Drucken → Jetzt drucken** öffnet den AirPrint-Dialog. Alternativ das PDF über **Teilen … → Drucken** ausgeben.

## Dateien

- `index.html`: die komplette App (HTML, CSS und JavaScript in einer Datei)
- `manifest.webmanifest`, `sw.js`, `icons/`: nur für die installierbare Version (PWA)

Nach Änderungen an den Dateien die Versionsnummer `CACHE` in `sw.js` erhöhen, damit installierte Apps das Update bekommen.

## Bekannte Grenzen

- HEIC-Fotos kann nur Safari lesen (beim Auswählen auf iPhone/iPad werden sie automatisch umgewandelt). Auf Windows und Android vorher als JPG speichern.
- Randlos drucken und die genaue Papiergröße hängen vom Drucker und vom Druckdialog ab.
- Nichts wird gespeichert: Ein Neuladen der Seite beginnt eine neue Collage.
