'use strict';

// ---------------------------------------------------------------------------
// Templates: calculate rectangles in mm for the photos in their order.
// applyTemplate() resets crop, zoom and rotation. It runs again on its own until the user changes a photo by hand (state.layoutDirty).
// After that the manual layout is kept, and a new format scales it.
// ---------------------------------------------------------------------------
function gridIn(r, n, gap, aspect) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (r.w - (cols - 1) * gap) / cols, ch = (r.h - (rows - 1) * gap) / rows;
    if (cw <= 0 || ch <= 0) continue;
    const score = Math.abs(Math.log((cw / ch) / aspect)) + (rows * cols - n) * 0.25;
    if (!best || score < best.score) best = { cols, rows, ch, score };
  }
  if (!best) best = { cols: n, rows: 1, ch: r.h };
  const cells = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / best.cols), col = i % best.cols;
    const inRow = row === best.rows - 1 ? n - row * best.cols : best.cols;
    const cw = (r.w - (inRow - 1) * gap) / inRow;   // the last row fills the width
    cells.push({ x: r.x + col * (cw + gap), y: r.y + row * (best.ch + gap), w: cw, h: best.ch });
  }
  return cells;
}

function partition(a, k) {
  const n = a.length, total = a.reduce((s, v) => s + v, 0);
  const groups = [];
  let i = 0, cum = 0;
  for (let g = 0; g < k; g++) {
    const grp = [], goal = total * (g + 1) / k, maxEnd = n - (k - g - 1);
    while (i < maxEnd && (grp.length === 0 || g === k - 1 || cum + a[i] / 2 <= goal)) {
      grp.push(a[i]); cum += a[i]; i++;
    }
    groups.push(grp);
  }
  return groups;
}

function mosaicIn(r, aspects, gap) {
  const n = aspects.length;
  let best = null;
  for (let rows = 1; rows <= n; rows++) {
    const parts = partition(aspects, rows);
    const heights = parts.map(p => (r.w - (p.length - 1) * gap) / p.reduce((s, v) => s + v, 0));
    const total = heights.reduce((s, v) => s + v, 0) + (rows - 1) * gap;
    const score = Math.abs(Math.log(total / r.h));
    if (!best || score < best.score) best = { parts, heights, score };
  }
  const avail = r.h - (best.parts.length - 1) * gap;
  const f = avail / best.heights.reduce((s, v) => s + v, 0);
  const cells = [];
  let y = r.y;
  best.parts.forEach((p, ri) => {
    const h = best.heights[ri] * f, sum = p.reduce((s, v) => s + v, 0);
    const wAvail = r.w - (p.length - 1) * gap;
    let x = r.x;
    for (const a of p) { const w = wAvail * a / sum; cells.push({ x, y, w, h }); x += w + gap; }
    y += h + gap;
  });
  return cells;
}

const TEMPLATES = {
  raster(imgs, r, gap, aspect) { return gridIn(r, imgs.length, gap, aspect); },
  gross(imgs, r, gap, aspect) {
    const n = imgs.length;
    if (n === 1) return [r];
    const portrait = r.h >= r.w, share = n <= 3 ? 0.62 : 0.55;
    if (portrait) {
      const bh = (r.h - gap) * share;
      return [{ x: r.x, y: r.y, w: r.w, h: bh },
              ...gridIn({ x: r.x, y: r.y + bh + gap, w: r.w, h: r.h - bh - gap }, n - 1, gap, aspect)];
    }
    const bw = (r.w - gap) * share;
    return [{ x: r.x, y: r.y, w: bw, h: r.h },
            ...gridIn({ x: r.x + bw + gap, y: r.y, w: r.w - bw - gap, h: r.h }, n - 1, gap, aspect)];
  },
  mosaik(imgs, r, gap) { return mosaicIn(r, imgs.map(i => i.iw / i.ih), gap); },
  verstreut(imgs, r, gap, aspect) {
    const cells = gridIn(r, imgs.length, Math.max(gap, 4), aspect);
    return cells.map(c => {
      const w = c.w * 0.98, h = c.h * 0.98;
      const b = Math.max(1.5, Math.min(w, h) * 0.05);
      const jx = (Math.random() - 0.5) * c.w * 0.08, jy = (Math.random() - 0.5) * c.h * 0.08;
      return { x: c.x + c.w / 2 - w / 2 + jx, y: c.y + c.h / 2 - h / 2 + jy, w, h,
               rot: (Math.random() - 0.5) * 0.24, border: b };
    });
  },
};

function imageItemsOrdered() {
  return state.items.filter(i => i.type === 'image').sort((a, b) => a.order - b.order);
}

function applyTemplate() {
  const imgs = imageItemsOrdered();
  if (!imgs.length) { state.layoutDirty = false; return; }
  const { W, H } = pageSize();
  const m = state.gap;
  const r = { x: m, y: m, w: W - 2 * m, h: H - 2 * m };
  const aspect = imgs.reduce((s, i) => s + i.iw / i.ih, 0) / imgs.length;
  const cells = TEMPLATES[state.template](imgs, r, state.gap, aspect);
  imgs.forEach((it, i) => {
    const c = cells[i];
    Object.assign(it, { x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h,
                        rot: c.rot || 0, cx: 0, cy: 0, zoom: 1 });
    // A border chosen by the user is kept; otherwise "verstreut" brings its white border
    if (it.borderUser) { if (it.border > 0) it.border = defaultBorder(it); }
    else { it.border = c.border || 0; it.borderColor = '#ffffff'; }
  });
  state.items = [...imgs, ...state.items.filter(i => i.type !== 'image')];
  state.layoutDirty = false;
}
