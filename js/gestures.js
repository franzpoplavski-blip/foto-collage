'use strict';

// ---------------------------------------------------------------------------
// Selection and pointer gestures.
// Kinds: move, scale (corners, uniform), resize (edges), rotate, crop, pinch (changes the selected item), viewPinch (zooms the view), tapEmpty, pan.
// ---------------------------------------------------------------------------
function setSelected(it) {
  if (state.selected !== it) state.cropMode = false;
  state.selected = it;
  updateUI();
  requestDraw();
}

function hitItem(pg) {
  for (let i = state.items.length - 1; i >= 0; i--) {
    const it = state.items[i];
    const l = pageToLocal(it, pg.x, pg.y);
    const pad = it.type === 'image' ? 0 : Math.max(1.5, 6 / view.s);
    if (Math.abs(l.x) <= it.w / 2 + pad && Math.abs(l.y) <= it.h / 2 + pad) return it;
  }
  return null;
}

function hitHandle(it, p, tol) {
  let best = null, bd = tol;
  for (const h of handles(it)) {
    const s = localToScreen(it, h.lx, h.ly);
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d <= bd) { bd = d; best = h.id; }
  }
  return best;
}

function aabb(it) {
  const c = Math.abs(Math.cos(it.rot)), s = Math.abs(Math.sin(it.rot));
  const w = it.w, h = it.h;
  const hw = (w * c + h * s) / 2, hh = (w * s + h * c) / 2;
  return { x0: it.x - hw, x1: it.x + hw, y0: it.y - hh, y1: it.y + hh, cx: it.x, cy: it.y };
}

function nearestSnap(own, cands, th) {
  let r = null;
  for (const a of own) for (const v of cands) {
    const d = v - a;
    if (Math.abs(d) <= th && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, v };
  }
  return r;
}

function applySnap(it) {
  guides = [];
  const { W, H } = pageSize();
  const th = 7 / view.s, g = state.gap;
  const xs = [0, W / 2, W], ys = [0, H / 2, H];
  if (g > 0) { xs.push(g, W - g); ys.push(g, H - g); }
  for (const o of state.items) {
    if (o === it) continue;
    const b = aabb(o);
    xs.push(b.x0, b.cx, b.x1, b.x1 + g, b.x0 - g);
    ys.push(b.y0, b.cy, b.y1, b.y1 + g, b.y0 - g);
  }
  const b = aabb(it);
  const sx = nearestSnap([b.x0, b.cx, b.x1], xs, th);
  if (sx) { it.x += sx.d; guides.push({ axis: 'x', v: sx.v }); }
  const sy = nearestSnap([b.y0, b.cy, b.y1], ys, th);
  if (sy) { it.y += sy.d; guides.push({ axis: 'y', v: sy.v }); }
}

function snapAngle(a) {
  const q = Math.PI / 2;
  const near = Math.round(a / q) * q;
  return Math.abs(a - near) < (3.5 * Math.PI / 180) ? near : a;
}

function minScale(s) {
  return s.type === 'image' ? MIN_SIZE / Math.min(s.w, s.h) : 2 / s.size;
}
function applyScale(it, s, f) {
  f = Math.max(f, minScale(s));
  if (it.type === 'image') { it.w = s.w * f; it.h = s.h * f; it.border = (s.border || 0) * f; }
  else { it.size = s.size * f; syncText(it); }
}

function markChanged(it) {
  if (it.type === 'image') state.layoutDirty = true;
}

const pointers = new Map();
let gesture = null;
let lastTap = { id: 0, t: 0 };

function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, type: e.pointerType };
}

