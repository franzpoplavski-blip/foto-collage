// The offline list of the service worker must match the files that index.html loads.
(async () => {
  const out = [];
  const log = (ok, msg) => out.push((ok ? 'PASS ' : 'FAIL ') + msg);
  try {
    const loaded = [...document.querySelectorAll('script[src], link[rel=stylesheet]')]
      .map(el => './' + (el.getAttribute('src') || el.getAttribute('href')));
    // Loading sw.js as a normal script only defines ASSETS; its event listeners never fire on a page.
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'sw.js'; s.onload = resolve; s.onerror = () => reject(new Error('sw.js not found'));
      document.head.appendChild(s);
    });
    const code = ASSETS.filter(f => /\.(js|css)$/.test(f));
    const missing = loaded.filter(f => !code.includes(f)), extra = code.filter(f => !loaded.includes(f));
    log(loaded.length > 0 && !missing.length, `Every loaded file is available offline ${missing.join(' ')}`);
    log(!extra.length, `The offline list has no file that index.html does not load ${extra.join(' ')}`);
  } catch (e) { out.push('ERROR ' + e.message + '\n' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'testout'; pre.textContent = out.join('\n'); pre.style.display = 'none';
  document.body.appendChild(pre);
})();
