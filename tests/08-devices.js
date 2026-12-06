'use strict';
/* Список устройств и токенов: устройство записывает себя, срок токена, предупреждения, напоминание отозвать
   токены удалённого сотрудника. Запуск: node tests/run.js 08 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, login, setup } = require('./lib');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const tick = p => zev(p, () => devTick());
const pullAll = async (...ps) => { for (const p of ps) { await zev(p, () => pull()); await p.waitForTimeout(1500); } };
const banner = async p => { await p.evaluate(() => clkTick()); return (await p.locator('#clk').isVisible()) ? await p.locator('#clkT').innerText() : ''; };
const openGh = p => zev(p, () => { ghOpen = false; document.getElementById('gToggle').click(); });
const openUsers = async p => { await p.evaluate(() => showTab('zapis')); await zev(p, () => { if (!uOpen) zApi.open('u'); }); await p.waitForTimeout(300); await zev(p, () => { renderUsers(); for (const id of ['usrD', 'dvD']) { const d = document.getElementById(id); if (d) d.open = true; } }); };

(async () => {
  const b = await chromium.launch();
  const CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');
  await zev(a, async () => { const id = uid(); state.users[id] = { id, name: 'Петров', role: 'sc', u: now() }; await setUserPw(id, 'petrov-1'); commit(); });
  await a.waitForTimeout(3000);

  // 1. владелец: название устройства и срок токена в «Синхронизации GitHub»
  await openGh(a);
  await zev(a, (e, d) => { document.getElementById('ghDevN').value = 'ПК ресепшн'; document.getElementById('ghExp').value = d; document.getElementById('ghSave').click(); }, day(60));
  await a.waitForTimeout(2000); await tick(a); await a.waitForTimeout(3000);
  let d = await zev(a, () => devMine());
  C('устройство владельца записано: название, срок, кто входил', d && d.n === 'ПК ресепшн' && d.exp.length === 10 && d.wn === 'Владелец');
  C('при долгом сроке предупреждения нет', !(await banner(a)));

  // 2. телефон Петрова с токеном на 5 дней
  const p = await dev(b, CUR.url);
  await login(p, 'petrov-1'); await openGh(p);
  C('поле «Пользователь» сразу заполнено именем вошедшего', await zev(p, () => document.getElementById('ghDevN').value) === 'Петров');
  await zev(p, (e, d) => { document.getElementById('ghExp').value = d; document.getElementById('ghSave').click(); }, day(5));
  await p.waitForTimeout(2000); await tick(p); await p.waitForTimeout(3000);
  C('в списке устройство Петрова записано под его именем', await zev(p, () => devMine().n === 'Петров' && devMine().auto === true));
  C('у Петрова предупреждение о своём токене', /на этом устройстве действует ещё \d+ дн\..*Попросите владельца/.test(await banner(p)));
  await pullAll(a);
  C('у владельца предупреждение о токене Петрова', /Скоро перестанут работать токены: Петров/.test(await banner(a)));
  await a.click('#clkX'); C('«Понятно» прячет его', !(await banner(a)));

  // 3. список в «Пользователях»: свёрнутый раздел после «Доступа к функциям»
  await a.evaluate(() => showTab('zapis')); await zev(a, () => { if (!uOpen) zApi.open('u'); renderUsers(); }); await a.waitForTimeout(300);
  C('«Устройства и токены» — свёрнутый раздел после «Доступа к функциям»', await zev(a, () => { const d = document.getElementById('dvD'), c = document.getElementById('accD'); return !!d && !d.open && !!c && (c.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }));
  await openUsers(a);
  const rows = await a.z.locator('.dvr').allInnerTexts();
  C('в списке оба устройства, кто входил и срок', rows.length === 2 && rows.some(r => /ПК ресепшн/.test(r) && /Владелец/.test(r)) && rows.some(r => /Петров/.test(r) && /Петров/.test(r) && /осталось/.test(r)));
  const pid = await zev(p, () => DEV_ID);
  // ввод даты с клавиатуры, год по цифре (так вводит человек; раньше после первой цифры год превращался в 0002)
  const d90 = day(90), inp = a.z.locator(`[data-dx="${pid}"]`);
  await inp.click(); await inp.press('ArrowLeft'); await inp.press('ArrowLeft'); await inp.press('ArrowLeft');
  await a.keyboard.type(d90.slice(5, 7) + d90.slice(8, 10) + d90.slice(0, 4), { delay: 120 });
  C('пока вводят дату, ничего не сохраняется и поле не пропадает', await zev(a, (e, id) => document.activeElement && document.activeElement.dataset.dx === id && state.dv[id].exp !== document.activeElement.value, pid));
  await a.keyboard.press('Enter'); await a.waitForTimeout(3500);  // Enter — ввод закончен (как и уход из поля)
  C('после ввода (Enter) сохранён полный год', await zev(a, (e, id) => state.dv[id].exp, pid) === d90);
  await pullAll(p);
  C('владелец продлил срок в списке — у Петрова предупреждения больше нет', !(await banner(p)) && (await zev(p, () => devMine().exp)).length === 10);
  await tick(p); await p.waitForTimeout(1000);
  C('устройство Петрова не затирает срок, указанный владельцем', await zev(p, (e, d) => devMine().exp === d, day(90)));

  // 4. истёкший токен
  await openUsers(a);
  const bad = a.z.locator(`[data-dx="${pid}"]`); await bad.fill('0027-12-15'); await bad.blur(); await a.waitForTimeout(500);
  C('год «0027» не принимается — подсказка и прежняя дата', /год — четыре цифры/.test(await zev(a, () => document.getElementById('uErr').textContent)) && await zev(a, (e, id) => state.dv[id].exp, pid) === d90);
  await openUsers(a);
  await a.z.locator(`[data-dx="${pid}"]`).fill(day(-1)); await a.z.locator(`[data-dx="${pid}"]`).blur(); await a.waitForTimeout(500);
  C('истёкший срок помечен', /истёк/.test(await a.z.locator('.dvr', { hasText: 'Петров' }).innerText()));

  // 5. удаление сотрудника — напоминание отозвать токены его устройств
  const uidP = await zev(a, () => Object.keys(state.users).find(k => state.users[k].name === 'Петров'));
  await openUsers(a);
  const del = a.z.locator(`[data-ud="${uidP}"]`); await del.click(); await del.click(); await a.waitForTimeout(800);
  const dt = await a.z.locator('#pwT').innerText();
  C('при удалении — «отзовите токены его устройств: «Петров»»', /Отзовите в GitHub токены его устройств: «Петров»/.test(dt));
  await zev(a, () => document.getElementById('pwNo').click()); await a.waitForTimeout(500);

  // 6. убрать устройство из списка
  await openUsers(a);
  const rm = a.z.locator(`[data-dd="${pid}"]`); await rm.click(); await a.z.locator(`[data-dd="${pid}"]`).click(); await a.waitForTimeout(500);
  C('устройство убрано из списка', !(await a.z.locator('.dvr', { hasText: 'Петров' }).count()) && /отозвать его токен/.test(await zev(a, () => document.getElementById('uErr').textContent)));

  noErrors([a, p]);
  await b.close(); finish();
})();