function startSingle(p) {
  const pg = toPage(p.x, p.y);
  const tol = p.type === 'touch' ? 24 : 12;
  const sel = state.selected;
  if (sel && state.cropMode && sel.type === 'image') {
    // Edges and corners crop, the photo itself (also its faded part) is moved
    const h = hitCropEdge(sel, p, p.type === 'touch' ? 30 : 14);
    if (h) {
      beginChange();
      gesture = { kind: 'resize', handle: h, crop: true, it: sel, start: { ...sel }, p0: pg, s0: p };
      return;
    }
    const l = pageToLocal(sel, pg.x, pg.y), geo = coverGeom(sel);
    if (Math.abs(l.x - geo.offx) <= geo.dw / 2 && Math.abs(l.y - geo.offy) <= geo.dh / 2) {
      beginChange();
      gesture = { kind: 'crop', it: sel, start: { ...sel }, p0: pg, s0: p };
      return;
    }
  } else if (sel) {
    const h = hitHandle(sel, p, tol);
    if (h) {
      beginChange();
      const kind = h === 'rot' ? 'rotate' : h.length === 2 ? 'scale' : 'resize';
      gesture = { kind, handle: h, it: sel, start: { ...sel }, p0: pg, s0: p };
      return;
    }
  }
  const hit = hitItem(pg);
  if (hit) {
    if (hit !== sel) setSelected(hit);
    beginChange();
    gesture = { kind: 'move', it: hit, start: { ...hit }, p0: pg, s0: p, moved: false,
                wasSelected: hit === sel, prevSel: sel };
    return;
  }
  gesture = { kind: 'tapEmpty', s0: p, pan0: { x: view.panX, y: view.panY } };
}

// One finger (or the mouse) on empty space: move the view when zoomed in
function updatePan(p) {
  const g = gesture;
  if (g.kind === 'tapEmpty') {
    if (Math.hypot(p.x - g.s0.x, p.y - g.s0.y) < 4) return;
    g.kind = 'pan';
  }
  if (view.zoom <= 1) return;
  view.panX = g.pan0.x + p.x - g.s0.x;
  view.panY = g.pan0.y + p.y - g.s0.y;
  canvas.style.cursor = 'grabbing';
  requestDraw();
}

function updateSingle(p) {
  const g = gesture, it = g.it, s = g.start, pg = toPage(p.x, p.y);
  if (!it) return;
  if (!g.moved && Math.hypot(p.x - g.s0.x, p.y - g.s0.y) < 4) return;
  g.moved = true;
  switch (g.kind) {
    case 'move':
      it.x = s.x + pg.x - g.p0.x;
      it.y = s.y + pg.y - g.p0.y;
      applySnap(it);
      break;
    case 'scale': {
      const d0 = Math.hypot(g.p0.x - s.x, g.p0.y - s.y);
      const d1 = Math.hypot(pg.x - s.x, pg.y - s.y);
      applyScale(it, s, d1 / Math.max(d0, 1e-6));
      break;
    }
    case 'resize':
      resizeFrame(g, it, s, pg);
      break;
    case 'rotate': {
      const a0 = Math.atan2(g.p0.y - s.y, g.p0.x - s.x);
      const a1 = Math.atan2(pg.y - s.y, pg.x - s.x);
      it.rot = snapAngle(s.rot + a1 - a0);
      break;
    }
    case 'crop': {
      const dx = pg.x - g.p0.x, dy = pg.y - g.p0.y;
      const c = Math.cos(s.rot), sn = Math.sin(s.rot);
      const lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
      const geo = coverGeom(s);
      const rx = (geo.dw - geo.fw) / 2, ry = (geo.dh - geo.fh) / 2;
      it.cx = rx > 0.01 ? clamp(s.cx + lx / rx, -1, 1) : 0;
      it.cy = ry > 0.01 ? clamp(s.cy + ly / ry, -1, 1) : 0;
      break;
    }
  }
  markChanged(it);
  requestDraw();
}

