'use strict';
/* Без постоянных частых таймеров: вкладки обновляются по сигналу «Записи» (apex-data), а не проверкой каждые 0,25–1,5 с.
   Проверяем, что частых таймеров нет и что вкладки при этом откликаются сразу. Запуск: node tests/run.js 19 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup, login } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  /* запоминаем периоды всех setInterval во всех вкладках */
  const a = await dev(b, CUR.url, [() => { const s = window.setInterval; window.__iv = []; window.setInterval = function (f, ms) { window.__iv.push(+ms || 0); return s.apply(this, arguments); }; }]);
  await setup(a, 'Владелец', 'owner-pass-1');
  await a.evaluate(() => showTab('obr')); await a.waitForTimeout(800);
  const iv = await a.evaluate(() => { const r = { index: window.__iv.slice() }; for (const id of ['fg', 'fo', 'fz', 'fr', 'fc']) { try { r[id] = document.getElementById(id).contentWindow.__iv.slice(); } catch (e) { r[id] = null; } } return r; });
  const fast = Object.entries(iv).flatMap(([k, v]) => (v || []).filter(ms => ms < 1000).map(ms => k + ':' + ms));
  C('нет таймеров чаще раза в секунду' + (fast.length ? ': ' + fast.join(', ') : ''), fast.length === 0 && Object.values(iv).every(Boolean));

  const fo = a.frameLocator('#fo');
  // индикатор связи во вкладке «Обращения» повторяет «Запись» сразу
  await zev(a, () => { stMsg = 'проверка связи'; setSt(); });
  await a.waitForTimeout(400);
  C('индикатор связи в «Обращениях» обновился сразу (за 0,4 с)', (await fo.locator('#syncDot').getAttribute('title')) === 'проверка связи');
  await zev(a, () => { stMsg = ''; setSt(); });

  // меню «Обращений»: пункты по правам — при входе видны
  C('кнопка «Меню» в «Обращениях» видна после входа', !(await fo.locator('#menuB').evaluate(e => e.hidden)));

  // выход: общая страница сразу возвращает на «Запись», меню в «Обращениях» прячется
  await zev(a, () => zApi.logout()); await a.waitForTimeout(500);
  C('после выхода — сразу вкладка «Запись» (за 0,5 с)', await a.evaluate(() => cur === 'zapis'));
  C('после выхода кнопка «Меню» в «Обращениях» спрятана', await fo.locator('#menuB').evaluate(e => e.hidden));

  // вход: просились в «Обращения» — после входа сразу туда
  await a.evaluate(() => showTab('obr')); await a.waitForTimeout(200);
  await login(a, 'owner-pass-1');
  C('после входа открылась вкладка, куда просились', await a.evaluate(() => cur === 'obr'));

  noErrors([a]);
  await b.close(); CUR.close(); finish();
})();
