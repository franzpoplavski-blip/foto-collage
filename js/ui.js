'use strict';

// ---------------------------------------------------------------------------
// User interface: bars, dialogs, buttons, keyboard, drag and drop, service worker.
// ---------------------------------------------------------------------------
function showBusy(text) { $('busyText').textContent = text; $('busy').hidden = false; }
function hideBusy() { $('busy').hidden = true; }
let toastTimer = 0;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

// The top bar gets narrower in steps as long as that saves a row. Phones never wrap it, so they keep all labels.
function fitTopBar() {
  const bar = $('topBar');
  let best = '', height = Infinity;
  for (const step of ['bar', 'bar compact', 'bar tight']) {
    bar.className = step;
    if (bar.offsetHeight < height) { best = step; height = bar.offsetHeight; }
  }
  bar.className = best;
  updateTopBarArrows();
}
// scrollLeft is negative in right-to-left languages.
function updateTopBarArrows() {
  const bar = $('topBar'), pos = Math.abs(bar.scrollLeft), max = bar.scrollWidth - bar.clientWidth;
  $('btnBarStart').hidden = pos <= 1;
  $('btnBarEnd').hidden = pos >= max - 1;
}
function scrollTopBar(direction) {
  const bar = $('topBar'), sign = document.documentElement.dir === 'rtl' ? -direction : direction;
  bar.scrollBy({ left: sign * bar.clientWidth * 0.7, behavior: 'smooth' });
}

function updateUI() {
  const it = state.selected;
  const square = FORMATS[state.format][0] === FORMATS[state.format][1];
  $('selFormat').value = state.format;
  const orientation = t(square ? 'square' : state.landscape ? 'landscape' : 'portrait');
  if ($('btnOrient').textContent !== orientation) { $('btnOrient').textContent = orientation; fitTopBar(); }
  $('btnOrient').disabled = square;
  $('selTemplate').value = state.template;
  $('inpGap').value = state.gap;
  $('inpBg').value = state.bg;
  $('btnUndo').disabled = undoStack.length === 0;
  $('btnRearrange').disabled = !state.items.some(i => i.type === 'image');

  // The bar stays visible as soon as there are items. Otherwise the canvas would change its size
  // on the first tap on a photo, which breaks two-finger gestures.
  const wasHidden = $('ctxBar').hidden;
  $('ctxBar').hidden = state.items.length === 0;
  $('ctxIdle').hidden = !!it;
  $('ctxCommon').hidden = !it;
  $('ctxText').hidden = !it || it.type !== 'text';
  $('ctxImage').hidden = !it || it.type !== 'image';
  $('ctxHint').hidden = !it;
  if (it) {
    if (it.type === 'text') {
      if (document.activeElement !== $('inpText')) $('inpText').value = it.text;
      $('selFont').value = it.font;
      $('inpColor').value = it.color;
      $('btnBold').classList.toggle('on', it.bold);
    } else {
      $('btnCrop').classList.toggle('on', state.cropMode);
      $('cropIco').textContent = state.cropMode ? '✓' : '✂';
      $('cropLbl').textContent = t(state.cropMode ? 'crop_done' : 'crop');
      $('selBorder').value = it.border > 0 ? (it.borderColor || '#ffffff') : 'none';
    }
    $('ctxHint').textContent = state.cropMode
      ? t('hint_crop')
      : t(it.type === 'text' ? 'hint_text' : 'hint_image');
  }
  if (wasHidden !== $('ctxBar').hidden) resize();
}

function toggleCrop() {
  const it = state.selected;
  if (!it || it.type !== 'image') return;
  state.cropMode = !state.cropMode;
  updateUI();
  requestDraw();
}

function addText() {
  const { W } = pageSize();
  const it = {
    id: nextId++, type: 'text', text: t('default_title'), font: 'serif', bold: false,
    color: '#222222', size: Math.max(6, Math.round(W * 0.07)), x: W / 2, y: 0, w: 1, h: 1, rot: 0,
  };
  syncText(it);
  it.y = Math.max(state.gap, 4) + it.h / 2 + 2;
  commit(() => state.items.push(it));
  setSelected(it);
  const ta = $('inpText');
  ta.value = it.text;
  ta.focus();
  ta.select();
}

function deleteSelected() {
  const it = state.selected;
  if (!it) return;
  commit(() => {
    state.items = state.items.filter(i => i !== it);
    if (it.type === 'image' && !state.layoutDirty) applyTemplate();
  });
  setSelected(null);
}

function setFormat(format, landscape) {
  resetZoom();
  commit(() => {
    const old = pageSize();
    state.format = format;
    state.landscape = landscape;
    const nw = pageSize();
    const fx = nw.W / old.W, fy = nw.H / old.H, f = Math.min(fx, fy);
    const reflow = !state.layoutDirty;
    for (const it of state.items) {
      if (it.type === 'text') { it.x *= fx; it.y *= fy; it.size *= f; syncText(it); }
      else if (!reflow) { it.x *= fx; it.y *= fy; it.w *= f; it.h *= f; it.border *= f; }
    }
    if (reflow) applyTemplate();
  });
  updateUI();
}

// Connect the controls
for (const [key, f] of Object.entries(FONTS)) {
  const o = document.createElement('option');
  o.value = key; o.style.fontFamily = f.css;
  $('selFont').appendChild(o);
}

