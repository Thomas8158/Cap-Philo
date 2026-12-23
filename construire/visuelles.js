// Relie les idées à la bulle centrale, puis enregistre chaque fiche en PDF et en image. Appelé par visuelles.py.
const { chromium } = require('playwright');
const [source, sortie, ...notions] = process.argv.slice(2);

function relier() {
  const cadre = document.querySelector('main').getBoundingClientRect(), svg = document.querySelector('main svg');
  const c = document.querySelector('.centre').getBoundingClientRect(), x0 = c.x + c.width / 2 - cadre.x, y0 = c.y + c.height / 2 - cadre.y, r = c.width / 2 - 2;
  svg.setAttribute('viewBox', `0 0 ${cadre.width} ${cadre.height}`);
  svg.innerHTML = [...document.querySelectorAll('.idee')].map((b, i) => {
    const e = b.getBoundingClientRect(), gauche = i < 3, x = (gauche ? e.right : e.left) - cadre.x, y = e.y + e.height / 2 - cadre.y;
    const a = [-52, 0, 52][i % 3] * Math.PI / 180, x1 = x0 + (gauche ? -1 : 1) * r * Math.cos(a), y1 = y0 + r * Math.sin(a), m = (x + x1) / 2;
    return `<path d="M${x} ${y}C${m} ${y} ${m} ${y1} ${x1} ${y1}"/><circle cx="${x}" cy="${y}" r="4.5"/>`;
  }).join('');
}

(async () => {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  let trop = 0;
  for (const n of notions) {
    await page.goto(`file://${source}/${n}.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(relier);
    // Une fiche trop pleine se couperait en bas : on le dit au lieu de l'enregistrer telle quelle.
    const exces = await page.evaluate(() => Math.max(document.body.scrollHeight - document.body.clientHeight, ...[...document.querySelectorAll('.cote')].map(c => c.scrollHeight - document.querySelector('main').clientHeight)));
    if (exces > 1) { console.log(`${n} : ${exces} px de trop`); trop++; }
    await page.screenshot({ path: `${source}/${n}.png` });
    await page.pdf({ path: `${sortie}/${n}.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true });
  }
  await navigateur.close();
  process.exit(trop ? 1 : 0);
})();
