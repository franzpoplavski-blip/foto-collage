'use strict';

// ---------------------------------------------------------------------------
// Loading photos. There is no HEIC decoder: Safari reads HEIC itself and iOS converts it on selection. Elsewhere a hint appears.
// ---------------------------------------------------------------------------
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t('unreadable')));
    img.src = url;
  });
}

async function loadPhoto(file) {
  const url = URL.createObjectURL(file);
  let img;
  try { img = await loadImage(url); }
  catch (err) { URL.revokeObjectURL(url); throw err; }
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const k = Math.min(1, PREVIEW_MAX / Math.max(iw, ih));
  const pc = document.createElement('canvas');
  pc.width = Math.max(1, Math.round(iw * k));
  pc.height = Math.max(1, Math.round(ih * k));
  const pctx = pc.getContext('2d');
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(img, 0, 0, pc.width, pc.height);
  img.src = '';
  return { id: nextId++, order: nextOrder++, type: 'image', src: url, iw, ih, preview: pc,
           x: 0, y: 0, w: 10, h: 10, rot: 0, cx: 0, cy: 0, zoom: 1,
           border: 0, borderColor: '#ffffff', borderUser: false };
}

async function addFiles(fileList) {
  const files = [...fileList].filter(f =>
    (f.type && f.type.startsWith('image/')) || /\.(heic|heif|jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
  if (!files.length) return;
  showBusy(t('loading'));
  const added = [], failed = [];
  for (const f of files) {
    try { added.push(await loadPhoto(f)); } catch (_) { failed.push(f); }
  }
  hideBusy();
  if (added.length) {
    commit(() => {
      const hadImages = state.items.some(i => i.type === 'image');
      if (!state.layoutDirty || !hadImages) {
        state.items.push(...added);
        applyTemplate();
      } else {
        const { W, H } = pageSize();
        const size = Math.min(W, H) * 0.4;
        added.forEach((it, i) => {
          const a = it.iw / it.ih;
          it.w = a >= 1 ? size : size * a;
          it.h = a >= 1 ? size / a : size;
          it.x = W / 2 + i * 6; it.y = H / 2 + i * 6;
          state.items.push(it);
        });
      }
    });
    setSelected(null);
  }
  if (failed.length) {
    const heic = failed.some(f => /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type));
    toast(t('open_failed', { n: failed.length }) +
          (heic ? ' ' + t('heic_hint') : ''));
  }
}
