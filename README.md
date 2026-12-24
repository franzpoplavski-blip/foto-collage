# Foto-Collage

🌐 **Deutsch** · [English](README.en.md)

Einfacher Collagen-Generator, der komplett im Browser läuft. Die Fotos verlassen nie das Gerät.

**App öffnen:** https://franzpoplavski-blip.github.io/foto-collage/

## Benutzen

1. **Fotos** antippen und Bilder auswählen (oder auf die Seite ziehen). Sie werden nach der gewählten **Vorlage** angeordnet.
2. Danach ist alles frei veränderbar:
   - Ziehen verschiebt das Foto, die Ecken vergrößern es, der Kreis oben dreht es (Touch: mit zwei Fingern zoomen und drehen).
   - Die Punkte an den Seiten ändern den Bildrahmen.
   - **Ausschnitt** (oder Foto doppelt antippen) zum Zuschneiden:
     - Kanten und Ecken ziehen schneidet zu. Das Foto bleibt dabei stehen, und die Kanten stoppen am Bildrand. Die ganze Kante ist greifbar, nicht nur ein Punkt.
     - Mit einem Finger verschiebt man das Foto im Rahmen, mit zwei Fingern zoomt man es.
     - **✓ Fertig** beendet das Zuschneiden.
   - **Rand**: kein, weißer oder schwarzer Rand, jeweils mit leichtem Schatten. Ein selbst gewählter Rand bleibt auch beim Neu-Anordnen erhalten.
   - **Text** fügt einen Titel hinzu; doppelt antippen zum Bearbeiten.
3. **Ansicht zoomen**, um bei vielen Fotos genauer zu arbeiten:
   - Mit den Knöpfen **− / + unten rechts**. Ein Tipp auf die Prozentzahl zeigt wieder die ganze Seite.
   - **iPad/Handy:** Zwei Finger auf dem Hintergrund oder auf einem *nicht ausgewählten* Foto zoomen die Ansicht. Ein Finger auf freier Fläche verschiebt sie. Zwei Finger auf dem *ausgewählten* Foto verändern dagegen das Foto.
   - **PC:** Strg + Mausrad (oder Touchpad-Geste) zoomt; das Mausrad allein oder Ziehen auf freier Fläche verschiebt die Ansicht.
4. **Als Bild (PNG)**, **Als PDF** oder **Drucken**. Der Export erfolgt mit 300 dpi im gewählten Papierformat.

Tastatur: Entf löscht, Pfeiltasten verschieben (mit Umschalt in größeren Schritten), Strg+Z macht rückgängig, Esc beendet das Zuschneiden bzw. hebt die Auswahl auf, + / − zoomen, 0 zeigt die ganze Seite.

## Sprachen

Die App gibt es in 21 Sprachen:
- Englisch, Mandarin (vereinfacht und traditionell), Hindi, Spanisch, Arabisch, Französisch, Bengalisch
- Portugiesisch, Indonesisch, Urdu, Russisch, Deutsch, Japanisch, Nigerianisches Pidgin
- Marathi, Telugu, Türkisch, Tamil, Kantonesisch (traditionell), Vietnamesisch

Die Sprache richtet sich automatisch nach der Gerätesprache. Oben über 🌐 lässt sie sich umstellen; die Wahl wird gemerkt. Arabisch und Urdu werden von rechts nach links dargestellt.

Außer Deutsch und Englisch wurden die Übersetzungen nicht von Muttersprachlern geprüft. Hinweise auf Fehler sind willkommen.

## Auf Geräte bringen

Auf allen Geräten https://franzpoplavski-blip.github.io/foto-collage/ im Browser öffnen. Wer die App installiert, kann sie auch offline benutzen:

- **Windows, Linux, Android:** im Menü von Chrome oder Edge *App installieren* bzw. *Zum Startbildschirm hinzufügen* wählen.
- **iPhone/iPad:** in Safari über *Teilen → Zum Home-Bildschirm* hinzufügen.
  Drucken: **Drucken → Jetzt drucken** öffnet den AirPrint-Dialog. Alternativ das PDF über **Teilen … → Drucken** ausgeben.

Nach einem Update die App einmal ganz schließen und neu öffnen.

Am PC geht es auch ohne Internet und Installation: den ganzen Ordner herunterladen und `index.html` doppelt anklicken.

## Dateien

- `index.html`, `css/`, `js/`: die App
- `lang/`: die Texte, eine Datei pro Sprache
- `manifest.webmanifest`, `sw.js`, `icons/`: nur für die installierbare Version (PWA)
- `tests/`: automatische Tests (siehe unten)
- `docs/plan.md`: offene Punkte
- `AGENTS.md`: technische Notizen für die Weiterentwicklung mit KI-Agenten (`CLAUDE.md` verweist darauf)

Quellcode: https://github.com/franzpoplavski-blip/foto-collage

Nach Änderungen an den Dateien die Versionsnummer `CACHE` in `sw.js` erhöhen, damit installierte Apps das Update bekommen.

## Tests

Automatische Browser-Tests (in Edge ohne sichtbares Fenster, nur PowerShell nötig):

```
powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only zoom -Screenshots
```

Jede Datei `tests\*.test.js` wird in eine Kopie von `index.html` eingesetzt. Sie meldet Zeilen mit `PASS …` oder `FAIL …`, und das Skript endet bei Fehlern mit Exitcode 1. Echte Touch-Gesten und AirPrint lassen sich nur auf dem Gerät prüfen.

## Bekannte Grenzen

- HEIC-Fotos kann nur Safari lesen (beim Auswählen auf iPhone/iPad werden sie automatisch umgewandelt). Auf Windows und Android vorher als JPG speichern.
- Randlos drucken und die genaue Papiergröße hängen vom Drucker und vom Druckdialog ab.
- Nichts wird gespeichert: Ein Neuladen der Seite beginnt eine neue Collage.
