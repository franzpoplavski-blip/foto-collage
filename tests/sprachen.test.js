// Übersetzungen: Vollständigkeit, Umschalten, Schreibrichtung, Spracherkennung
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  try {
    const A = window.CollageApp, st = A.state;
    const keys = Object.keys(A.I18N.de);
    const codes = A.LANGS.map(l => l[0]);
    log(codes.length === 21 && new Set(codes).size === 21, `21 Sprachen in der Auswahl: ${codes.join(' ')}`);
    log(codes.every(c => A.I18N[c]), 'Für jede Sprache gibt es ein Wörterbuch');
    log(document.getElementById('selLang').options.length === 21, 'Sprachauswahl hat 21 Einträge');

    // Vollständigkeit und Platzhalter
    const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join();
    for (const c of codes) {
      const d = A.I18N[c];
      const missing = keys.filter(k => !d[k] || !String(d[k]).trim());
      const extra = Object.keys(d).filter(k => !(k in A.I18N.de));
      const badPh = keys.filter(k => d[k] && ph(d[k]) !== ph(A.I18N.de[k]));
      log(!missing.length && !extra.length && !badPh.length,
        `${c}: vollständig` + (missing.length ? ` – fehlt: ${missing.join(',')}` : '') +
        (extra.length ? ` – unbekannt: ${extra.join(',')}` : '') + (badPh.length ? ` – Platzhalter falsch: ${badPh.join(',')}` : ''));
    }

    // Fotos laden, damit alle Leisten sichtbar sind
    const mk = () => new Promise(r => { const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600;
      const x = cv.getContext('2d'); x.fillStyle = '#4a8'; x.fillRect(0, 0, 800, 600); cv.toBlob(b => r(new File([b], 'a.jpg', { type: 'image/jpeg' })), 'image/jpeg'); });
    await A.addFiles([await mk(), await mk(), await mk(), await mk(), await mk()]);

    // Umschalten: jede Sprache wird überall angewendet, Arbeitsfläche bleibt stehen
    const stageRect = () => { const r = document.getElementById('stage').getBoundingClientRect(); return Math.round(r.top) + '/' + Math.round(r.height); };
    A.setLanguage('de'); await frame();
    const baseRect = stageRect();
    let allApplied = true, moved = [];
    for (const c of codes) {
      A.setLanguage(c); await frame();
      const wrong = [...document.querySelectorAll('[data-i18n]')].filter(el => el.textContent !== A.I18N[c][el.dataset.i18n]);
      const wrongTitle = [...document.querySelectorAll('[data-i18n-title]')].filter(el => el.title !== A.I18N[c][el.dataset.i18nTitle]);
      if (wrong.length || wrongTitle.length) { allApplied = false; out.push(`FAIL ${c}: nicht übersetzt: ${[...wrong, ...wrongTitle].map(e => e.id || e.dataset.i18n).join(',')}`); }
      if (document.title !== A.I18N[c].app_title) { allApplied = false; out.push(`FAIL ${c}: Seitentitel`); }
      if (stageRect() !== baseRect) moved.push(c + ':' + stageRect());
    }
    log(allApplied, 'Alle Texte, Tooltips und Seitentitel werden in jeder Sprache gesetzt');
    log(!moved.length, 'Arbeitsfläche bleibt in jeder Sprache gleich hoch' + (moved.length ? ` – anders: ${moved.join(' ')}` : ''));

    // Schreibrichtung
    A.setLanguage('ar'); await frame();
    const arOk = document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar';
    A.setLanguage('ur'); await frame();
    const urOk = document.documentElement.dir === 'rtl';
    A.setLanguage('ja'); await frame();
    log(arOk && urOk && document.documentElement.dir === 'ltr', 'Arabisch und Urdu von rechts nach links, andere von links nach rechts');

    // Dynamische Texte
    A.setLanguage('fr'); await frame();
    A.setSelected(st.items[0]); await frame();
    log(document.getElementById('cropLbl').textContent === 'Recadrer' && document.getElementById('btnOrient').textContent === 'Portrait',
      'Dynamische Texte (Ausschnitt-Knopf, Ausrichtung) übersetzt');
    A.addText(); document.activeElement.blur(); await frame();
    const txt = st.items[st.items.length - 1];
    log(txt.text === 'Votre titre', 'Neuer Text beginnt mit übersetztem Platzhalter: ' + txt.text);
    A.undo(); A.setSelected(null);

    // Spracherkennung
    const orig = Object.getOwnPropertyDescriptor(Navigator.prototype, 'languages');
    const detect = list => { Object.defineProperty(navigator, 'languages', { configurable: true, get: () => list }); return A.detectLanguage(); };
    try { localStorage.removeItem('fotoCollage.lang'); } catch (_) {}
    const cases = [[['zh-HK'], 'yue'], [['zh-CN'], 'zh'], [['zh-TW'], 'zh_hant'], [['zh-Hant'], 'zh_hant'], [['zh-Hant-TW'], 'zh_hant'], [['zh-Hant-HK'], 'yue'], [['zh-Hans-CN'], 'zh'], [['pt-BR'], 'pt'], [['ar-EG', 'de'], 'ar'],
                   [['xx-YY', 'de-AT'], 'de'], [['xx'], 'en'], [['yue-Hant-HK'], 'yue'], [['pcm-NG'], 'pcm']];
    const bad = cases.filter(([l, want]) => detect(l) !== want).map(([l, want]) => `${l} -> ${detect(l)} (erwartet ${want})`);
    delete navigator.languages; if (orig) Object.defineProperty(Navigator.prototype, 'languages', orig);
    log(!bad.length, 'Gerätesprache wird richtig erkannt' + (bad.length ? ': ' + bad.join('; ') : ''));

    // Gemerkte Wahl hat Vorrang
    document.getElementById('selLang').value = 'vi';
    document.getElementById('selLang').dispatchEvent(new Event('change'));
    log(localStorage.getItem('fotoCollage.lang') === 'vi' && A.detectLanguage() === 'vi', 'Gewählte Sprache wird gemerkt');
    localStorage.removeItem('fotoCollage.lang');

    // Endzustand für Screenshot: Arabisch mit ausgewähltem Foto
    A.setLanguage('ar'); A.setSelected(st.items[1]); await frame();
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