// Moves edges of the frame (g.handle contains n/s/e/w), the opposite edges stay fixed.
// The photo stays in place on the page (same size and position), so it is cropped and not fitted again.
// Only when the frame grows past the photo is the photo enlarged, as little as necessary.
// In crop mode the edges stop at the edge of the photo.
function resizeFrame(g, it, s, pg) {
  const P = pageToLocal(s, pg.x, pg.y), P0 = pageToLocal(s, g.p0.x, g.p0.y);
  const dx = P.x - P0.x, dy = P.y - P0.y, hd = g.handle;
  const b = s.border || 0, min = MIN_SIZE + 2 * b;
  const geo = coverGeom(s);
  const lim = g.crop
    ? { l: geo.offx - geo.dw / 2 - b, r: geo.offx + geo.dw / 2 + b, t: geo.offy - geo.dh / 2 - b, b: geo.offy + geo.dh / 2 + b }
    : { l: -Infinity, r: Infinity, t: -Infinity, b: Infinity };
  let l = -s.w / 2, r = s.w / 2, t = -s.h / 2, bt = s.h / 2;
  if (hd.includes('e')) r = clamp(r + dx, l + min, Math.max(l + min, lim.r));
  if (hd.includes('w')) l = clamp(l + dx, Math.min(r - min, lim.l), r - min);
  if (hd.includes('s')) bt = clamp(bt + dy, t + min, Math.max(t + min, lim.b));
  if (hd.includes('n')) t = clamp(t + dy, Math.min(bt - min, lim.t), bt - min);
  const w = r - l, h = bt - t, cxL = (l + r) / 2, cyL = (t + bt) / 2;
  const c = Math.cos(s.rot), sn = Math.sin(s.rot);
  it.w = w; it.h = h;
  it.x = s.x + cxL * c - cyL * sn;
  it.y = s.y + cxL * sn + cyL * c;
  if (it.type !== 'image') return;
  const fw = Math.max(1, w - 2 * b), fh = Math.max(1, h - 2 * b);
  const k0 = Math.max(fw / s.iw, fh / s.ih);              // scale that just fills the frame
  it.zoom = Math.max(1, (geo.dw / s.iw) / k0);
  const dw = s.iw * k0 * it.zoom, dh = s.ih * k0 * it.zoom;
  const rx = (dw - fw) / 2, ry = (dh - fh) / 2;
  it.cx = rx > 0.01 ? clamp((geo.offx - cxL) / rx, -1, 1) : 0;
  it.cy = ry > 0.01 ? clamp((geo.offy - cyL) / ry, -1, 1) : 0;
}

// Two fingers change the selected item. Anywhere else (background or another photo) they zoom the view.
function startPinch() {
  const g = gesture, sel = state.selected;
  const [a, b] = [...pointers.values()];
  const onSelected = sel && g && (g.kind === 'move' ? g.wasSelected
    : ['scale', 'resize', 'rotate', 'crop'].includes(g.kind));
  if (!onSelected) {
    if (g && g.kind === 'move') {          // undo what the first finger moved by accident
      Object.assign(g.it, g.start);
      if (openChange) state.layoutDirty = openChange.layoutDirty;
      guides = [];
      setSelected(g.prevSel);
    }
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    gesture = { kind: 'viewPinch', d0: Math.hypot(b.x - a.x, b.y - a.y), z0: view.zoom, pg0: toPage(m.x, m.y) };
    return;
  }
  beginChange();
  gesture = {
    kind: 'pinch', it: sel, start: { ...sel },
    d0: Math.hypot(b.x - a.x, b.y - a.y),
    a0: Math.atan2(b.y - a.y, b.x - a.x),
    m0: toPage((a.x + b.x) / 2, (a.y + b.y) / 2),
    crop: state.cropMode && sel.type === 'image',
  };
}

function updatePinch() {
  const [a, b] = [...pointers.values()];
  const g = gesture, it = g.it, s = g.start;
  const f = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(g.d0, 1);
  if (g.crop) {
    // Zoom the photo in its frame; the point between the fingers stays under them
    const geo0 = coverGeom(s);
    it.zoom = clamp(s.zoom * f, 1, Math.max(8, s.zoom));
    const geo1 = coverGeom(it);
    const mid = toPage((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m0 = pageToLocal(s, g.m0.x, g.m0.y), m1 = pageToLocal(s, mid.x, mid.y);
    const ratio = geo1.dw / geo0.dw;
    const ox = m1.x - (m0.x - geo0.offx) * ratio, oy = m1.y - (m0.y - geo0.offy) * ratio;
    const rx = (geo1.dw - geo1.fw) / 2, ry = (geo1.dh - geo1.fh) / 2;
    it.cx = rx > 0.01 ? clamp(ox / rx, -1, 1) : 0;
    it.cy = ry > 0.01 ? clamp(oy / ry, -1, 1) : 0;
  } else {
    const m = toPage((a.x + b.x) / 2, (a.y + b.y) / 2);
    applyScale(it, s, f);
    it.rot = snapAngle(s.rot + Math.atan2(b.y - a.y, b.x - a.x) - g.a0);
    it.x = s.x + m.x - g.m0.x;
    it.y = s.y + m.y - g.m0.y;
  }
  markChanged(it);
  requestDraw();
}

function updateViewPinch() {
  const [a, b] = [...pointers.values()];
  const g = gesture;
  const f = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(g.d0, 1);
  zoomAt(g.pg0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, g.z0 * f);
}

function handleTap(it) {
  const now = Date.now();
  if (lastTap.id === it.id && now - lastTap.t < 400) {
    if (it.type === 'text') { const t = $('inpText'); t.focus(); t.select(); }
    else toggleCrop();
    lastTap = { id: 0, t: 0 };
  } else {
    lastTap = { id: it.id, t: now };
  }
}

canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events of the tests */ }
  pointers.set(e.pointerId, pointerPos(e));
  if (pointers.size === 1) startSingle(pointers.get(e.pointerId));
  else if (pointers.size === 2) startPinch();
});

