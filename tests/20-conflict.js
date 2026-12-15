'use strict';
/* Одновременные правки одной записи: в открытой форме и при синхронизации (правки, сделанные без связи).
   Разные поля объединяются, одно и то же поле — вопрос (в форме) или предупреждение (при синхронизации).
   Запуск: node tests/run.js 20 */
const { chromium, ROOT, C, F, finish, noErrors, site, dev, zev, setup, login } = require('./lib');

const until = async (fn, ms = 20000) => { const t = Date.now(); for (;;) { let v; try { v = await fn(); } catch (e) { v = false; } if (v || Date.now() - t > ms) return v; await new Promise(r => setTimeout(r, 250)); } };

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url); await setup(a, 'Владелец', 'owner-pass-1');
  await a.setViewportSize({ width: 1440, height: 900 });
  await zev(a, async () => {
    const id = uid(); state.users[id] = { id, name: 'Петров', role: 'sc', u: now() }; await setUserPw(id, 'petrov-1');
    const d = iso(new Date()), P = state.cfg.posts.map(p => p.id);
    for (const k of ['r1', 'r2', 'r3', 'r4', 'r5']) state.b[k] = { id: k, date: d, post: P[0], start: { r1: 540, r2: 600, r3: 660, r4: 720, r5: 840 }[k], len: 60, type: 'rm', src: 'call', client: 'Клиент ' + k, phone: '77010000001', brand: 'Kia', model: 'Rio', year: '2020', plate: 'A1' + k, status: 'zap', u: now(), h: [{ t: now(), u: UID, n: 'Владелец', a: 'c' }] };
    commit(); await syncNow();
  });
  const p = await dev(b, CUR.url); await p.setViewportSize({ width: 1440, height: 900 }); await login(p, 'petrov-1');
  /* получить данные сразу: отложенная отправка (syncTimer) иначе не даёт pull() сработать */
  for (const pg of [a, p]) await zev(pg, () => { window.tpull = async () => { clearTimeout(syncTimer); syncTimer = null; if (dirty) await syncNow(); await pull(); }; });
  await zev(p, () => tpull()); await p.waitForTimeout(800);
  C('у Петрова есть записи', await zev(p, () => !!state.b.r1 && !!state.b.r5));

  /* правка записи через форму: открыть, поменять поля, сохранить */
  const edit = (pg, id, f) => zev(pg, async (_, [id, f]) => { openForm(state.b[id]); for (const k in f) sv(k, f[k]); document.getElementById('fSave').click(); await syncNow(); }, [id, f]);
  const sync = async pg => { await zev(pg, async () => { await tpull(); await syncNow(); }); await pg.waitForTimeout(300); };

  // 1. форма открыта у Петрова, владелец меняет время — в форме сразу пишется; Петров меняет комментарий — объединяется без вопроса
  await zev(p, () => openForm(state.b.r1));
  await edit(a, 'r1', { fStart: 900 });
  await zev(p, () => tpull()); await p.waitForTimeout(500);
  const note = await zev(p, () => { const e = document.getElementById('fCf'); return e.hidden ? '' : e.textContent; });
  C('в открытой форме: «только что изменил(а) Владелец: Время приезда»', /только что изменил\(а\) Владелец: Время приезда/.test(note));
  await zev(p, async () => { sv('fDesc', 'комментарий Петрова'); document.getElementById('fSave').click(); await new Promise(r => setTimeout(r, 300)); });
  let r = await zev(p, () => ({ start: state.b.r1.start, desc: state.b.r1.desc, open: dlg.open, ask: !document.getElementById('pwM').hidden }));
  C('разные поля — без вопроса, объединено: время владельца и комментарий Петрова', r.start === 900 && r.desc === 'комментарий Петрова' && !r.open && !r.ask);

  // 2. одно и то же поле: вопрос, «Оставить Владелец» — значение владельца
  await zev(p, async () => { await syncNow(); openForm(state.b.r2); });
  await edit(a, 'r2', { fDesc: 'от владельца' });
  await zev(p, () => tpull()); await p.waitForTimeout(300);
  await zev(p, () => { sv('fDesc', 'от Петрова'); document.getElementById('fSave').click(); }); await p.waitForTimeout(300);
  const q = await zev(p, () => ({ ask: !document.getElementById('pwM').hidden, t: document.getElementById('pwT').textContent, body: document.getElementById('pwB').textContent, ok: document.getElementById('pwOk').textContent, no: document.getElementById('pwNo').textContent }));
  C('одно поле — вопрос «Владелец тоже изменил(а) эту запись»', q.ask && /Владелец тоже изменил/.test(q.t) && /Комментарий: у вас — от Петрова; Владелец — от владельца/.test(q.body));
  C('кнопки «Оставить мои» / «Оставить: Владелец»', q.ok === 'Оставить мои' && q.no === 'Оставить: Владелец');
  await zev(p, () => document.getElementById('pwNo').click()); await p.waitForTimeout(300);
  r = await zev(p, () => ({ desc: state.b.r2.desc, open: dlg.open }));
  C('«Оставить Владелец» — комментарий владельца, форма закрыта', r.desc === 'от владельца' && !r.open);
  // то же, «Оставить мои»
  await zev(p, async () => { await syncNow(); openForm(state.b.r2); });
  await edit(a, 'r2', { fDesc: 'владелец снова' });
  await zev(p, () => tpull()); await p.waitForTimeout(300);
  await zev(p, () => { sv('fDesc', 'Петров снова'); document.getElementById('fSave').click(); }); await p.waitForTimeout(300);
  await zev(p, () => document.getElementById('pwOk').click()); await p.waitForTimeout(300);
  C('«Оставить мои» — комментарий Петрова', await zev(p, () => state.b.r2.desc === 'Петров снова'));
  // Esc — ничего не сохраняется, форма остаётся открытой
  await zev(p, async () => { await syncNow(); openForm(state.b.r2); });
  await edit(a, 'r2', { fDesc: 'третий раз' });
  await zev(p, () => tpull()); await p.waitForTimeout(300);
  await zev(p, () => { sv('fDesc', 'Петров третий'); document.getElementById('fSave').click(); }); await p.waitForTimeout(300);
  await zev(p, () => document.getElementById('pwM').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))); await p.waitForTimeout(300);
  r = await zev(p, () => ({ desc: state.b.r2.desc, open: dlg.open }));
  C('Esc в вопросе — ничего не сохранено, форма открыта', r.desc === 'третий раз' && r.open);
  await zev(p, () => { dlg.close(); });

  // 3. запись удалили, пока форма была открыта
  await zev(p, async () => { await syncNow(); openForm(state.b.r3); });
  await zev(a, async () => { openForm(state.b.r3); const d = document.getElementById('fDel'); d.click(); d.click(); await syncNow(); });
  await zev(p, () => tpull()); await p.waitForTimeout(300);
  C('в форме: «только что удалил(а) Владелец»', /только что удалил\(а\) Владелец/.test(await zev(p, () => document.getElementById('fCf').textContent)));
  await zev(p, () => { sv('fDesc', 'вернуть'); document.getElementById('fSave').click(); }); await p.waitForTimeout(300);
  C('при сохранении — вопрос «Запись удалил(а) Владелец»', await zev(p, () => !document.getElementById('pwM').hidden && /Запись удалил\(а\) Владелец/.test(document.getElementById('pwT').textContent)));
  await zev(p, () => document.getElementById('pwOk').click()); await p.waitForTimeout(300);
  r = await zev(p, () => ({ del: !!state.b.r3.del, desc: state.b.r3.desc, h: (state.b.r3.h || []).length }));
  C('«Сохранить мою» — запись вернулась с правкой и историей', !r.del && r.desc === 'вернуть' && r.h >= 2);
  await zev(p, () => syncNow());

  // 4. правки без связи: Петров меняет комментарий, владелец — пост; при синхронизации объединяется без предупреждения
  await sync(a); await sync(p);
  await zev(p, () => { window._ss = schedSync; schedSync = function () {}; window._sn = syncNow; syncNow = async function () {}; });
  await zev(p, () => { openForm(state.b.r4); sv('fDesc', 'без связи'); document.getElementById('fSave').click(); });
  await edit(a, 'r4', { fLen: 30 });
  await zev(p, async () => { schedSync = window._ss; syncNow = window._sn; await tpull(); }); await p.waitForTimeout(500);
  r = await zev(p, () => ({ len: state.b.r4.len, desc: state.b.r4.desc, m: (state.b.r4.h || []).some(e => e.a === 'm'), ask: !document.getElementById('pwM').hidden }));
  C('без связи, разные поля: объединено (длительность владельца, комментарий Петрова), без предупреждения', r.len === 30 && r.desc === 'без связи' && r.m && !r.ask);
  await zev(p, () => syncNow()); await zev(a, () => tpull()); await a.waitForTimeout(300);
  r = await zev(a, () => ({ len: state.b.r4.len, desc: state.b.r4.desc, hl: (() => { openForm(state.b.r4); const t = document.getElementById('fHistL').textContent; dlg.close(); return t; })() }));
  C('у владельца объединённая запись; в истории «объединил(а) одновременные правки»', r.len === 30 && r.desc === 'без связи' && /объединил\(а\) одновременные правки/.test(r.hl));

  // 5. без связи, одно и то же поле: правка владельца позже — остаётся она, Петров видит предупреждение
  await zev(p, () => { schedSync = function () {}; syncNow = async function () {}; });
  await zev(p, () => { openForm(state.b.r5); sv('fDesc', 'Петров без связи'); document.getElementById('fSave').click(); });
  await p.waitForTimeout(50);
  await edit(a, 'r5', { fDesc: 'владелец позже', fLen: 30 });
  await zev(p, async () => { schedSync = window._ss; syncNow = window._sn; await tpull(); }); await p.waitForTimeout(1200);
  const w = await zev(p, () => ({ ask: !document.getElementById('pwM').hidden, t: document.getElementById('pwT').textContent, body: document.getElementById('pwB').textContent, desc: state.b.r5.desc, len: state.b.r5.len }));
  C('предупреждение «Одновременная правка записи»', w.ask && /Одновременная правка записи/.test(w.t));
  C('в нём: поле, оба значения и чьё сохранено', /«Комментарий» \(у вас — Петров без связи; Владелец — владелец позже\)/.test(w.body) && /Сохранено значение, которое ввёл\(а\) Владелец/.test(w.body));
  C('сохранена более поздняя правка владельца (и его длительность)', w.desc === 'владелец позже' && w.len === 30);
  await zev(p, () => document.getElementById('pwOk').click()); await p.waitForTimeout(200);

  // 6. без связи Петров правит запись, а владелец её позже удаляет — Петров узнаёт, что его правки не сохранились
  await sync(a); await sync(p);
  await zev(p, () => { schedSync = function () {}; syncNow = async function () {}; });
  await zev(p, () => { openForm(state.b.r4); sv('fDesc', 'правка к удалённой'); document.getElementById('fSave').click(); });
  await p.waitForTimeout(50);
  await zev(a, async () => { await tpull(); openForm(state.b.r4); const d = document.getElementById('fDel'); d.click(); d.click(); await syncNow(); });
  await zev(p, async () => { schedSync = window._ss; syncNow = window._sn; await tpull(); }); await p.waitForTimeout(1200);
  r = await zev(p, () => ({ ask: !document.getElementById('pwM').hidden, body: document.getElementById('pwB').textContent, del: !!state.b.r4.del }));
  C('удалили запись с неотправленной правкой — предупреждение «правки не сохранились»', r.ask && /запись удалил\(а\) Владелец, пока ваши правки к ней ещё не были отправлены/.test(r.body) && r.del);
  await zev(p, () => document.getElementById('pwOk').click());

  noErrors([a, p]);
  await b.close(); CUR.close(); finish();
})();
