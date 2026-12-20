// Tests prüfen deutsche Texte: Sprache fest auf Deutsch stellen
window.CollageApp.setLanguage('de');
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  window.onerror = (m, s, l) => out.push('ERROR ' + m + ' @' + l);
  try {
    const A = window.CollageApp;
    const mk = (w, h, color) => new Promise(r => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff'; x.font = '80px sans-serif'; x.fillText(w + 'x' + h, 20, 100);
      c.toBlob(b => r(new File([b], 'p' + w + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.8);
    });
    const colors = ['#c0392b','#2980b9','#27ae60','#8e44ad','#d35400','#16a085','#f39c12'];
    const files = [];
    for (let i = 0; i < 7; i++) files.push(await mk(i % 2 ? 1200 : 1600, i % 2 ? 1600 : 1000, colors[i]));
    files.push(new File([new Uint8Array([1,2,3])], 'broken.heic', { type: 'image/heic' }));
    await A.addFiles(files);
    const imgs = () => A.state.items.filter(i => i.type === 'image');
    log(imgs().length === 7, '7 Fotos geladen, defektes HEIC abgelehnt: ' + imgs().length);
    log(!document.getElementById('toast').hidden, 'Hinweis fuer HEIC angezeigt: ' + document.getElementById('toast').textContent);
    const { W, H } = A.pageSize();
    const inside = () => imgs().every(i => i.x - i.w/2 >= -0.01 && i.x + i.w/2 <= W + 0.01 && i.y - i.h/2 >= -0.01 && i.y + i.h/2 <= H + 0.01);
    const overlap = () => { const a = imgs(); for (let i=0;i<a.length;i++) for (let j=i+1;j<a.length;j++) { const p=a[i], q=a[j];
      if (Math.abs(p.x-q.x) < (p.w+q.w)/2 - 0.01 && Math.abs(p.y-q.y) < (p.h+q.h)/2 - 0.01) return true; } return false; };
    for (const t of ['raster', 'gross', 'mosaik']) {
      A.state.template = t; A.applyTemplate();
      log(inside() && !overlap(), `Vorlage ${t}: innerhalb, ohne Ueberlappung`);
    }
    A.state.template = 'verstreut'; A.applyTemplate();
    log(imgs().every(i => i.border > 0), 'Vorlage verstreut: Rand gesetzt');
    A.state.template = 'raster'; A.applyTemplate();

    // Format wechseln (Vorlage wird neu angewendet)
    A.setFormat('10x15', true);
    const ps = A.pageSize();
    log(ps.W === 150 && ps.H === 100 && inside(), '10x15 quer, Fotos neu angeordnet');
    A.setFormat('A4', false);

    // Ziehen per Zeiger-Events
    const cv = document.getElementById('stage');
    const r = cv.getBoundingClientRect();
    const it = imgs()[0];
    await new Promise(r => requestAnimationFrame(r));
    // Bildschirmposition des Fotos berechnen
    const st = A.state;
    const fire = (type, x, y, id = 1) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: id, pointerType: 'mouse', isPrimary: true, buttons: 1 }));
    // view aus Testsicht ermitteln: Seite ist zentriert
    const cw = r.width, ch = r.height, pad = Math.min(cw, ch) < 500 ? 14 : 28;
    const s = Math.min((cw - 2*pad)/210, (ch - 2*pad)/297), ox = (cw - 210*s)/2, oy = (ch - 297*s)/2;
    const sx = r.left + ox + it.x*s, sy = r.top + oy + it.y*s;
    const x0 = it.x, y0 = it.y;
    fire('pointerdown', sx, sy); fire('pointermove', sx + 40, sy + 25); fire('pointermove', sx + 80, sy + 50); fire('pointerup', sx + 80, sy + 50);
    log(st.selected === it, 'Foto per Klick ausgewaehlt');
    log(Math.abs(it.x - x0) > 5 && st.layoutDirty, `Foto verschoben um ${(it.x-x0).toFixed(1)} mm, Layout als geaendert markiert`);
    log(!document.getElementById('ctxBar').hidden, 'Kontextleiste sichtbar');
    A.undo();
    const it2 = st.items.find(i => i.id === it.id);
    log(Math.abs(it2.x - x0) < 0.01, 'Rueckgaengig stellt Position wieder her');

    // Text
    A.addText();
    const txt = st.items.find(i => i.type === 'text');
    log(txt && txt.w > 10, 'Text hinzugefuegt, Breite ' + (txt && txt.w.toFixed(1)) + ' mm');

    // Export
    const t0 = performance.now();
    const c = await A.renderExport();
    log(c.width === 2480 && c.height === 3508, `Export A4 300 dpi: ${c.width}x${c.height} in ${Math.round(performance.now()-t0)} ms`);
    const px = c.getContext('2d').getImageData(1240, 1754, 1, 1).data;
    log(px[3] === 255, 'Export-Pixel deckend: ' + [...px].join(','));
    const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    const pdf = A.makePdf(new Uint8Array(await jpg.arrayBuffer()), c.width, c.height, 210, 297);
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    const head = new TextDecoder('latin1').decode(bytes.slice(0, 8));
    const tail = new TextDecoder('latin1').decode(bytes.slice(-200));
    const sxr = +tail.match(/startxref\n(\d+)/)[1];
    const atXref = new TextDecoder('latin1').decode(bytes.slice(sxr, sxr + 4));
    log(head.startsWith('%PDF-1.4') && atXref === 'xref', `PDF gueltig aufgebaut, ${(bytes.length/1024).toFixed(0)} KB`);
    // Offsets pruefen
    const all = new TextDecoder('latin1').decode(bytes);
    const offs = [...all.slice(sxr).matchAll(/(\d{10}) 00000 n/g)].map(m => +m[1]);
    log(offs.every((o, i) => all.slice(o, o + 10).startsWith((i + 1) + ' 0 obj')), 'PDF-Objekt-Offsets stimmen');

    // Export-Dialog
    await A.exportAs('png');
    log(!document.getElementById('dlg').hidden, 'Ergebnis-Dialog offen: ' + document.getElementById('dlgHint').textContent);
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n');
  document.body.appendChild(pre);
  document.title = 'DONE';
})();
