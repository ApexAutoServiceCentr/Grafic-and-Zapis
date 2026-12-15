'use strict';
/* Список устройств и токенов: устройство записывает себя, срок токена, предупреждения, строка на пользователя
   со счётчиком устройств, «Удалить токен» (устройства отключаются, токен отзывается в GitHub). Запуск: node tests/run.js 08 */
const { chromium, ROOT, C, F, finish, noErrors, site, dev, zev, login, setup, dlg, revoked, dead } = require('./lib');
/* у устройства свой токен (по умолчанию у всех github_pat_x) */
const tok = t => `if(!localStorage.getItem('__tk')){localStorage.setItem('__tk','1');localStorage.setItem('shift-gh-token','${t}')}`;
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
  const p = await dev(b, CUR.url, [tok('github_pat_petrov')]);
  await login(p, 'petrov-1'); await openGh(p);
  C('поле «Пользователь» сразу заполнено именем вошедшего', await zev(p, () => document.getElementById('ghDevN').value) === 'Петров');
  await zev(p, (e, d) => { document.getElementById('ghExp').value = d; document.getElementById('ghSave').click(); }, day(5));
  await p.waitForTimeout(2000); await tick(p); await p.waitForTimeout(3000);
  C('в списке устройство Петрова записано под его именем', await zev(p, () => devMine().n === 'Петров' && devMine().auto === true));
  C('у Петрова предупреждение о своём токене', /на этом устройстве действует ещё \d+ дн\..*Попросите владельца/.test(await banner(p)));
  await pullAll(a);
  C('у владельца предупреждение о токене Петрова', /Скоро перестанут работать токены: Петров/.test(await banner(a)));
  await a.click('#clkX'); C('«Понятно» прячет его', !(await banner(a)));
  C('токен устройства лежит в данных только зашифрованным на ключ владельца', await zev(a, () => { const t = devList().find(x => x.n === 'Петров').tk, o = Object.keys(state.users).find(k => state.users[k].role === 'owner'); return !!t && !!t.f && Object.keys(t.w).join() === o && !JSON.stringify(state).includes('github_pat_petrov'); }));

  // второе устройство Петрова с тем же токеном — в списке одна строка со счётчиком
  const p2 = await dev(b, CUR.url, [tok('github_pat_petrov')]);
  await login(p2, 'petrov-1'); await tick(p2); await p2.waitForTimeout(3000);
  await pullAll(a);

  // 3. список в «Пользователях»: свёрнутый раздел после «Доступа к функциям»
  await a.evaluate(() => showTab('zapis')); await zev(a, () => { if (!uOpen) zApi.open('u'); renderUsers(); }); await a.waitForTimeout(300);
  C('«Устройства и токены» — свёрнутый раздел после «Доступа к функциям»', await zev(a, () => { const d = document.getElementById('dvD'), c = document.getElementById('accD'); return !!d && !d.open && !!c && (c.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }));
  await openUsers(a);
  const rows = await a.z.locator('.dvr').allInnerTexts();
  C('строка на пользователя: ПК владельца и Петров (одна, хотя устройств два)', rows.length === 2 && rows.some(r => /ПК ресепшн/.test(r) && /Владелец/.test(r) && /1 устройство/.test(r)) && rows.some(r => /Петров/.test(r) && /2 устройства/.test(r) && /осталось/.test(r)));
  const cnt = a.z.locator('.dvr', { hasText: 'Петров' }).locator('.dvc');
  C('подсказка счётчика скрыта, пока не навели', !(await cnt.locator('.tip').isVisible()));
  await cnt.hover();
  C('наведение на счётчик — подсказка с обоими устройствами', await cnt.locator('.tip').isVisible() && (await cnt.locator('.tip > span').count()) === 2);
  const pid = await zev(p, () => DEV_ID), pid2 = await zev(p2, () => DEV_ID), pk = 'петров';
  // ввод даты с клавиатуры, год по цифре (так вводит человек; раньше после первой цифры год превращался в 0002)
  const d90 = day(90), inp = a.z.locator(`[data-dx="${pk}"]`);
  await inp.click(); await inp.press('ArrowLeft'); await inp.press('ArrowLeft'); await inp.press('ArrowLeft');
  await a.keyboard.type(d90.slice(5, 7) + d90.slice(8, 10) + d90.slice(0, 4), { delay: 120 });
  C('пока вводят дату, ничего не сохраняется и поле не пропадает', await zev(a, (e, [k, id]) => document.activeElement && document.activeElement.dataset.dx === k && state.dv[id].exp !== document.activeElement.value, [pk, pid]));
  await a.keyboard.press('Enter'); await a.waitForTimeout(3500);  // Enter — ввод закончен (как и уход из поля)
  C('после ввода (Enter) полный год сохранён на обоих устройствах Петрова', await zev(a, (e, ids) => ids.map(id => state.dv[id].exp).join(), [pid, pid2]) === d90 + ',' + d90);
  await pullAll(p);
  C('владелец продлил срок в списке — у Петрова предупреждения больше нет', !(await banner(p)) && (await zev(p, () => devMine().exp)).length === 10);
  await tick(p); await p.waitForTimeout(1000);
  C('устройство Петрова не затирает срок, указанный владельцем', await zev(p, (e, d) => devMine().exp === d, day(90)));

  // 4. истёкший токен
  await openUsers(a);
  const bad = a.z.locator(`[data-dx="${pk}"]`); await bad.fill('0027-12-15'); await bad.blur(); await a.waitForTimeout(500);
  C('год «0027» не принимается — подсказка и прежняя дата', /год — четыре цифры/.test(await zev(a, () => document.getElementById('dvErr').textContent)) && await zev(a, (e, id) => state.dv[id].exp, pid) === d90);
  await openUsers(a);
  await a.z.locator(`[data-dx="${pk}"]`).fill(day(-1)); await a.z.locator(`[data-dx="${pk}"]`).blur(); await a.waitForTimeout(500);
  C('истёкший срок помечен', /истёк/.test(await a.z.locator('.dvr', { hasText: 'Петров' }).innerText()));

  // 5. «Удалить токен» у пользователя, чей токен приложению неизвестен (устройство прошлой версии)
  await zev(a, () => { state.dv.dOld = { n: 'Сидоров', k: 'Android · Chrome', who: 'x', wn: 'Сидоров', seen: now(), u: now() }; commit(); });
  await a.waitForTimeout(2000); await openUsers(a);
  await a.z.locator('[data-dd="сидоров"]').click(); await a.waitForTimeout(300);
  C('неизвестный токен: окно без пароля, «удалите его в GitHub вручную»', /Удалить токен «Сидоров»\? 1 устройство.*неизвестен.*вручную/.test(await a.z.locator('#pwT').innerText()) && !(await a.z.locator('#pwI').isVisible()));
  await a.z.locator('#pwOk').click(); await a.waitForTimeout(4000);
  C('устройство Сидорова отключено, в GitHub ничего не отправлялось', await zev(a, () => state.dv.dOld.kill === true) && !revoked.length && /Удалите токен «Сидоров» в GitHub вручную/.test(await zev(a, () => document.getElementById('dvErr').textContent)));
  C('номер отключённого устройства в файле открыто (rv)', (F('zapis.json').rv || []).includes('dOld'));

  // 6. «Удалить токен» Петрова: два устройства, токен отзывается в GitHub
  await openUsers(a);
  await a.z.locator('[data-dd="петров"]').click(); await a.waitForTimeout(300);
  C('спрашивает пароль владельца, говорит про 2 устройства', /Удалить токен «Петров»\? 2 устройства сразу отключатся.*Введите свой пароль/.test(await a.z.locator('#pwT').innerText()));
  await dlg(a, 'не-тот-пароль'); await a.waitForTimeout(1500);
  C('неверный пароль — ничего не удалено', /Пароль неверный/.test(await a.z.locator('#pwE').innerText()) && await zev(a, (e, id) => !state.dv[id].kill, pid));
  await dlg(a, 'owner-pass-1'); await a.waitForTimeout(5000);
  C('GitHub получил токен Петрова на отзыв — один раз и без авторизации', revoked.length === 1 && revoked[0].list.join() === 'github_pat_petrov' && !revoked[0].auth);
  C('строки Петрова больше нет, сообщение об отзыве', !(await a.z.locator('.dvr', { hasText: 'Петров' }).count()) && /Устройства «Петров» отключены\. GitHub отзывает токен/.test(await zev(a, () => document.getElementById('dvErr').textContent)));
  C('оба устройства Петрова в rv', ['dOld', pid, pid2].every(x => (F('zapis.json').rv || []).includes(x)));
  C('у владельца всё работает', await zev(a, () => canWrite && !!KEY && token === 'github_pat_x'));

  // устройство Петрова при следующей связи стирает токен и ключ
  await zev(p, () => pull()); await p.waitForTimeout(2500);
  C('телефон Петрова: «Доступ отключён», токена и ключа нет', /Доступ отключён/.test(await p.z.locator('#lockBox').innerText()) && await zev(p, (e, id) => !token && !KEY && !canWrite && !localStorage.getItem('shift-gh-token') && DEV_ID !== id, pid));
  C('устройство само тоже попросило GitHub отозвать свой токен', revoked.length === 2 && revoked[1].list.join() === 'github_pat_petrov' && !revoked[1].auth);
  C('на экране можно ввести новый токен', await p.z.locator('#ghLock #ghTok').count() === 1);
  // второе устройство не видело отметку и пытается обновить свою запись — отметка не затирается
  await zev(p2, () => { state.dv[DEV_ID].seen = 0; devTick(); }); await p2.waitForTimeout(4000);
  C('второе устройство Петрова тоже отключилось, отметка в файле осталась', await zev(p2, () => !token && !KEY) && (F('zapis.json').rv || []).includes(pid2));

  C('отметку «токен удалён» не перебивает более поздняя запись устройства (например, старой версии)', await zev(a, () => { const m = (x, y) => merge(Object.assign(emptyState(), { dv: x }), Object.assign(emptyState(), { dv: y })).dv.q; return !!m({ q: { del: true, kill: true, u: 1 } }, { q: { n: 'x', u: 2 } }).kill && !!m({ q: { n: 'x', u: 2 } }, { q: { del: true, kill: true, u: 1 } }).kill; }));
  C('отметку «токен удалён» помним год, обычные удалённые устройства — 90 дней', await zev(a, () => { const D = 864e5, s = Object.assign(emptyState(), { dv: { k100: { del: true, kill: true, u: now() - 100 * D }, k400: { del: true, kill: true, u: now() - 400 * D }, d100: { del: true, u: now() - 100 * D }, d30: { del: true, u: now() - 30 * D } } }); purge(s); return Object.keys(s.dv).sort().join() === 'd30,k100'; }));

  // 7. удаление сотрудника — подсказка удалить и его токен
  await zev(a, () => { const id = uid(); state.users[id] = { id, name: 'Козлов', role: 'sc', u: now() }; return setUserPw(id, 'kozlov-1').then(commit); });
  await a.waitForTimeout(2500);
  const k = await dev(b, CUR.url, [tok('github_pat_kozlov')]); await login(k, 'kozlov-1'); await tick(k); await k.waitForTimeout(3000); await pullAll(a);
  const uidK = await zev(a, () => Object.keys(state.users).find(k => state.users[k].name === 'Козлов'));
  await openUsers(a);
  const del = a.z.locator(`[data-ud="${uidK}"]`); await del.click(); await del.click(); await a.waitForTimeout(800);
  C('при удалении — «Удалите и его токен: «Удалить токен» у «Козлов»»', /Удалите и его токен: «Удалить токен» у «Козлов»/.test(await a.z.locator('#pwT').innerText()));
  await zev(a, () => document.getElementById('pwNo').click()); await a.waitForTimeout(500);

  // раздел «Пользователи» открывается отдельным окном; открытые в нём вкладки после закрытия окна сворачиваются
  const openAll = async () => { await zev(a, () => { spClose(); menuOpen = true; applyMenu(); document.getElementById('uToggle').click(); }); await a.waitForTimeout(300);
    for (const id of ['usrD', 'accD', 'dvD']) await a.z.locator('#' + id + ' > summary').click(); await a.waitForTimeout(200); };
  const opened = () => zev(a, () => ['usrD', 'accD', 'dvD'].filter(id => document.getElementById(id) && document.getElementById(id).open).join());
  await openAll();
  C('«Пользователи» — окно поверх страницы, меню закрыто', await zev(a, () => !document.getElementById('spRep').hidden && document.getElementById('spRep').contains(document.getElementById('usr')) && !menuOpen && document.getElementById('spTi').textContent === 'Пользователи'));
  C('вкладки раздела открыты', await opened() === 'usrD,accD,dvD');
  await zev(a, () => { applyMenu(); collapseMenuSections(); renderUsers(); }); await a.waitForTimeout(200);
  C('пока окно открыто, обновления вкладки не сворачивают и окно не закрывают', await opened() === 'usrD,accD,dvD' && await zev(a, () => !document.getElementById('spRep').hidden));
  await zev(a, () => document.getElementById('spX').click()); await a.waitForTimeout(200);
  C('✕ закрывает окно, раздел вернулся в меню', await zev(a, () => document.getElementById('spRep').hidden && document.getElementById('menu').parentNode.contains(document.getElementById('uBox')) && !document.getElementById('spRep').contains(document.getElementById('uBox'))));
  await zev(a, () => { menuOpen = true; applyMenu(); document.getElementById('uToggle').click(); }); await a.waitForTimeout(300);
  C('окно закрыли и открыли снова — все вкладки свёрнуты', await opened() === '');
  await openAll(); await zev(a, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await a.waitForTimeout(200);
  C('Esc закрывает окно', await zev(a, () => document.getElementById('spRep').hidden));
  // 8. токен Козлова удалили в GitHub (401) — его ПК сразу закрывает данные и уходит на вход
  await k.evaluate(() => showTab('grafik')); await k.waitForTimeout(500);
  C('до удаления токена Козлов работает', await zev(k, () => !!KEY && !!me() && canWrite) && await k.evaluate(() => cur) === 'grafik');
  dead.add('github_pat_kozlov');
  await zev(k, () => pull()); await k.waitForTimeout(2500);
  C('ПК Козлова: «Токен больше не действует», ключ, копия данных и токен стёрты', /Токен больше не действует/.test(await k.z.locator('#lockBox').innerText()) && await zev(k, () => !KEY && !token && !Object.keys(state.b).length && !localStorage.getItem('zap-cache') && !localStorage.getItem('shift-gh-token')));
  C('другие вкладки закрыты — открыт экран входа', await k.evaluate(() => cur) === 'zapis' && await zev(k, () => authState()) === 'out');
  // опечатка в новом токене на рабочем устройстве не выкидывает из программы
  await openGh(a);
  dead.add('github_pat_typo'); // до нажатия: иначе приложение может успеть обратиться к GitHub раньше, чем токен станет «недействующим»
  await zev(a, () => { document.getElementById('ghTok').value = 'github_pat_typo'; document.getElementById('ghSave').click(); });
  await a.waitForTimeout(3000);
  C('ошибочный новый токен: вход и ключ остаются, подсказка про токен', await zev(a, () => !!KEY && !!me() && token === 'github_pat_typo') && /GitHub не принял этот токен/.test(await a.z.locator('#ghBox').innerText()));

  noErrors([a, p, p2, k]);
  await b.close(); finish();
})();
