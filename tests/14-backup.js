'use strict';
/* Резервные копии: возврат отдельных записей и обращений из копии (а не всего файла целиком)
   и предупреждение владельцу, когда копии перестали делаться.
   Запуск: node tests/run.js 14 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, login, setup, files } = require('./lib');

const D = '2027-01-15';
const bk = (id, client, start) => ({ id, date: D, post: 'p1', start, len: 60, type: '', client, phone: '77000000000', status: 'zap' });

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');

  // данные до копии: три записи и обращение
  await zev(a, (e, [b1, b2, b3]) => {
    for (const x of [b1, b2, b3]) state.b[x.id] = Object.assign(x, { u: now() });
    state.o = state.o || {}; state.o.o1 = { id: 'o1', n: 7, t: Date.now(), client: 'Обращение Смирнова', why: 'стук в подвеске', u: now() };
    commit();
  }, [bk('b1', 'Иванов', 600), bk('b2', 'Петров', 720), bk('b3', 'Сидоров', 840)]);
  await a.waitForTimeout(3500);

  // копия за сегодня
  const td = await zev(a, async () => { bkTried = ''; localStorage.removeItem('apex-bk-day'); await bkDaily(); return iso(new Date()); });
  C('резервная копия сделана', !!files['backups/' + td + '/zapis.json']);

  // после копии: b1 удалена, на её время поставлена другая запись, b2 изменена, b3 как была, обращение удалено
  await zev(a, (e, b4) => {
    state.b.b1 = { id: 'b1', del: true, u: now(), ub: me().name, ui: UID };
    state.b.b2 = Object.assign({}, state.b.b2, { client: 'Петров (новый телефон)', u: now() });
    state.b.b4 = Object.assign(b4, { u: now() });
    state.o.o1 = { id: 'o1', del: true, u: now(), ub: me().name, ui: UID };
    commit();
  }, bk('b4', 'Козлов', 630));
  await a.waitForTimeout(3500);

  // предупреждение о копиях: копия свежая — молчит; давно не было — предупреждает; копий нет — тоже
  const nt = await zev(a, (e, td) => {
    const r = []; BK_LAST = td; r.push(tokNotice());
    BK_LAST = addDays(td, -5); r.push(tokNotice());
    BK_LAST = ''; r.push(tokNotice());
    BK_LAST = td; return r;
  }, td);
  C('копия свежая — предупреждения нет', !/Резервн/.test(nt[0]));
  C('копий нет 5 дней — предупреждение', /Резервные копии не делаются уже 5 дн/.test(nt[1]));
  C('копий нет совсем — предупреждение', /Резервных копий данных нет/.test(nt[2]));

  // открыть «Синхронизацию GitHub» и копию
  await zev(a, () => { menuOpen = true; applyMenu(); ghOpen = false; document.getElementById('gToggle').click(); });
  const box = a.z.locator('#bkBox');
  /* нажатие внутри вкладки (в тестах вкладки лежат друг на друге, поэтому нажимаем кодом) */
  const tap = sel => box.locator(sel).evaluate(el => el.click());
  await box.locator('[data-bkv="' + td + '"]').waitFor({ timeout: 10000 });
  C('в списке копий есть сегодняшняя и «Скачать»', await box.locator('[data-bkd="' + td + '"]').count() === 1);
  await tap('[data-bkv="' + td + '"]');
  await box.locator('[data-bkx]').waitFor({ timeout: 10000 });
  const txt = await box.innerText();
  const keys = await box.locator('[data-bks]').evaluateAll(l => l.map(x => x.dataset.bks));
  C('показаны удалённая, изменённая записи и удалённое обращение', ['b|b1', 'b|b2', 'o|o1'].every(k => keys.includes(k)));
  C('неизменённая запись и новая запись не показаны', !keys.includes('b|b3') && !keys.includes('b|b4'));
  C('статусы «удалена» и «изменена после копии»', /Иванов[\s\S]*удалена/.test(txt) && /изменена после копии/.test(txt));
  C('предупреждение, что время удалённой записи уже занято', /это время на посту уже занято: .*Козлов/.test(txt));
  C('кнопка «Вернуть» неактивна, пока ничего не отмечено', await box.locator('[data-bkgo]').isDisabled());

  // вернуть b1 и обращение; b2 не трогать
  await tap('[data-bks="b|b1"]');
  await tap('[data-bks="o|o1"]');
  C('счётчик отмеченных на кнопке', /\(2\)/.test(await box.locator('[data-bkgo]').innerText()));
  await tap('[data-bkgo]');
  await a.waitForTimeout(1000);
  const st = await zev(a, () => ({ b1: state.b.b1, b2: state.b.b2.client, b4: !!state.b.b4 && !state.b.b4.del, o1: state.o.o1, msg: document.getElementById('bkBox').innerText }));
  C('запись b1 вернулась', st.b1 && !st.b1.del && st.b1.client === 'Иванов' && st.b1.start === 600);
  C('в истории записи — «вернул из резервной копии»', (st.b1.h || []).some(h => h.a === 'r' && h.d === td));
  C('обращение вернулось', st.o1 && !st.o1.del && st.o1.why === 'стук в подвеске');
  C('неотмеченная запись b2 осталась как сейчас', st.b2 === 'Петров (новый телефон)');
  C('новая запись b4 не тронута', st.b4);
  C('сообщение «Возвращено из копии … 2»', /Возвращено из копии за .*: 2/.test(st.msg));
  const hl = await zev(a, () => { const h = state.b.b1.h.find(x => x.a === 'r'); return hLine(h); });
  C('строка истории понятна', /вернул\(а\) запись из резервной копии/.test(hl));

  // возврат расходится на другие устройства
  await a.waitForTimeout(4000);
  const c2 = await dev(b, CUR.url);
  await login(c2, 'owner-pass-1');
  const s2 = await zev(c2, async () => { await pull(); return { b1: state.b.b1 && !state.b.b1.del && state.b.b1.client, o1: state.o && state.o.o1 && !state.o.o1.del }; });
  C('на другом устройстве запись и обращение тоже вернулись', s2.b1 === 'Иванов' && s2.o1);

  // после смены ключа данных старая копия всё равно открывается (прежний ключ хранится)
  const rk = await zev(a, async (e, td) => { const k0 = KID; await rotateKey(); const v = await bkOpen(td); return { changed: KID !== k0, n: v.L.length }; }, td);
  C('после смены ключа старая копия открывается', rk.changed && rk.n >= 1);

  noErrors([a, c2]);
  await b.close(); CUR.close(); finish();
})();
