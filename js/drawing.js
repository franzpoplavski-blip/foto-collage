'use strict';

// ---------------------------------------------------------------------------
// Drawing and view. The view zoom is only for editing and never changes the export.
// draw(): paper, faded parts outside the page, page content, crop ghost, snap guides, handles (in screen px).
// ---------------------------------------------------------------------------
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const wrap = $('stageWrap');
// s = screen px per mm, fit = s for the whole page, zoom = factor on top of it (s = fit * zoom), pan = offset in px
const view = { s: 1, fit: 1, zoom: 1, panX: 0, panY: 0, ox: 0, oy: 0, dpr: 1 };
const MAX_ZOOM = 5;
const measureCtx = document.createElement('canvas').getContext('2d');
let guides = [];

function layoutView() {
  const { W, H } = pageSize();
  const cw = canvas.width / view.dpr, ch = canvas.height / view.dpr;
  const pad = Math.min(cw, ch) < 500 ? 14 : 28;
  view.fit = Math.max(0.01, Math.min((cw - 2 * pad) / W, (ch - 2 * pad) / H));
  view.s = view.fit * view.zoom;
  if (view.zoom <= 1) { view.panX = 0; view.panY = 0; }
  const pw = W * view.s, ph = H * view.s;
  const bx = (cw - pw) / 2, by = (ch - ph) / 2;
  // The page must never be pushed completely out of view
  view.ox = clamp(bx + view.panX, Math.min(bx, cw / 2 - pw), Math.max(bx, cw / 2));
  view.oy = clamp(by + view.panY, Math.min(by, ch / 2 - ph), Math.max(by, ch / 2));
  view.panX = view.ox - bx;
  view.panY = view.oy - by;
}

// Zooms so that the page point pg (mm) is at the screen point sp (px)
function zoomAt(pg, sp, z) {
  layoutView();
  view.zoom = clamp(z, 1, MAX_ZOOM);
  const { W, H } = pageSize();
  const cw = canvas.width / view.dpr, ch = canvas.height / view.dpr;
  const s = view.fit * view.zoom;
  view.panX = (sp.x - pg.x * s) - (cw - W * s) / 2;
  view.panY = (sp.y - pg.y * s) - (ch - H * s) / 2;
  updateZoomUI();
  requestDraw();
}
function zoomBy(f, sp) {
  layoutView();
  const c = sp || { x: canvas.width / view.dpr / 2, y: canvas.height / view.dpr / 2 };
  zoomAt(toPage(c.x, c.y), c, view.zoom * f);
}
function resetZoom() {
  view.zoom = 1; view.panX = 0; view.panY = 0;
  updateZoomUI();
  requestDraw();
}
function updateZoomUI() {
  $('btnZoomFit').textContent = Math.round(view.zoom * 100) + ' %';
  $('btnZoomOut').disabled = view.zoom <= 1.001;
  $('btnZoomIn').disabled = view.zoom >= MAX_ZOOM - 0.001;
}

function resize() {
  const r = wrap.getBoundingClientRect();
  view.dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(r.width * view.dpr));
  canvas.height = Math.max(1, Math.round(r.height * view.dpr));
  draw();
}

const toPage = (x, y) => ({ x: (x - view.ox) / view.s, y: (y - view.oy) / view.s });

function localToPage(it, lx, ly) {
  const c = Math.cos(it.rot), s = Math.sin(it.rot);
  return { x: it.x + lx * c - ly * s, y: it.y + lx * s + ly * c };
}
function localToScreen(it, lx, ly) {
  const p = localToPage(it, lx, ly);
  return { x: view.ox + p.x * view.s, y: view.oy + p.y * view.s };
}
function pageToLocal(it, px, py) {
  const dx = px - it.x, dy = py - it.y, c = Math.cos(it.rot), s = Math.sin(it.rot);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

// The border lies inside the frame (w × h), so neighbours cannot cover it. The photo fills the inner area fw × fh.
function coverGeom(it) {
  const b = it.border || 0;
  const fw = Math.max(1, it.w - 2 * b), fh = Math.max(1, it.h - 2 * b);
  const k = Math.max(fw / it.iw, fh / it.ih) * it.zoom;
  const dw = it.iw * k, dh = it.ih * k;
  return { dw, dh, fw, fh, offx: it.cx * (dw - fw) / 2, offy: it.cy * (dh - fh) / 2 };
}
function defaultBorder(it) { return Math.max(1.5, Math.min(it.w, it.h) * 0.045); }

// k = pixels per mm on the target canvas (for shadows, which ignore the transform)
function drawImageItem(c, it, src, k) {
  c.save();
  c.translate(it.x, it.y);
  c.rotate(it.rot);
  if (it.border > 0) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.35)';
    c.shadowBlur = 1.8 * k;
    c.shadowOffsetY = 0.5 * k;
    c.fillStyle = it.borderColor || '#ffffff';
    c.fillRect(-it.w / 2, -it.h / 2, it.w, it.h);
    c.restore();
  }
  const g = coverGeom(it);
  c.beginPath();
  c.rect(-g.fw / 2, -g.fh / 2, g.fw, g.fh);
  c.clip();
  if (src) c.drawImage(src, -g.dw / 2 + g.offx, -g.dh / 2 + g.offy, g.dw, g.dh);
  else { c.fillStyle = '#ccd2d8'; c.fillRect(-g.fw / 2, -g.fh / 2, g.fw, g.fh); }
  c.restore();
}

