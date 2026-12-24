'use strict';

// ---------------------------------------------------------------------------
// Loaded last: applies the language (texts with data-i18n*, writing direction, number format) and starts the app.
// In right-to-left languages the whole UI is mirrored. Only #zoomCtl keeps its order, and the canvas is not affected.
// ---------------------------------------------------------------------------
function applyLanguage() {
  const root = document.documentElement;
  root.lang = HTML_LANG[lang] || lang;
  root.dir = RTL_LANGS.has(lang) ? 'rtl' : 'ltr';
  document.title = t('app_title');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-alt]').forEach(el => { el.alt = t(el.dataset.i18nAlt); });
  $('optSquare').textContent = `${t('square')} 15 × 15 cm`;
  [...$('selFont').options].forEach(o => { o.textContent = t('font_' + o.value); });
  wrap.dataset.drop = t('drop');
  $('selLang').value = lang;
  updateUI();
  updateZoomUI();
  fitTopBar();
}
function setLanguage(code, remember) {
  lang = I18N[code] ? code : 'en';
  if (remember) { try { localStorage.setItem('fotoCollage.lang', lang); } catch (_) { /* private mode */ } }
  applyLanguage();
}
for (const [code, name] of LANGS) {
  const o = document.createElement('option');
  o.value = code; o.textContent = name;
  $('selLang').appendChild(o);
}
$('selLang').addEventListener('change', e => setLanguage(e.target.value, true));
setLanguage(detectLanguage(), false);
updateUI();
updateZoomUI();
resize();

// Access for tests and debugging
window.CollageApp = { state, view, setSelected, setLanguage, detectLanguage, t, I18N, LANGS, toggleCrop, zoomBy, resetZoom, addFiles, applyTemplate, renderExport, makePdf, pageSize, setFormat, undo, addText, exportAs };