canvas.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) { if (e.pointerType === 'mouse') hoverCursor(pointerPos(e)); return; }
  pointers.set(e.pointerId, pointerPos(e));
  if (!gesture) return;
  const k = gesture.kind;
  if (pointers.size >= 2) {
    if (k === 'pinch') updatePinch();
    else if (k === 'viewPinch') updateViewPinch();
  } else if (k === 'tapEmpty' || k === 'pan') updatePan(pointers.get(e.pointerId));
  else if (k !== 'pinch' && k !== 'viewPinch') updateSingle(pointers.get(e.pointerId));
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    if (gesture) {
      if (gesture.kind === 'tapEmpty') setSelected(null);
      else if (gesture.kind === 'move' && !gesture.moved) handleTap(gesture.it);
      else if (['scale', 'resize', 'rotate'].includes(gesture.kind) && !gesture.moved && !gesture.crop) {
        // Handle only tapped, not dragged: select the photo underneath (handles stick out over neighbours)
        const s0 = gesture.s0, under = hitItem(toPage(s0.x, s0.y));
        if (under && under !== gesture.it) setSelected(under);
      }
    }
    gesture = null;
    guides = [];
    endChange();
    requestDraw();
  } else if (pointers.size === 1 && gesture && gesture.kind === 'pinch') {
    const p = [...pointers.values()][0];
    gesture = { kind: 'move', it: gesture.it, start: { ...gesture.it }, p0: toPage(p.x, p.y), s0: p, moved: true };
  } else if (pointers.size === 1 && gesture && gesture.kind === 'viewPinch') {
    const p = [...pointers.values()][0];
    gesture = { kind: 'pan', s0: p, pan0: { x: view.panX, y: view.panY } };
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);

const EDGE_CURSOR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' };
function hoverCursor(p) {
  const sel = state.selected;
  if (sel && state.cropMode && sel.type === 'image') {
    const h = hitCropEdge(sel, p, 14);
    canvas.style.cursor = h ? EDGE_CURSOR[h] : 'move';
    return;
  }
  if (sel) {
    const h = hitHandle(sel, p, 10);
    if (h) {
      canvas.style.cursor = { rot: 'grab', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize',
        sw: 'nesw-resize', e: 'ew-resize', w: 'ew-resize', n: 'ns-resize', s: 'ns-resize' }[h];
      return;
    }
  }
  canvas.style.cursor = hitItem(toPage(p.x, p.y)) ? 'move' : 'default';
}

let wheelTimer = 0;
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  // Ctrl/Cmd + wheel and touchpad zoom: zoom the view
  if (e.ctrlKey || e.metaKey) {
    zoomBy(Math.exp(-clamp(e.deltaY, -60, 60) * 0.01), pointerPos(e));
    return;
  }
  const it = state.selected;
  if (!it) {
    if (view.zoom > 1) { view.panX -= e.deltaX; view.panY -= e.deltaY; requestDraw(); }
    return;
  }
  beginChange();
  const f = Math.exp(-e.deltaY * 0.0015);
  if (state.cropMode && it.type === 'image') it.zoom = clamp(it.zoom * f, 1, 8);
  else if (e.shiftKey) it.rot = snapAngle(it.rot + e.deltaY * 0.002);
  else { const s = { ...it }; applyScale(it, s, f); }
  markChanged(it);
  requestDraw();
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(endChange, 350);
}, { passive: false });
