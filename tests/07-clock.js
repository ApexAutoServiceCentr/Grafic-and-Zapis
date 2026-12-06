'use strict';
/* Неверные часы устройства: время правок берётся с сайта, запись «из будущего» исправляется, предупреждение о часах.
   Запуск: node tests/run.js 07 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, login, setup } = require('./lib');
const DAY = 864e5, MIN = 60000;
/* часы устройства сдвинуты на off мс (сайт и GitHub при этом отвечают с верным временем) */
const skew = off => `Date.now=(d=>()=>d()+(${off}))(Date.now.bind(Date))`;
const rec = (p, id) => zev(p, async (e, id) => { await pull(); const r = state.b[id]; return r ? { u: r.u, client: r.client } : null; }, id);
const edit = (p, id, client) => zev(p, (e, [id, client]) => { const r = state.b[id] || { id, date: '2026-12-06', phone: '77000000000' }; state.b[id] = Object.assign({}, r, { client, u: now() }); commit(); }, [id, client]);
const near = (u, ms) => Math.abs(u - Date.now()) < (ms || 2 * MIN);

(async () => {
  const b = await chromium.launch();
  const CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');
  await zev(a, async () => { for (const [n, pw] of [['Петров', 'petrov-1'], ['Сидоров', 'sidorov-1']]) { const id = uid(); state.users[id] = { id, name: n, role: 'sc', u: now() }; await setUserPw(id, pw); } commit(); });
  await a.waitForTimeout(3000);
  C('часы в порядке: поправки нет, предупреждения нет', await zev(a, () => CLK.known && CLK.off === 0) && !(await a.locator('#clk').isVisible()));

  // 1. устройство со спешащими на 3 дня часами
  const fast = await dev(b, CUR.url, [skew(3 * DAY)]);
  await login(fast, 'petrov-1');
  C('спешащие часы замечены (поправка ≈ −3 дня)', await zev(fast, () => CLK.known && Math.abs(CLK.off + 3 * 864e5) < 60000));
  await edit(fast, 'r1', 'Запись с быстрого устройства'); await fast.waitForTimeout(3500);
  let r = await rec(a, 'r1');
  C('правка со спешащего устройства — с точным временем, а не через 3 дня', r && r.client === 'Запись с быстрого устройства' && near(r.u));
  await fast.waitForTimeout(5000);
  const ft = await fast.locator('#clkT').innerText().catch(() => '');
  C('предупреждение «спешат на 3 дн.»', await fast.locator('#clk').isVisible() && /спешат на 3 дн/.test(ft));

  // 2. устройство с отстающими на 2 дня часами правит после него — его правка побеждает
  const slow = await dev(b, CUR.url, [skew(-2 * DAY)]);
  await login(slow, 'sidorov-1'); await slow.waitForTimeout(5000);
  C('предупреждение «отстают на 2 дн.»', /отстают на 2 дн/.test(await slow.locator('#clkT').innerText().catch(() => '')));
  await edit(slow, 'r1', 'Исправлено на медленном устройстве'); await slow.waitForTimeout(3500);
  r = await rec(a, 'r1');
  C('более поздняя правка с отстающего устройства не теряется', r && r.client === 'Исправлено на медленном устройстве' && near(r.u));
  await slow.click('#clkX'); C('«Понятно» убирает предупреждение', !(await slow.locator('#clk').isVisible()));

  // 3. запись «из будущего» (так писала старая версия на спешащем устройстве) исправляется
  await zev(fast, () => { CLK.known = false; CLK.off = 0; });           // как будто поправки нет: время = часы устройства
  await edit(fast, 'r2', 'Из будущего'); await zev(fast, () => { CLK.known = true; CLK.off = -3 * 864e5; }); await fast.waitForTimeout(3500);
  await zev(a, () => pull()); await a.waitForTimeout(3500);
  r = await rec(a, 'r2');
  C('время из будущего заменено текущим и сохранено', r && r.client === 'Из будущего' && near(r.u));
  await edit(a, 'r2', 'Исправил владелец'); await a.waitForTimeout(3500);
  r = await rec(slow, 'r2');
  C('после этого запись можно исправить (правка владельца не перекрыта)', r && r.client === 'Исправил владелец');

  // 4. сайт не ответил — точное время неизвестно: ничего не «исправляем» по часам самого устройства
  const off = await dev(b, CUR.url, [skew(-2 * DAY), "window.fetch=(f=>(u,o)=>String(u).includes('clk=')?Promise.reject(new Error('нет сети')):f(u,o))(window.fetch)"]);
  await login(off, 'petrov-1'); await off.waitForTimeout(4000);
  C('без ответа сайта поправки нет', await zev(off, () => !CLK.known && CLK.off === 0));
  C('и свежие записи других не считаются «будущими»', await zev(off, () => state.b.r2 && state.b.r2.client === 'Исправил владелец' && fixFuture(JSON.parse(JSON.stringify(state))) === 0));

  noErrors([a, fast, slow, off]);
  await b.close(); finish();
})();
