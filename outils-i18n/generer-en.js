// cartes en anglais : même gabarit (carte.html) que les cartes françaises, texte traduit par i18n.js
// usage : node generer-en.js <site> <dossier outil> <sortie png>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [site, outil, sortie] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 372, height: 520 }, deviceScaleFactor: 2 });
  await ctx.addInitScript("try { localStorage.setItem('div-langue', 'en'); } catch (e) {} window.I18N_SANS_DRAPEAU = true;");
  await ctx.addInitScript({ path: path.join(site, 'i18n-en.js') }); await ctx.addInitScript({ path: path.join(site, 'i18n.js') });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
  fs.mkdirSync(sortie, { recursive: true }); const restes = new Set();
  for (const f of fs.readdirSync(outil).filter(x => x.endsWith('.json')).sort()) {
    const F = JSON.parse(fs.readFileSync(path.join(outil, f)));
    for (const camp of ['B', 'R']) {
      const d = { ...F, ...(F[camp] || {}), camp }; d.img = 'file://' + path.resolve(outil, '..', 'images', d.img);
      await p.goto('about:blank'); await p.goto('file://' + path.join(outil, 'carte.html') + '#' + encodeURIComponent(JSON.stringify(d)));
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
      (await p.evaluate(() => [...I18N.manquants])).forEach(x => restes.add(x));
      await p.locator('#c').screenshot({ path: path.join(sortie, `${F.id}-${camp === 'B' ? 'bleu' : 'rouge'}.png`), omitBackground: true });
    }
  }
  console.log('restes :', [...restes].filter(x => !/^\d+ ?h$|^[A-Z0-9-]+$/.test(x)), err); await b.close();
})();
