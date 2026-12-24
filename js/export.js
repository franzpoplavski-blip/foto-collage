'use strict';

// ---------------------------------------------------------------------------
// Export: image, PDF, printing.
// On iOS, sharing and printing need a fresh tap. So the dialog opens after rendering, and only its buttons share or print.
// ---------------------------------------------------------------------------
function toBlob(c, type, q) {
  return new Promise((resolve, reject) =>
    c.toBlob(b => b ? resolve(b) : reject(new Error(t('too_big'))), type, q));
}

async function renderExport() {
  const { W, H } = pageSize();
  let pw = W / 25.4 * EXPORT_DPI, ph = H / 25.4 * EXPORT_DPI;
  if (pw * ph > MAX_EXPORT_AREA) { const f = Math.sqrt(MAX_EXPORT_AREA / (pw * ph)); pw *= f; ph *= f; }
  const c = document.createElement('canvas');
  c.width = Math.round(pw); c.height = Math.round(ph);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.fillStyle = state.bg;
  x.fillRect(0, 0, c.width, c.height);
  const k = c.width / W;
  x.setTransform(k, 0, 0, k, 0, 0);
  // Load the photos in full resolution one after another, or the memory of an iPad runs out
  for (const it of state.items) {
    if (it.type === 'image') {
      let img = null;
      try { img = await loadImage(it.src); } catch (_) { /* use the working copy */ }
      drawImageItem(x, it, img || it.preview, k);
      if (img) img.src = '';
    } else {
      drawTextItem(x, it);
    }
  }
  return c;
}

function makePdf(jpgBytes, pxW, pxH, Wmm, Hmm) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let len = 0;
  const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const num = v => v.toFixed(2);
  const obj = (n, body) => {
    offsets[n] = len;
    push(`${n} 0 obj\n`);
    for (const b of [].concat(body)) push(b);
    push('\nendobj\n');
  };
  const wpt = Wmm * 72 / 25.4, hpt = Hmm * 72 / 25.4;
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(wpt)} ${num(hpt)}] ` +
         '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB ` +
          `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`, jpgBytes, '\nendstream']);
  const content = `q ${num(wpt)} 0 0 ${num(hpt)} 0 0 cm /Im0 Do Q`;
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  let t = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) t += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(t);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

function fileName(ext) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `Collage-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
}

function canShareFile(file) {
  try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); }
  catch (_) { return false; }
}

let dlgUrls = [];
function closeDialog() {
  $('dlg').hidden = true;
  dlgUrls.forEach(u => URL.revokeObjectURL(u));
  dlgUrls = [];
}

async function exportAs(kind) {
  if (!state.items.length) { toast(t('add_first')); return; }
  endChange();
  showBusy(t('creating'));
  await new Promise(r => setTimeout(r, 30));
  try {
    const { W, H } = pageSize();
    const c = await renderExport();
    const jpg = await toBlob(c, 'image/jpeg', 0.92);
    let blob = null, name = '';
    if (kind === 'png') { blob = await toBlob(c, 'image/png'); name = fileName('png'); }
    if (kind === 'pdf') {
      blob = makePdf(new Uint8Array(await jpg.arrayBuffer()), c.width, c.height, W, H);
      name = fileName('pdf');
    }
    c.width = c.height = 1;   // free the memory
    hideBusy();
    openResult(kind, blob, name, jpg, W, H);
  } catch (err) {
    hideBusy();
    toast(t('failed', { msg: err.message }));
  }
}

function openResult(kind, blob, name, jpg, W, H) {
  const previewUrl = URL.createObjectURL(jpg);
  dlgUrls.push(previewUrl);
  $('dlgImg').src = previewUrl;
  const actions = $('dlgActions');
  actions.innerHTML = '';
  const addBtn = (label, cls, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    actions.appendChild(b);
  };
  const fmtLabel = `${fmtNum(W / 10, 1)} × ${fmtNum(H / 10, 1)} cm`;
  if (kind === 'print') {
    $('dlgTitle').textContent = t('print');
    $('dlgHint').textContent = t('print_hint', { size: fmtLabel });
    $('printImg').src = previewUrl;
    $('printImg').style.width = W + 'mm';
    $('printImg').style.height = H + 'mm';
    $('pageStyle').textContent = `@page { size: ${W}mm ${H}mm; margin: 0; }`;
    addBtn(t('close'), '', closeDialog);
    addBtn('🖨 ' + t('print_now'), 'primary', () => window.print());
  } else {
    const file = new File([blob], name, { type: blob.type });
    $('dlgTitle').textContent = t(kind === 'png' ? 'png_done' : 'pdf_done');
    $('dlgHint').textContent = `${fmtLabel}, ${fmtNum(EXPORT_DPI, 0)} dpi · ${fmtNum(blob.size / 1048576, 1)} MB · ${name}`;
    addBtn(t('close'), '', closeDialog);
    if (canShareFile(file)) {
      addBtn(t('share'), '', () => {
        navigator.share({ files: [file], title: t('app_title') }).catch(err => {
          if (err.name !== 'AbortError') toast(t('share_failed', { msg: err.message }));
        });
      });
    }
    addBtn('⬇ ' + t('save'), 'primary', () => download(blob, name));
  }
  $('dlg').hidden = false;
}
