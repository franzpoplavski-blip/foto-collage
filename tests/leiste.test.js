// Tests prüfen deutsche Texte: Sprache fest auf Deutsch stellen
window.CollageApp.setLanguage('de');
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  try {
    const A = window.CollageApp, st = A.state;
    const mk = () => new Promise(r => { const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600;
      cv.getContext('2d').fillRect(0, 0, 800, 600); cv.toBlob(b => r(new File([b], 'a.jpg', { type: 'image/jpeg' })), 'image/jpeg'); });
    await A.addFiles([await mk(), await mk(), await mk()]);
    for (const width of [1280, 1000, 820, 390]) {
      document.getElementById('app').style.width = width + 'px';
      st.selected = null; st.cropMode = false; A.addText(); document.activeElement.blur();
      const txt = st.items[st.items.length - 1];
      const rects = {};
      const snap = async (name, fn) => { fn(); await frame(); const r = document.getElementById('stage').getBoundingClientRect(); rects[name] = r.top + '/' + r.height; };
      const sel = it => { A.setSelected(null); A.setSelected(it); };
      await snap('nichts', () => sel(null));
      await snap('Foto', () => sel(st.items[0]));
      await snap('Ausschnitt', () => { sel(st.items[0]); A.toggleCrop(); });
      await snap('Text', () => sel(txt));
      // updateUI ueber oeffentliche Wege anstossen
      const vals = new Set(Object.values(rects));
      log(vals.size === 1, `App-Breite ${width}px: Arbeitsflaeche bleibt stehen ${JSON.stringify(rects)}`);
      st.items = st.items.filter(i => i !== txt);
    }
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
