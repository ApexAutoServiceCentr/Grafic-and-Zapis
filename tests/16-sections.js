'use strict';
/* «Сотрудники и посты», «Режим работы», «Шаблоны сообщений клиенту» и «Пользователи» открываются отдельным окном
   поверх страницы (как отчёты и «Отзывы и ошибки»), закрываются ✕ и Esc, раздел возвращается в меню.
   Запуск: node tests/run.js 16 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, gev, setup, login } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');
  await zev(a, async () => { const id = uid(); state.users[id] = { id, name: 'Петров', role: 'sc', u: now() }; await setUserPw(id, 'petrov-1'); commit(); });
  await a.evaluate(() => showTab('zapis')); await a.waitForTimeout(300);

  const zWin = () => zev(a, () => ({ open: !document.getElementById('spRep').hidden, t: document.getElementById('spTi').textContent, menu: menuOpen }));
  const gWin = () => gev(a, () => ({ open: !document.getElementById('spRep').hidden, t: document.getElementById('spTi').textContent, menu: !document.getElementById('menuPanel').hidden }));

  // «Шаблоны сообщений клиенту» во вкладке записи
  await zev(a, () => { menuOpen = true; applyMenu(); document.getElementById('msToggle').click(); }); await a.waitForTimeout(300);
  let w = await zWin();
  C('шаблоны: окно открыто, меню закрыто', w.open && w.t === 'Шаблоны сообщений клиенту' && !w.menu);
  C('шаблоны: в окне — сам раздел (поля шаблонов)', await zev(a, () => document.getElementById('spB').contains(document.getElementById('msgS')) && !!document.querySelector('#spB textarea') && document.getElementById('msBox').style.display !== 'none'));
  await zev(a, () => document.getElementById('spX').click());
  C('шаблоны: ✕ закрывает, раздел вернулся в меню и скрыт', await zev(a, () => document.getElementById('spRep').hidden && document.getElementById('menu').contains(document.getElementById('msBox')) && document.getElementById('msBox').style.display === 'none'));
  C('кнопки меню без стрелок «▸»', await zev(a, () => ['uToggle', 'msToggle'].every(id => !/[▸▾]/.test(document.getElementById(id).textContent))));

  // «Сотрудники и посты» из меню записи — переход во вкладку графика и окно там
  await zev(a, () => { menuOpen = true; applyMenu(); document.getElementById('goStaff').click(); }); await a.waitForTimeout(800);
  w = await gWin();
  C('сотрудники и посты: вкладка «График», окно открыто', await a.evaluate(() => cur) === 'grafik' && w.open && w.t === 'Сотрудники и посты' && !w.menu);
  C('сотрудники и посты: в окне посты и сотрудники', await gev(a, () => document.getElementById('spB').contains(document.getElementById('set')) && document.getElementById('setBox').style.display !== 'none' && /Посты/.test(document.getElementById('set').innerText)));
  await gev(a, () => { menuSet(true); menuSet(false); collapseAll(); }); await a.waitForTimeout(200);
  C('сотрудники и посты: меню открыли и закрыли — окно не пострадало', (await gWin()).open && await gev(a, () => document.getElementById('setBox').style.display !== 'none'));
  await gev(a, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await a.waitForTimeout(200);
  C('сотрудники и посты: Esc закрывает, раздел вернулся в меню и скрыт', await gev(a, () => document.getElementById('spRep').hidden && document.getElementById('menuPanel').contains(document.getElementById('setBox')) && document.getElementById('setBox').style.display === 'none'));

  // «Режим работы» из меню самой вкладки графика
  await gev(a, () => { menuSet(true); document.getElementById('mToggle').click(); }); await a.waitForTimeout(400);
  w = await gWin();
  C('режим работы: окно открыто, меню закрыто', w.open && w.t === 'Режим работы' && !w.menu);
  C('режим работы: в окне часы работы', await gev(a, () => document.getElementById('spB').contains(document.getElementById('modeSet')) && /Рабочий день/.test(document.getElementById('modeSet').innerText)));
  // из окна в другое: «Сотрудники и посты» поверх — прежний раздел вернулся на место
  await gev(a, () => openSec('s')); await a.waitForTimeout(300);
  C('другой раздел: в окне сотрудники, режим работы вернулся в меню', (await gWin()).t === 'Сотрудники и посты' && await gev(a, () => document.getElementById('menuPanel').contains(document.getElementById('modeBox')) && document.getElementById('modeBox').style.display === 'none'));
  await gev(a, () => document.getElementById('spX').click());
  C('кнопки графика без стрелок', await gev(a, () => ['sToggle', 'mToggle'].every(id => !/[▸▾]/.test(document.getElementById(id).textContent))));

  // «Пользователи ↗» из меню графика — окно во вкладке записи
  await gev(a, () => { menuSet(true); document.getElementById('goUsers').click(); }); await a.waitForTimeout(600);
  w = await zWin();
  C('пользователи из графика: вкладка записи, окно открыто', await a.evaluate(() => cur) === 'zapis' && w.open && w.t === 'Пользователи');
  await zev(a, () => spClose());

  // «Режим работы ↗» из меню записи
  await zev(a, () => { menuOpen = true; applyMenu(); document.getElementById('goMode').click(); }); await a.waitForTimeout(800);
  C('режим работы из записи: окно во вкладке графика', (await gWin()).t === 'Режим работы' && (await gWin()).open);
  await gev(a, () => spClose());

  // выход — окно закрывается
  await zev(a, () => { menuOpen = true; applyMenu(); document.getElementById('uToggle').click(); }); await a.waitForTimeout(300);
  await zev(a, () => doLogout()); await a.waitForTimeout(500);
  C('выход: окно «Пользователи» закрыто', await zev(a, () => document.getElementById('spRep').hidden));

  // консультант: ни одно из окон не открывается
  const p = await dev(b, CUR.url);
  await login(p, 'petrov-1'); await p.evaluate(() => showTab('zapis')); await p.waitForTimeout(300);
  await zev(p, () => { spOpen('u'); spOpen('ms'); });
  C('консультант: «Пользователи» и «Шаблоны» не открываются', await zev(p, () => document.getElementById('spRep').hidden));
  await p.frameLocator('#fg').locator('body').evaluate(() => { spOpen('s'); spOpen('m'); });
  C('консультант: «Сотрудники и посты» и «Режим работы» не открываются', await p.frameLocator('#fg').locator('body').evaluate(() => document.getElementById('spRep').hidden));

  noErrors([a, p]);
  await b.close(); CUR.close(); finish();
})();