function textFont(it) { return `${it.bold ? 'bold ' : ''}100px ${FONTS[it.font].css}`; }
function textMetrics(it) {
  measureCtx.font = textFont(it);
  const lines = String(it.text || ' ').split('\n');
  let mw = 0;
  for (const l of lines) mw = Math.max(mw, measureCtx.measureText(l || ' ').width);
  const lh = it.size * 1.2;
  return { lines, w: mw * it.size / 100, h: lines.length * lh, lh };
}
function syncText(it) {
  const m = textMetrics(it);
  it.w = Math.max(m.w, 1);
  it.h = m.h;
}
function drawTextItem(c, it) {
  const m = textMetrics(it), f = it.size / 100;
  c.save();
  c.translate(it.x, it.y);
  c.rotate(it.rot);
  c.scale(f, f);
  c.font = textFont(it);
  c.fillStyle = it.color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  m.lines.forEach((l, i) => c.fillText(l, 0, (-m.h / 2 + m.lh * (i + 0.5)) / f));
  c.restore();
}

function drawItems(c, k, alpha) {
  c.globalAlpha = alpha;
  for (const it of state.items) {
    if (it.type === 'image') drawImageItem(c, it, it.preview, k);
    else drawTextItem(c, it);
  }
  c.globalAlpha = 1;
}

let drawPending = false;
function requestDraw() {
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => { drawPending = false; draw(); });
}

function draw() {
  layoutView();
  const { W, H } = pageSize();
  const d = view.dpr, k = view.s * d;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(d, 0, 0, d, 0, 0);

  // Paper
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.22)';
  ctx.shadowBlur = 18 * d;
  ctx.shadowOffsetY = 3 * d;
  ctx.fillStyle = state.bg;
  ctx.fillRect(view.ox, view.oy, W * view.s, H * view.s);
  ctx.restore();

  // Show faded what sticks out past the edge, so it can be found again
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  drawItems(ctx, k, 0.3);
  ctx.restore();

  // Content on the paper
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.ox, view.oy, W * view.s, H * view.s);
  ctx.clip();
  ctx.fillStyle = state.bg;
  ctx.fillRect(view.ox, view.oy, W * view.s, H * view.s);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  drawItems(ctx, k, 1);
  ctx.restore();

  drawCropGhost();
  drawGuides();
  drawSelection();
  $('empty').hidden = state.items.length > 0;
  $('zoomCtl').hidden = state.items.length === 0;
}

function drawCropGhost() {
  const it = state.selected;
  if (!state.cropMode || !it || it.type !== 'image') return;
  const g = coverGeom(it);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  ctx.translate(it.x, it.y);
  ctx.rotate(it.rot);
  ctx.globalAlpha = 0.35;
  ctx.drawImage(it.preview, -g.dw / 2 + g.offx, -g.dh / 2 + g.offy, g.dw, g.dh);
  ctx.restore();
}

