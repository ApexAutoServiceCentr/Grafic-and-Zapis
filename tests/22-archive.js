'use strict';
/* Архив: записи старше 3 месяцев (с 1-го числа) и закрытые обращения уходят из zapis.json в archive/zapis-ГГГГ.json.
   Основной файл становится меньше, а старые дни в ленте видны из архива — только для просмотра.
   Запуск: node tests/run.js 22 */
const { chromium, ROOT, C, F, finish, noErrors, site, dev, zev, setup, login } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url); await setup(a, 'Владелец', 'owner-pass-1');
  await a.setViewportSize({ width: 1440, height: 900 });

  /* старая (5 месяцев назад), недавняя (1 месяц назад) и будущая запись; старое закрытое обращение и старое открытое */
  const D = await zev(a, async () => {
    const t = new Date(), ago = m => iso(new Date(t.getFullYear(), t.getMonth() - m, 10)), P = state.cfg.posts.map(p => p.id);
    const mk = (id, date) => ({ id, date, post: P[0], start: 600, len: 60, type: 'rm', src: 'call', client: 'Клиент ' + id, phone: '7701000000' + id.slice(-1), brand: 'Kia', model: 'Rio', year: '2020', plate: 'A1' + id, status: 'zap', u: now(), h: [{ t: now(), u: UID, n: 'Владелец', a: 'c' }] });
    const old = ago(5), mid = ago(1), fut = iso(new Date(t.getTime() + 5 * 864e5));
    state.b.b1 = mk('b1', old); state.b.b2 = mk('b2', mid); state.b.b3 = mk('b3', fut);
    const ot = new Date(t.getFullYear(), t.getMonth() - 5, 10).getTime();
    state.o = state.o || {};
    state.o.o1 = { id: 'o1', n: 1, t: ot, client: 'Старое закрытое', why: 'цена', st: 'done', u: now() };
    state.o.o2 = { id: 'o2', n: 2, t: ot, client: 'Старое открытое', why: 'стук', st: 'new', u: now() };
    commit(); await syncNow();
    return { old, mid, fut, cut: arcCut(), y: old.slice(0, 4) };
  });
  C('граница архива — 1-е число месяца три месяца назад', await zev(a, () => { const t = new Date(); return arcCut() === iso(new Date(t.getFullYear(), t.getMonth() - 3, 1)); }));
  C('старая запись раньше границы, недавняя — позже', D.old < D.cut && D.mid >= D.cut);

  // 1. перенос в архив
  await zev(a, async () => { ARC.day = ''; await arcRun(); await syncNow(); });
  const arcF = 'archive/zapis-' + D.y + '.json';
  C('появился файл архива ' + arcF, !!require('./lib').files[arcF]);
  const main = await zev(a, async (_, f) => { const s = await decryptObj(f, KEY); return { b: Object.keys(s.b).sort(), o: Object.keys(s.o || {}).sort(), to: s.arc && s.arc.to }; }, F('zapis.json'));
  C('в основном файле остались недавняя и будущая записи, старой нет', main.b.join() === 'b2,b3');
  C('закрытое старое обращение ушло в архив, открытое осталось', main.o.join() === 'o2');
  C('в файле записана граница архива', main.to === D.cut);
  const arc = await zev(a, async (_, f) => { const s = await decryptObj(f, KEY); return { b: Object.keys(s.b), o: Object.keys(s.o) }; }, F(arcF));
  C('в архиве — старая запись и закрытое обращение', arc.b.join() === 'b1' && arc.o.join() === 'o1');

  // 2. старый день в ленте: запись видна из архива, только просмотр
  const view = async pg => {
    await zev(pg, (_, d) => goto(d), D.old); await pg.waitForTimeout(1500); await zev(pg, (_, d) => goto(d), D.old); await pg.waitForTimeout(300);
    return zev(pg, (_, d) => { const s = document.querySelector('#days section[data-d="' + d + '"]'); if (!s) return null;
      return { bk: [...s.querySelectorAll('.bk')].map(x => x.dataset.id), note: s.querySelector('.dh .sub').textContent, free: s.querySelectorAll('.sl:not(.off)').length }; }, D.old);
  };
  let v = await view(a);
  C('в ленте на старом дне видна запись из архива', v && v.bk.join() === 'b1');
  C('у дня пометка «Архив, только просмотр», свободных клеток нет', v && /Архив, только просмотр/.test(v.note) && v.free === 0);
  C('недавний день — без пометки архива', await zev(a, (_, d) => { goto(d); const s = document.querySelector('#days section[data-d="' + d + '"]'); return !!s && !/Архив/.test(s.querySelector('.dh .sub').textContent) && s.querySelectorAll('.sl:not(.off)').length > 0; }, D.mid));

  // 3. на дату в архиве запись не создать и не перенести
  const err = await zev(a, (_, d) => { openForm(null, {}); sv('fDate', d); return check(Object.assign(collect(), { date: d })); }, D.old);
  C('создать запись на дату в архиве нельзя — понятное сообщение', /уже в архиве: их можно смотреть, но не создавать и не менять/.test(err));
  await zev(a, () => dlg.close());
  C('перенести запись на дату в архиве нельзя', await zev(a, (_, d) => !pkFree(state.b.b2, d, state.b.b2.post, 600), D.old));

  // 4. двойной клик по архивной записи — карточка клиента, а не форма правки
  await zev(a, (_, d) => goto(d), D.old); await a.waitForTimeout(300);
  await zev(a, () => document.querySelector('#days .bk[data-id="b1"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
  await a.waitForTimeout(800);
  C('двойной клик по архивной записи открывает карточку клиента', await a.evaluate(() => cur === 'cli') && !(await zev(a, () => dlg.open)));
  await a.evaluate(() => tabGo('zapis')); await a.waitForTimeout(300);

  // 5. другое устройство: старый день подгружается из архива сам
  const c = await dev(b, CUR.url); await c.setViewportSize({ width: 1440, height: 900 }); await login(c, 'owner-pass-1');
  C('на другом устройстве в памяти нет старой записи', await zev(c, () => !state.b.b1 && !!state.b.b2));
  v = await view(c);
  C('на другом устройстве старый день показан из архива', v && v.bk.join() === 'b1');

  noErrors([a, c]);
  await b.close(); CUR.close(); finish();
})();
