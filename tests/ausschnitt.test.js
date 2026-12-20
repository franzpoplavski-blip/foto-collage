// Tests prüfen deutsche Texte: Sprache fest auf Deutsch stellen
window.CollageApp.setLanguage('de');
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  try {
    const A = window.CollageApp, st = A.state, v = A.view;
    const mk = (w, h, c) => new Promise(r => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w/2-40, h/2-40, 80, 80);
      cv.toBlob(b => r(new File([b], 'a.jpg', { type: 'image/jpeg' })), 'image/jpeg'); });
    await A.addFiles([await mk(1600, 1000, '#2a7'), await mk(1000, 1500, '#c53'), await mk(1600, 1000, '#36c'), await mk(1200, 1200, '#a3a')]);
    await frame();
    const cv = document.getElementById('stage'), R = cv.getBoundingClientRect();
    const S = (it, lx, ly) => { const c = Math.cos(it.rot), s = Math.sin(it.rot);
      return { x: R.left + v.ox + (it.x + lx * c - ly * s) * v.s, y: R.top + v.oy + (it.y + lx * s + ly * c) * v.s }; };
    const fire = (t, p, id = 1) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: p.x, clientY: p.y, pointerId: id, pointerType: 'touch', isPrimary: id === 1 }));
    const drag = (from, dx, dy) => { fire('pointerdown', from); for (let i = 1; i <= 4; i++) fire('pointermove', { x: from.x + dx * i / 4, y: from.y + dy * i / 4 }); fire('pointerup', { x: from.x + dx, y: from.y + dy }); };
    // Bildlage auf der Seite (Mitte + Breite in mm), unabhaengig vom Rahmen
    const imgGeo = it => { const b = it.border || 0, fw = it.w - 2*b, fh = it.h - 2*b, k = Math.max(fw / it.iw, fh / it.ih) * it.zoom;
      const dw = it.iw * k, dh = it.ih * k; return { x: it.x + it.cx * (dw - fw) / 2, y: it.y + it.cy * (dh - fh) / 2, dw }; };
    const it = st.items[0];
    const c0 = S(it, 0, 0);
    fire('pointerdown', c0); fire('pointerup', c0); await frame();
    document.getElementById('btnCrop').click(); await frame();
    log(st.cropMode && document.getElementById('btnCrop').textContent.includes('Fertig'), 'Ausschnitt-Modus an, Knopf zeigt "Fertig"');
    // Erst etwas hineinzoomen (Pinch im Ausschnitt-Modus), damit Platz zum Zuschneiden da ist
    const g0 = imgGeo(it), pin = S(it, it.w * 0.2, 0);
    fire('pointerdown', { x: pin.x - 15, y: pin.y }, 1); fire('pointerdown', { x: pin.x + 15, y: pin.y }, 2);
    fire('pointermove', { x: pin.x - 30, y: pin.y }, 1); fire('pointermove', { x: pin.x + 30, y: pin.y }, 2);
    fire('pointerup', { x: pin.x - 30, y: pin.y }, 1); fire('pointerup', { x: pin.x + 30, y: pin.y }, 2); await frame();
    const g1 = imgGeo(it);
    // Bildpunkt unter der Fingermitte bleibt stehen
    const pinPg = (p) => ({ x: (p.x - R.left - v.ox) / v.s, y: (p.y - R.top - v.oy) / v.s });
    const pp = pinPg(pin), u0 = (pp.x - g0.x) / g0.dw, u1 = (pp.x - g1.x) / g1.dw;
    log(it.zoom > 1.5 && Math.abs(u0 - u1) < 0.01, `Pinch im Ausschnitt zoomt das Foto (${it.zoom.toFixed(2)}x) um die Fingermitte`);
    // Rechte Kante von INNEN greifen (20 px innerhalb) und nach links ziehen -> zuschneiden
    const w0 = it.w, h0 = it.h, gb = imgGeo(it);
    const eIn = S(it, it.w / 2 - 20 / v.s, 0);
    drag(eIn, -40, 0); await frame();
    const ga = imgGeo(it);
    log(it.w < w0 - 15 && Math.abs(it.h - h0) < 0.01, `Rechte Kante (20 px innen gegriffen): Breite ${w0.toFixed(1)} -> ${it.w.toFixed(1)} mm`);
    log(Math.hypot(ga.x - gb.x, ga.y - gb.y) < 0.05 && Math.abs(ga.dw - gb.dw) < 0.05, 'Foto bleibt beim Zuschneiden stehen (kein Zoom)');
    // Ecke unten links nach innen ziehen -> beide Masse kleiner, kein Skalieren
    const w1 = it.w, h1 = it.h, gc = imgGeo(it);
    drag(S(it, -it.w / 2, it.h / 2), 30, -30); await frame();
    const gd = imgGeo(it);
    log(it.w < w1 - 5 && it.h < h1 - 5 && Math.abs(gd.dw - gc.dw) < 0.05, `Ecke schneidet zu: ${w1.toFixed(1)}x${h1.toFixed(1)} -> ${it.w.toFixed(1)}x${it.h.toFixed(1)} mm, Foto unveraendert`);
    // Kante weit nach aussen ziehen -> stoppt am Bildrand
    drag(S(it, it.w / 2, 0), 600, 0); await frame();
    const ge = imgGeo(it), rightFrame = it.x + it.w / 2, rightImg = ge.x + ge.dw / 2;
    log(Math.abs(rightFrame - rightImg) < 0.05 && Math.abs(ge.dw - gd.dw) < 0.05, 'Kante stoppt am Bildrand');
    // Foto im Rahmen verschieben (Mitte ziehen)
    const cxB = it.cx; drag(S(it, 0, 0), 25, 0); await frame();
    log(it.cx !== cxB, 'Foto im Rahmen verschoben');
    // Kein Drehgriff im Ausschnitt-Modus: 30 px ueber der Oberkante passiert nichts mit der Drehung
    const rotB = it.rot; drag(S(it, 0, -it.h / 2 - 30 / v.s), 60, 0); await frame();
    log(it.rot === rotB, 'Kein Drehen im Ausschnitt-Modus');
    // Fertig
    document.getElementById('btnCrop').click(); await frame();
    log(!st.cropMode && document.getElementById('btnCrop').textContent.includes('Ausschnitt'), 'Fertig beendet den Ausschnitt-Modus');
    // Ausserhalb des Modus: Kantengriff nach aussen ueber das Bild hinaus vergroessert das Foto minimal
    const it2 = st.items[2]; const c2 = S(it2, 0, 0); fire('pointerdown', c2); fire('pointerup', c2); await frame();
    const z2 = it2.zoom, w2 = it2.w;
    drag(S(it2, it2.w / 2, 0), 60, 0); await frame();
    log(it2.w > w2 + 10, `Normale Kante vergroessert Rahmen ${w2.toFixed(1)} -> ${it2.w.toFixed(1)} mm (Zoom ${z2.toFixed(2)} -> ${it2.zoom.toFixed(2)})`);
    const g2 = imgGeo(it2), b2 = it2.border || 0;
    log(g2.dw >= it2.w - 2 * b2 - 0.01, 'Foto fuellt den Rahmen weiterhin');
    // Export laeuft
    const c = await A.renderExport(); log(c.width > 0, 'Export ok');
    // Zustand fuer Screenshot: erstes Foto im Ausschnitt-Modus
    const c3 = S(it, 0, 0); fire('pointerdown', c3); fire('pointerup', c3); await frame();
    document.getElementById('btnCrop').click(); await frame();
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
