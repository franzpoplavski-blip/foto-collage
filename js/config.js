'use strict';

// ---------------------------------------------------------------------------
// Basic settings, state and small helpers.
// The whole model is in mm on the page, the origin is top left.
//
// Image item: { type: 'image', id, order, src (objectURL of the original), iw, ih, preview (canvas), x, y (centre), w, h (frame), rot (rad),
//   cx, cy (crop offset -1..1), zoom (>= 1), border (mm), borderColor, borderUser (chosen by the user, so applyTemplate keeps it) }
// Text item: { type: 'text', id, text, font (key of FONTS), bold, color, size (mm, line height / 1.2), x, y, w, h, rot }
//   w and h come from syncText(): call it after every change of text, font or size.
// ---------------------------------------------------------------------------
const FORMATS = {
  '10x15': [100, 150],
  '13x18': [130, 180],
  'A4':    [210, 297],
  '15x15': [150, 150],
};
const FONTS = {
  serif: { css: 'Georgia, "Times New Roman", serif' },          // names: t('font_' + key)
  sans:  { css: '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif' },
  hand:  { css: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive' },
  mono:  { css: '"Courier New", Courier, monospace' },
};
const EXPORT_DPI = 300;
const PREVIEW_MAX = 1400;          // longest side of the working copy of a photo (saves memory)
const MAX_EXPORT_AREA = 16e6;      // iOS allows at most about 16.7 megapixels per canvas
const MIN_SIZE = 5;                // smallest photo size in mm

const state = {
  format: 'A4', landscape: false, bg: '#ffffff', gap: 3, template: 'raster',
  items: [],            // the order is the z-order (last = on top)
  selected: null,
  layoutDirty: false,   // true once the user has changed photos by hand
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