function drawGuides() {
  if (!guides.length) return;
  const { W, H } = pageSize();
  ctx.save();
  ctx.strokeStyle = '#e0379b';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  for (const g of guides) {
    ctx.beginPath();
    if (g.axis === 'x') {
      const x = view.ox + g.v * view.s;
      ctx.moveTo(x, view.oy - 10); ctx.lineTo(x, view.oy + H * view.s + 10);
    } else {
      const y = view.oy + g.v * view.s;
      ctx.moveTo(view.ox - 10, y); ctx.lineTo(view.ox + W * view.s + 10, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function handles(it) {
  const hw = it.w / 2, hh = it.h / 2;
  const list = [
    { id: 'nw', lx: -hw, ly: -hh }, { id: 'ne', lx: hw, ly: -hh },
    { id: 'se', lx: hw, ly: hh },   { id: 'sw', lx: -hw, ly: hh },
  ];
  if (it.type === 'image' && it.w * view.s >= 60 && it.h * view.s >= 60) {
    list.push({ id: 'n', lx: 0, ly: -hh }, { id: 's', lx: 0, ly: hh },
              { id: 'e', lx: hw, ly: 0 },  { id: 'w', lx: -hw, ly: 0 });
  }
  list.push({ id: 'rot', lx: 0, ly: -hh - 30 / view.s });
  return list;
}

// Crop mode: which edges are under the finger? A band along the whole edge can be grabbed
// (tol px outside, at most 30 % of the frame inside). Corners crop as well, they never scale.
function hitCropEdge(it, p, tol) {
  const pg = toPage(p.x, p.y), l = pageToLocal(it, pg.x, pg.y);
  const t = tol / view.s, hw = it.w / 2, hh = it.h / 2;
  const dN = l.y + hh, dS = hh - l.y, dW = l.x + hw, dE = hw - l.x;   // > 0 = inside
  if (Math.min(dN, dS, dW, dE) < -t) return null;
  const inY = Math.min(t, it.h * 0.3), inX = Math.min(t, it.w * 0.3);
  const near = (d, inside) => d >= -t && d <= inside;
  let v = '', h = '';
  if (near(dN, inY) && !(near(dS, inY) && dS < dN)) v = 'n'; else if (near(dS, inY)) v = 's';
  if (near(dW, inX) && !(near(dE, inX) && dE < dW)) h = 'w'; else if (near(dE, inX)) h = 'e';
  return (v + h) || null;
}

function drawCropFrame(it) {
  const hw = it.w / 2, hh = it.h / 2, u = 1 / view.s;          // u = 1 screen px in mm
  const P = (x, y) => localToScreen(it, x, y);
  const line = (pts, width, color) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => { const q = P(x, y); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  // Lines at the thirds
  for (const f of [-1 / 6, 1 / 6]) {
    line([[f * it.w, -hh], [f * it.w, hh]], 1, 'rgba(255,255,255,.75)');
    line([[-hw, f * it.h], [hw, f * it.h]], 1, 'rgba(255,255,255,.75)');
  }
  line([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]], 2, '#e07b00');
  // Corner brackets and edge bars, easy to see and to hit with a finger
  const L = Math.min(22 * u, it.w / 3, it.h / 3), B = Math.min(14 * u, it.w / 4, it.h / 4);
  const o = 2 * u;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = sx * (hw + o), cy = sy * (hh + o);
    line([[cx, cy - sy * L], [cx, cy], [cx - sx * L, cy]], 5, '#fff');
    line([[cx, cy - sy * L], [cx, cy], [cx - sx * L, cy]], 3, '#e07b00');
  }
  for (const [x0, y0, x1, y1] of [[-B, -hh - o, B, -hh - o], [-B, hh + o, B, hh + o],
                                  [-hw - o, -B, -hw - o, B], [hw + o, -B, hw + o, B]]) {
    line([[x0, y0], [x1, y1]], 5, '#fff');
    line([[x0, y0], [x1, y1]], 3, '#e07b00');
  }
  ctx.restore();
}

function drawSelection() {
  const it = state.selected;
  if (!it) return;
  if (state.cropMode && it.type === 'image') { drawCropFrame(it); return; }
  const hw = it.w / 2, hh = it.h / 2;
  const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => localToScreen(it, x, y));
  const color = state.cropMode ? '#e07b00' : '#2f6fb0';
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash(state.cropMode ? [6, 4] : []);
  ctx.beginPath();
  corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  const top = localToScreen(it, 0, -hh);
  for (const h of handles(it)) {
    const p = localToScreen(it, h.lx, h.ly);
    if (h.id === 'rot') {
      ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, -Math.PI * 0.9, Math.PI * 0.4);
      ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 2;
    } else {
      const r = h.id.length === 2 ? 6 : 5;
      ctx.fillStyle = '#fff';
      ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
      ctx.strokeRect(p.x - r, p.y - r, 2 * r, 2 * r);
    }
  }
  ctx.restore();
}
