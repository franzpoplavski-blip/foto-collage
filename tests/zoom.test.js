// Tests prüfen deutsche Texte: Sprache fest auf Deutsch stellen
window.CollageApp.setLanguage('de');
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  window.onerror = (m, s, l) => out.push('ERROR ' + m + ' @' + l);
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  try {
    const A = window.CollageApp, st = A.state, v = A.view;
    const mk = (w, h, c) => new Promise(r => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, h); cv.toBlob(b => r(new File([b], 'a.jpg', { type: 'image/jpeg' })), 'image/jpeg'); });
    const files = []; for (let i = 0; i < 12; i++) files.push(await mk(1200, 900, `hsl(${i*30},60%,50%)`));
    await A.addFiles(files); await frame();
    const cv = document.getElementById('stage'), R = cv.getBoundingClientRect();
    const scr = it => ({ x: R.left + v.ox + it.x * v.s, y: R.top + v.oy + it.y * v.s });
    const toPg = (x, y) => ({ x: (x - R.left - v.ox) / v.s, y: (y - R.top - v.oy) / v.s });
    const fire = (type, x, y, id, pt = 'touch') => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: id, pointerType: pt, isPrimary: id === 1 }));
    log(!document.getElementById('zoomCtl').hidden, 'Zoom-Leiste sichtbar');
    log(document.getElementById('btnZoomOut').disabled, 'Minus bei 100 % deaktiviert');

    // Knopf +
    const cx = R.left + R.width / 2, cy = R.top + R.height / 2;
    const before = toPg(cx, cy);
    document.getElementById('btnZoomIn').click(); await frame();
    const after = toPg(cx, cy);
    log(Math.abs(v.zoom - 1.5) < 1e-6 && Math.hypot(before.x - after.x, before.y - after.y) < 0.01,
      `Plus-Knopf: Zoom ${v.zoom}, Mitte bleibt stehen, Anzeige "${document.getElementById('btnZoomFit').textContent}"`);

    // Antippen eines Fotos im Zoom trifft das richtige Foto
    const target = st.items[5]; const p5 = scr(target);
    fire('pointerdown', p5.x, p5.y, 1, 'mouse'); fire('pointerup', p5.x, p5.y, 1, 'mouse'); await frame();
    log(st.selected === target, 'Im Zoom wird das angetippte Foto ausgewaehlt');
    A.state.selected = null; document.getElementById('btnZoomFit').click(); await frame();
    log(v.zoom === 1 && v.panX === 0, 'Prozent-Knopf setzt auf ganze Seite zurueck');

    // Zwei Finger auf NICHT ausgewaehltem Foto -> Ansicht zoomt, Foto bleibt
    const it3 = st.items[3], snap3 = JSON.stringify([it3.x, it3.y, it3.w, it3.h]); const p3 = scr(it3);
    fire('pointerdown', p3.x - 10, p3.y, 1); fire('pointerdown', p3.x + 10, p3.y, 2);
    for (let k = 1; k <= 5; k++) { fire('pointermove', p3.x - 10 - k * 12, p3.y, 1); fire('pointermove', p3.x + 10 + k * 12, p3.y, 2); }
    fire('pointerup', p3.x - 70, p3.y, 1); fire('pointerup', p3.x + 70, p3.y, 2); await frame();
    log(v.zoom > 2.5 && JSON.stringify([it3.x, it3.y, it3.w, it3.h]) === snap3 && !st.selected && !st.layoutDirty,
      `Pinch auf nicht ausgewaehltem Foto zoomt Ansicht (${v.zoom.toFixed(2)}x), Foto unveraendert, keine Auswahl`);
    const pAfter = scr(it3);
    log(Math.hypot(pAfter.x - p3.x, pAfter.y - p3.y) < 2, 'Gezoomt wird um die Fingermitte');

    // Zwei Finger auf AUSGEWAEHLTEM Foto -> Foto wird groesser, Ansicht bleibt
    const z0 = v.zoom; const it4 = st.items[4]; let p4 = scr(it4);
    fire('pointerdown', p4.x, p4.y, 1, 'mouse'); fire('pointerup', p4.x, p4.y, 1, 'mouse');
    const w0 = it4.w; p4 = scr(it4);
    fire('pointerdown', p4.x - 10, p4.y, 1); fire('pointerdown', p4.x + 10, p4.y, 2);
    fire('pointermove', p4.x - 20, p4.y, 1); fire('pointermove', p4.x + 20, p4.y, 2);
    fire('pointerup', p4.x - 20, p4.y, 1); fire('pointerup', p4.x + 20, p4.y, 2); await frame();
    log(st.selected === it4 && it4.w > w0 * 1.8 && v.zoom === z0, `Pinch auf ausgewaehltem Foto vergroessert Foto (${(it4.w / w0).toFixed(2)}x), Ansicht bleibt`);
    A.undo(); st.selected = null;

    // Mausrad ohne Auswahl verschiebt, Strg+Mausrad zoomt
    const py0 = v.panY;
    cv.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100, clientX: cx, clientY: cy })); await frame();
    log(v.panY < py0, `Mausrad verschiebt Ansicht (${(v.panY - py0).toFixed(0)} px)`);
    A.resetZoom(); await frame(); const z1 = v.zoom;
    cv.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -50, ctrlKey: true, clientX: cx, clientY: cy })); await frame();
    log(v.zoom > z1, `Strg+Mausrad zoomt (${z1.toFixed(2)} -> ${v.zoom.toFixed(2)})`);

    // Begrenzungen
    A.zoomBy(100); await frame();
    log(v.zoom === 5, 'Maximal 500 %');
    v.panX = 1e6; v.panY = -1e6; await frame();
    const cw = R.width, ch = R.height, W = A.pageSize().W, H = A.pageSize().H;
    log(v.ox <= cw / 2 + 0.5 && v.oy + H * v.s >= ch / 2 - 0.5, 'Seite kann nicht aus dem Bild geschoben werden');

    // Formatwechsel setzt Zoom zurueck
    A.setFormat('10x15', false); await frame();
    log(v.zoom === 1, 'Formatwechsel zeigt wieder die ganze Seite');
    // Tastatur
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '+' })); await frame();
    log(v.zoom === 1.25, 'Taste + zoomt');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '0' })); await frame();
    log(v.zoom === 1, 'Taste 0 zeigt ganze Seite');
    A.zoomBy(2.2); await frame();
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
