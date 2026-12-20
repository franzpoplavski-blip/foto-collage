// Tests prüfen deutsche Texte: Sprache fest auf Deutsch stellen
window.CollageApp.setLanguage('de');
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  try {
    const A = window.CollageApp, st = A.state, v = A.view;
    const mk = (c) => new Promise(r => { const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 900;
      const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1200, 900); cv.toBlob(b => r(new File([b], 'a.jpg', { type: 'image/jpeg' })), 'image/jpeg'); });
    const files = []; for (let i = 0; i < 9; i++) files.push(await mk(`hsl(${i*40},55%,55%)`));
    await A.addFiles(files); await frame();
    const cv = document.getElementById('stage'), R = cv.getBoundingClientRect();
    const tap = it => { const x = R.left + v.ox + it.x * v.s, y = R.top + v.oy + it.y * v.s;
      for (const t of ['pointerdown', 'pointerup']) cv.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true })); };
    const sel = document.getElementById('selBorder');
    const setBorder = val => { sel.value = val; sel.dispatchEvent(new Event('change')); };
    const a = st.items[4], b = st.items[2];
    tap(a); await frame();
    log(sel.value === 'none' && !sel.hidden && sel.offsetParent !== null, 'Auswahl "Kein Rand" sichtbar nach Antippen');
    const w0 = a.w;
    setBorder('#ffffff');
    log(a.border > 1 && a.w === w0, `Weisser Rand ${a.border.toFixed(2)} mm innerhalb, Rahmengroesse unveraendert`);
    tap(b); await frame(); setBorder('#000000');
    log(b.border > 1 && b.borderColor === '#000000', 'Schwarzer Rand gesetzt');
    tap(a); await frame();
    log(sel.value === '#ffffff', 'Auswahl zeigt beim erneuten Antippen "Weisser Rand"');
    // Export pruefen: 0,5 mm innerhalb der Rahmenkante muss die Randfarbe liegen
    const c = await A.renderExport(), k = c.width / A.pageSize().W, x2 = c.getContext('2d');
    const px = (it) => [...x2.getImageData(Math.round((it.x - it.w / 2 + 0.5) * k), Math.round(it.y * k), 1, 1).data].slice(0, 3);
    const pa = px(a), pb = px(b);
    log(pa.every(v => v > 245), 'Export: weisser Rand sichtbar am Foto ' + pa.join(','));
    log(pb.every(v => v < 10), 'Export: schwarzer Rand sichtbar am Foto ' + pb.join(','));
    // Rand bleibt bei "Anordnen" erhalten
    document.getElementById('btnRearrange').click(); await frame();
    log(a.border > 1 && b.borderColor === '#000000', 'Rand bleibt nach "Anordnen" erhalten');
    // Undo
    A.undo();
    log(st.items.find(i => i.id === b.id).border === 0, 'Rueckgaengig entfernt den Rand wieder');
    A.undo();
    log(st.items.find(i => i.id === a.id).border === 0, 'Rueckgaengig, zweites Foto');
    A.state.selected = null;
    // fuer Screenshot: Raender wieder setzen
    tap(st.items[4]); await frame(); setBorder('#ffffff'); tap(st.items[2]); await frame(); setBorder('#000000'); tap(st.items[4]); await frame();
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
