// Top bar: one row on a desktop in every language, and arrows where it can be swiped.
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  const el = id => document.getElementById(id);
  try {
    const A = window.CollageApp, bar = el('topBar'), app = el('app');
    const rows = () => Math.round((bar.offsetHeight - 9) / 48);   // 40 px per row, 8 px gap
    const label = () => bar.querySelector('.lbl.wide').offsetWidth > 0;

    app.style.width = '1280px';
    const wrapped = [];
    for (const [code] of A.LANGS) { A.setLanguage(code); await frame(); if (rows() !== 1) wrapped.push(code); }
    log(!wrapped.length, `1280 px: one row in every language ${wrapped.join(' ')}`);

    A.setLanguage('de');
    app.style.width = '1800px'; await frame();
    log(rows() === 1 && label(), '1800 px: one row with all labels');
    app.style.width = '1280px'; await frame();
    log(rows() === 1 && !label(), '1280 px: gets narrower without a new language');
    app.style.width = '820px'; await frame();
    log(rows() === 2, `820 px (tablet): two rows, not more (${rows()})`);

    // Without the media query of a phone: switch on swiping by hand.
    Object.assign(bar.style, { flexWrap: 'nowrap', overflowX: 'auto' });
    app.style.width = '390px';
    for (const code of ['de', 'ar']) {
      A.setLanguage(code); bar.scrollLeft = 0; bar.dispatchEvent(new Event('scroll')); await frame();
      const atStart = el('btnBarStart').hidden && !el('btnBarEnd').hidden;
      el('btnBarEnd').click();
      for (let i = 0; i < 100 && el('btnBarStart').hidden; i++) await frame();
      const moved = !el('btnBarStart').hidden;
      bar.scrollTo({ left: (code === 'ar' ? -1 : 1) * bar.scrollWidth, behavior: 'instant' }); await frame();
      const atEnd = !el('btnBarStart').hidden && el('btnBarEnd').hidden;
      log(atStart && moved && atEnd, `${code}: the arrows show where the bar goes on (start ${atStart}, moved ${moved}, end ${atEnd})`);
    }
    bar.style.flexWrap = bar.style.overflowX = ''; app.style.width = '1280px'; A.setLanguage('de'); await frame();
    log(el('btnBarStart').hidden && el('btnBarEnd').hidden, 'No arrows when everything is visible');
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
