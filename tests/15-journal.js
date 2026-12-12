'use strict';
/* Журнал важных действий: что попадает (входы, неверные пароли, пользователи, доступ, удаления, настройки),
   что видит только разработчик, фильтры, слияние с других устройств, срок хранения, экранирование.
   Запуск: node tests/run.js 15 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup } = require('./lib');

/* вход за выбранного по имени сотрудника */
async function enter(p, name, pw) {
  const o = p.z.locator('#pwWho option', { hasText: name });
  await p.z.locator('#pwWho').selectOption(await o.first().getAttribute('value'));
  await p.z.locator('#pw1').fill(pw); await p.z.locator('#pwGo').click(); await p.waitForTimeout(3500);
}
const J = p => zev(p, () => jrList().map(e => ({ a: e.a, n: e.n, x: e.x, c: e.c || 1, d: e.d })));

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');
  const users = async () => { await zev(a, () => { if (!uOpen) zApi.open('u'); renderUsers(); document.getElementById('usrD').open = true; }); await a.waitForTimeout(300); };

  // добавить сотрудника, сменить роль, задать пароль
  await users();
  await zev(a, () => { document.getElementById('nuName').value = 'Петров'; document.getElementById('nuRole').value = 'sc'; document.getElementById('nuPw').value = 'petrov-1'; document.getElementById('nuGo').click(); });
  await a.waitForTimeout(2500);
  const pid = await zev(a, () => Object.keys(state.users).find(k => state.users[k].name === 'Петров'));
  await users();
  await zev(a, (_, id) => { const s = document.querySelector('[data-ur="' + id + '"]'); s.value = 'mc'; s.dispatchEvent(new Event('change', { bubbles: true })); }, pid);
  await a.waitForTimeout(500); await users();
  await zev(a, (_, id) => document.querySelector('[data-up="' + id + '"]').click(), pid); await a.waitForTimeout(400);
  await zev(a, () => { document.getElementById('pwI').value = 'Petrov-new7'; document.getElementById('pwI2').value = 'Petrov-new7'; document.getElementById('pwOk').click(); });
  await a.waitForTimeout(2500);

  // доступ к функциям, настройки (дважды — одна строка), удаление записи и обращения
  await users();
  await zev(a, () => { document.getElementById('accD').open = true; const c = document.querySelector('[data-af="fb"][data-r="sc"]'); c.checked = !c.checked; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await zev(a, () => { zApi.rename(0, 'Пост А'); zApi.rename(0, 'Пост Б'); });
  await zev(a, () => {
    state.b.b1 = { id: 'b1', date: '2027-01-15', post: 'p1', start: 600, len: 60, client: 'Иванов', car: 'Kia Rio', u: now() };
    state.o = state.o || {}; state.o.o1 = { id: 'o1', n: 3, t: Date.now(), client: 'Смирнов', why: 'стук', u: now() }; commit();
    edId = 'b1'; delArm = false; const d = document.getElementById('fDel'); d.click(); d.click();
    zApi.ob.del('o1');
  });
  await a.waitForTimeout(4000);

  let L = await J(a);
  const has = (act, re, who) => L.some(e => e.a === act && re.test(e.x) && (!who || e.n === who));
  C('добавление сотрудника', has('uadd', /^Петров · Сервисный консультант$/, 'Владелец'));
  C('смена роли «было → стало»', has('urole', /^Петров: Сервисный консультант → Мастер цеха$/));
  C('новый пароль сотруднику', has('upw', /^Петров$/));
  C('доступ к функциям — роль, функция, включено', has('acc', /^Сервисный консультант: «Отзывы и ошибки» — включено$/));
  C('правки настроек за полчаса — одной строкой со счётчиком', L.filter(e => e.a === 'cfg').length === 1 && L.find(e => e.a === 'cfg').c === 2 && has('cfg', /посты и сотрудники/));
  C('удаление записи — что именно удалено', has('bdel', /Иванов · Kia Rio/));
  C('удаление обращения', has('odel', /№3 .*Смирнов · стук/));
  C('у строк есть устройство', L.every(e => e.d));

  // другое устройство: Петров сначала ошибся паролем, потом вошёл
  const c2 = await dev(b, CUR.url);
  await enter(c2, 'Петров', 'wrong-pass');
  C('неверный пароль не пускает', !(await zev(c2, () => !!KEY)));
  await enter(c2, 'Петров', 'Petrov-new7');
  C('Петров вошёл', await zev(c2, () => !!KEY && me().name === 'Петров'));
  await c2.waitForTimeout(3500);
  C('не разработчик: кнопки журнала нет', !(await c2.z.locator('#jrToggle').isVisible()) && !(await zev(c2, () => getComputedStyle(document.getElementById('jrToggle')).display !== 'none')));
  await zev(c2, () => openJr());
  C('не разработчик: журнал не открывается', await zev(c2, () => document.getElementById('jrRep').hidden));

  await zev(a, async () => { await pull(); });
  L = await J(a);
  C('вход с другого устройства виден у разработчика', has('in', /^$/, 'Петров'));
  C('неверный пароль записан при следующем входе: за кого и сколько раз', has('bad', /^за «Петров» — 1 раз, первый /, 'Петров'));

  // повторный вход в тот же день на том же устройстве — та же строка, счётчик 2
  await zev(c2, () => doLogout()); await c2.waitForTimeout(1000);
  await enter(c2, 'Петров', 'Petrov-new7'); await c2.waitForTimeout(3500);
  await zev(a, async () => { await pull(); });
  L = await J(a);
  C('повторный вход за день — одна строка, 2 раза', L.filter(e => e.a === 'in' && e.n === 'Петров').length === 1 && L.find(e => e.a === 'in' && e.n === 'Петров').c === 2);

  // окно журнала у разработчика
  await zev(a, () => { menuOpen = true; applyMenu(); });
  C('у разработчика есть кнопка «Журнал действий»', await zev(a, () => getComputedStyle(document.getElementById('jrToggle')).display !== 'none'));
  await zev(a, () => document.getElementById('jrToggle').click());
  const body = () => a.z.locator('#jrBody').innerText();
  let t = await body();
  C('журнал открылся, видны действия и даты', await zev(a, () => !document.getElementById('jrRep').hidden) && /удалил\(а\) запись: .*Иванов/.test(t) && /сменил\(а\) роль/.test(t) && /неверный пароль/.test(t));
  await zev(a, () => document.querySelector('#jrG [data-g="del"]').click()); t = await body();
  C('фильтр «Удаления»', /удалил\(а\) запись/.test(t) && /удалил\(а\) обращение/.test(t) && !/сменил\(а\) роль/.test(t) && !/вход/.test(t));
  await zev(a, () => document.querySelector('#jrG [data-g=""]').click());
  await zev(a, (_, id) => { const s = document.getElementById('jrW'); s.value = id; s.dispatchEvent(new Event('change')); }, pid); t = await body();
  C('фильтр по сотруднику', /Петров/.test(t) && !/Владелец/.test(t) && /вход/.test(t));
  await zev(a, () => { const s = document.getElementById('jrW'); s.value = ''; s.dispatchEvent(new Event('change')); });

  // текст из данных не исполняется как разметка
  await zev(a, () => { jr('bdel', '<img src=x onerror="window.__x=1">'); renderJr(); });
  C('текст строки экранирован', await zev(a, () => !document.querySelector('#jrBody img') && !window.__x && /<img src=x/.test(document.getElementById('jrBody').innerText)));

  // срок хранения: входы — 60 дней, остальное — год
  const pr = await zev(a, () => {
    const t = now(), D = 864e5;
    state.jr.old1 = { id: 'old1', t: t - 70 * D, t0: t - 70 * D, w: UID, n: 'Владелец', a: 'in', x: '', d: 'x' };
    state.jr.old2 = { id: 'old2', t: t - 100 * D, t0: t - 100 * D, w: UID, n: 'Владелец', a: 'bdel', x: 'старое', d: 'x' };
    state.jr.old3 = { id: 'old3', t: t - 400 * D, t0: t - 400 * D, w: UID, n: 'Владелец', a: 'udel', x: 'очень старое', d: 'x' };
    purge(state); return ['old1', 'old2', 'old3'].map(k => !!state.jr[k]);
  });
  C('вход старше 60 дней удалён, удаление записи за 100 дней осталось, строка старше года удалена', !pr[0] && pr[1] && !pr[2]);

  await zev(a, () => document.getElementById('jrX').click());
  C('журнал закрывается', await zev(a, () => document.getElementById('jrRep').hidden));

  noErrors([a, c2]);
  await b.close(); CUR.close(); finish();
})();
