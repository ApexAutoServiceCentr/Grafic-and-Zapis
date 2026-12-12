'use strict';
/* Сайт не открывается внутри чужой страницы (защита от подмены нажатий — «кликджекинга»):
   встроенный в чужой сайт, он прячется. Внутри своей общей страницы вкладки работают как обычно.
   Запуск: node tests/run.js 13 */
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium, ROOT, C, finish, noErrors, site, dev } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  // «чужой» сайт — другой адрес (127.0.0.1 вместо localhost), встраивает наши страницы
  const EV = fs.mkdtempSync(path.join(os.tmpdir(), 'evil-'));
  const pages = ['index.html', 'zapis.html', 'grafik.html', 'obr.html', 'rem.html', 'cli.html'];
  fs.writeFileSync(path.join(EV, 'index.html'), '<!DOCTYPE html><meta charset="utf-8"><h1>чужой сайт</h1>' +
    pages.map((p, i) => `<iframe id="f${i}" src="${CUR.url}${p}" width="400" height="300"></iframe>`).join('') +
    `<iframe id="sb" sandbox="allow-scripts allow-same-origin" src="${CUR.url}index.html"></iframe>`);
  const E = await site(EV), evilUrl = E.url.replace('localhost', '127.0.0.1');

  const c = await b.newContext(), p = await c.newPage();
  await p.goto(evilUrl + 'index.html'); await p.waitForTimeout(3000);
  C('чужая страница осталась на месте (не перебросило)', p.url().startsWith(evilUrl));
  // все наши страницы внутри чужой (и вложенные в них вкладки) спрятаны
  const shown = [], seen = new Set();
  for (const f of p.frames().filter(f => f !== p.mainFrame())) {
    const name = f.url().replace(CUR.url, '').replace(/[?#].*$/, ''); seen.add(name);
    if ((await f.evaluate(() => getComputedStyle(document.documentElement).display).catch(() => '?')) !== 'none') shown.push(name);
  }
  C('внутри чужой страницы спрятаны все ' + pages.length + ' страниц' + (shown.length ? ' — видны: ' + shown.join(', ') : ''), !shown.length && pages.every(x => seen.has(x)));

  // своя общая страница: вкладки видны и работают
  const a = await dev(b, CUR.url);
  const own = await a.evaluate(() => [getComputedStyle(document.documentElement).display, ...['fz', 'fg'].map(id => { const d = document.getElementById(id).contentDocument; return d && getComputedStyle(d.documentElement).display; })]);
  C('своя общая страница и её вкладки видны', own.every(x => x && x !== 'none'));
  C('вход на своей странице показан', await a.z.locator('#pwName, #pw1').first().isVisible());
  // страница вкладки, открытая сама по себе, уходит на общую страницу (как раньше)
  const q = await c.newPage(); await q.goto(CUR.url + 'zapis.html'); await q.waitForTimeout(1500);
  C('zapis.html сама по себе — переход на общую страницу', /index\.html#zapis$/.test(q.url()));

  noErrors([a]);
  fs.rmSync(EV, { recursive: true, force: true });
  await b.close(); CUR.close(); E.close(); finish();
})();
