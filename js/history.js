'use strict';

// ---------------------------------------------------------------------------
// Undo. Snapshots copy the items shallowly and share their images (preview, src), so objectURLs of photos are never revoked.
// ---------------------------------------------------------------------------
const undoStack = [];
let openChange = null;

function snapshot() {
  return {
    items: state.items.map(it => ({ ...it })),
    format: state.format, landscape: state.landscape, bg: state.bg,
    gap: state.gap, template: state.template, layoutDirty: state.layoutDirty,
  };
}
function fingerprint(s) {
  return [s.format, s.landscape, s.bg, s.gap, s.template].join() + '|' + s.items.map(it =>
    [it.id, it.x, it.y, it.w, it.h, it.rot, it.cx, it.cy, it.zoom, it.border, it.borderColor,
     it.size, it.text, it.color, it.font, it.bold].join()).join('|');
}
function beginChange() { if (!openChange) openChange = snapshot(); }
function endChange() {
  if (!openChange) return;
  if (fingerprint(openChange) !== fingerprint(snapshot())) {
    undoStack.push(openChange);
    if (undoStack.length > 60) undoStack.shift();
  }
  openChange = null;
  updateUI();
}
function commit(fn) { beginChange(); fn(); endChange(); requestDraw(); }

function undo() {
  endChange();
  const s = undoStack.pop();
  if (!s) return;
  const selId = state.selected && state.selected.id;
  state.items = s.items.map(it => ({ ...it }));
  Object.assign(state, { format: s.format, landscape: s.landscape, bg: s.bg, gap: s.gap,
                         template: s.template, layoutDirty: s.layoutDirty });
  state.selected = state.items.find(it => it.id === selId) || null;
  if (!state.selected) state.cropMode = false;
  updateUI();
  requestDraw();
}
