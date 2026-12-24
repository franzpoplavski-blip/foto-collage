'use strict';

// ---------------------------------------------------------------------------
// Grundeinstellungen
// ---------------------------------------------------------------------------
const FORMATS = {
  '10x15': [100, 150],
  '13x18': [130, 180],
  'A4':    [210, 297],
  '15x15': [150, 150],
};
const FONTS = {
  serif: { css: 'Georgia, "Times New Roman", serif' },          // Namen: t('font_' + key)
  sans:  { css: '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif' },
  hand:  { css: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive' },
  mono:  { css: '"Courier New", Courier, monospace' },
};
const EXPORT_DPI = 300;
const PREVIEW_MAX = 1400;          // Kantenlänge der Arbeitskopie eines Fotos (Speicher sparen)
const MAX_EXPORT_AREA = 16e6;      // iOS erlaubt höchstens ~16,7 Megapixel pro Canvas
const MIN_SIZE = 5;                // kleinste Fotogröße in mm

const state = {
  format: 'A4', landscape: false, bg: '#ffffff', gap: 3, template: 'raster',
  items: [],            // Reihenfolge = Ebenen (letztes Element liegt oben)
  selected: null,
  layoutDirty: false,   // true, sobald Fotos von Hand verändert wurden
  cropMode: false,
};
let nextId = 1, nextOrder = 1;

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function pageSize() {
  const [a, b] = FORMATS[state.format];
  if (a === b) return { W: a, H: b };
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return state.landscape ? { W: hi, H: lo } : { W: lo, H: hi };
}