$('btnAdd').addEventListener('click', () => $('fileInput').click());
$('btnAdd2').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
$('btnText').addEventListener('click', addText);

$('selTemplate').addEventListener('change', e => commit(() => { state.template = e.target.value; applyTemplate(); }));
$('btnRearrange').addEventListener('click', () => commit(() => applyTemplate()));
$('selFormat').addEventListener('change', e => setFormat(e.target.value, state.landscape));
$('btnOrient').addEventListener('click', () => setFormat(state.format, !state.landscape));

$('inpGap').addEventListener('input', e => {
  beginChange();
  state.gap = +e.target.value;
  if (!state.layoutDirty) applyTemplate();
  requestDraw();
});
$('inpGap').addEventListener('change', endChange);
$('inpBg').addEventListener('input', e => { beginChange(); state.bg = e.target.value; requestDraw(); });
$('inpBg').addEventListener('change', endChange);

$('btnUndo').addEventListener('click', undo);
$('btnNew').addEventListener('click', () => {
  if (!state.items.length) return;
  if (!confirm(t('confirm_new'))) return;
  commit(() => { state.items = []; state.layoutDirty = false; });
  setSelected(null);
});

$('inpText').addEventListener('input', e => {
  const it = state.selected;
  if (!it || it.type !== 'text') return;
  beginChange();
  it.text = e.target.value;
  syncText(it);
  requestDraw();
});
$('inpText').addEventListener('change', endChange);
$('inpText').addEventListener('blur', endChange);
$('selFont').addEventListener('change', e => commit(() => { state.selected.font = e.target.value; syncText(state.selected); }));
$('inpColor').addEventListener('input', e => { beginChange(); state.selected.color = e.target.value; requestDraw(); });
$('inpColor').addEventListener('change', endChange);
$('btnBold').addEventListener('click', () => commit(() => { const it = state.selected; it.bold = !it.bold; syncText(it); }));

$('btnCrop').addEventListener('click', toggleCrop);
$('selBorder').addEventListener('change', e => commit(() => {
  const it = state.selected, v = e.target.value;
  it.borderUser = true;
  if (v === 'none') { it.border = 0; return; }
  if (!(it.border > 0)) it.border = defaultBorder(it);
  it.borderColor = v;
}));
$('btnFront').addEventListener('click', () => commit(() => {
  const it = state.selected;
  state.items = [...state.items.filter(i => i !== it), it];
}));
$('btnBack').addEventListener('click', () => commit(() => {
  const it = state.selected;
  state.items = [it, ...state.items.filter(i => i !== it)];
}));
$('btnRot').addEventListener('click', () => commit(() => {
  const it = state.selected;
  it.rot = snapAngle(it.rot + Math.PI / 2);
  if (it.rot > Math.PI * 1.9) it.rot -= Math.PI * 2;
  markChanged(it);
}));
$('btnDelete').addEventListener('click', deleteSelected);

$('btnPng').addEventListener('click', () => exportAs('png'));
$('btnPdf').addEventListener('click', () => exportAs('pdf'));
$('btnPrint').addEventListener('click', () => exportAs('print'));
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) closeDialog(); });

window.addEventListener('keydown', e => {
  const tag = document.activeElement ? document.activeElement.tagName : '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); undo(); return; }
  if (e.key === 'Escape') {
    if (!$('dlg').hidden) closeDialog();
    else if (typing) document.activeElement.blur();
    else if (state.cropMode) toggleCrop();
    else setSelected(null);
    return;
  }
  if (!typing && !e.altKey) {
    const zk = { '+': 1.25, '=': 1.25, '-': 0.8 }[e.key];
    if (zk) { e.preventDefault(); zoomBy(zk); return; }
    if (e.key === '0') { e.preventDefault(); resetZoom(); return; }
  }
  if (typing || !state.selected) return;
  const it = state.selected;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
  const step = e.shiftKey ? 5 : 1;
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv) { e.preventDefault(); commit(() => { it.x += mv[0]; it.y += mv[1]; markChanged(it); }); }
});

// Photos by drag and drop
let dragDepth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; wrap.classList.add('drop'); });
window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; if (--dragDepth <= 0) { dragDepth = 0; wrap.classList.remove('drop'); } });
window.addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  wrap.classList.remove('drop');
  addFiles(e.dataTransfer.files);
});

$('topBar').addEventListener('scroll', updateTopBarArrows, { passive: true });
$('btnBarStart').addEventListener('click', () => scrollTopBar(-1));
$('btnBarEnd').addEventListener('click', () => scrollTopBar(1));
new ResizeObserver(fitTopBar).observe($('app'));

$('btnZoomIn').addEventListener('click', () => zoomBy(1.5));
$('btnZoomOut').addEventListener('click', () => zoomBy(1 / 1.5));
$('btnZoomFit').addEventListener('click', resetZoom);
// Safari (iPad) must not zoom the whole page, the app zooms itself
for (const ev of ['gesturestart', 'gesturechange']) wrap.addEventListener(ev, e => e.preventDefault());

new ResizeObserver(resize).observe(wrap);
window.addEventListener('afterprint', () => { /* the print image stays until the dialog is closed */ });

// Can be installed and used offline when opened over http(s)
if (/^https?:$/.test(location.protocol)) {
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = 'manifest.webmanifest';
  document.head.appendChild(link);
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}
