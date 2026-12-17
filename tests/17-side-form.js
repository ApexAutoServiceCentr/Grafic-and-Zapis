'use strict';
/* Окно записи — панелью справа: таблица сдвигается и работает, место выбирается нажатием на клетку,
   протягивание мышью задаёт время и длительность, рамка выбранного места, вопрос о несохранённой записи,
   узкий экран — обычное окно. Запуск: node tests/run.js 17 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup, login } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.evaluate(() => showTab('zapis')); await a.waitForTimeout(400);
  const [td, P] = await zev(a, async () => {
    const d = iso(new Date()), P = state.cfg.posts.map(p => p.id);
    state.b.x1 = { id: 'x1', date: d, post: P[0], start: 600, len: 120, type: 'rm', src: 'call', client: 'Иванов', phone: '77010000001', brand: 'Kia', model: 'Rio', year: '2020', plate: 'A123BC', status: 'zap', u: now() };
    const id = uid(); state.users[id] = { id, name: 'Петров', role: 'ozch', u: now() }; await setUserPw(id, 'petrov-1');
    commit(); return [d, P];
  });
  await a.waitForTimeout(800);
  const cell = (p, t) => a.z.locator(`#days .day[data-d="${td}"] button.sl[data-p="${p}"][data-t="${t}"]`);
  const form = () => zev(a, () => ({ open: dlg.open, side: dlg.classList.contains('side'), modal: dlg.matches(':modal'), body: document.body.classList.contains('fside'), date: fv('fDate'), post: fv('fPost'), start: +fv('fStart'), len: +fv('fLen'), client: fv('fClient'), title: document.getElementById('fTitle').textContent }));
  const frame = () => zev(a, () => { const f = document.querySelector('#days .fpk'); return f ? { row: f.style.gridRow, col: f.style.gridColumn, txt: f.textContent, dash: f.classList.contains('drag'), day: f.closest('.day').dataset.d } : null; });
  const rowOf = (p, t) => zev(a, (_, [d, p, t]) => +document.querySelector(`#days .day[data-d="${d}"] button.sl[data-p="${p}"][data-t="${t}"]`).dataset.r, [td, p, t]);

  // 1. двойной клик по пустой клетке — панель справа, таблица рядом
  await cell(P[2], 720).dblclick(); await a.waitForTimeout(500);
  let f = await form();
  C('новая запись — панелью справа, не модальным окном', f.open && f.side && !f.modal && f.body && f.title === 'Новая запись');
  C('поля — с выбранной клетки', f.date === td && f.post === P[2] && f.start === 720);
  const box = await zev(a, () => { const r = dlg.getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect(); return { dl: r.left, dr: r.right, mr: m.right, w: innerWidth }; });
  C('панель у правого края (с отступом), таблица сдвинута влево', box.w - box.dr >= 8 && box.w - box.dr <= 16 && box.mr <= box.dl + 2);
  let fr = await frame(), r720 = await rowOf(P[2], 720);
  C('рамка на выбранной клетке', fr && fr.day === td && fr.row.startsWith(String(r720 + 2)) && /Новая запись\n12:00/.test(fr.txt));

  // прокрутка колёсиком над панелью не прокручивает таблицу (даже когда панель докрутили до конца), над таблицей — прокручивает
  const look = await zev(a, () => { const r = dlg.getBoundingClientRect(), cs = getComputedStyle(dlg); return { top: r.top, right: innerWidth - r.right, rad: parseFloat(cs.borderTopLeftRadius) }; });
  C('панель — блок с отступами и закруглёнными краями', look.top >= 8 && look.right >= 8 && look.rad >= 10);
  await a.setViewportSize({ width: 1440, height: 600 }); await a.waitForTimeout(300);
  const y0 = await zev(a, () => scrollY), pb = await a.locator('#fz').boundingBox();
  await a.mouse.move(pb.x + pb.width - 150, pb.y + 300);
  for (let i = 0; i < 12; i++) { await a.mouse.wheel(0, 400); await a.waitForTimeout(40); }
  await a.waitForTimeout(400);
  let sc = await zev(a, () => [scrollY, dlg.scrollTop, dlg.scrollHeight - dlg.clientHeight]);
  C('колёсико над панелью: панель докручена до конца, таблица на месте', sc[1] > 0 && sc[1] >= sc[2] - 1 && sc[0] === y0);
  for (let i = 0; i < 12; i++) { await a.mouse.wheel(0, -400); await a.waitForTimeout(40); }
  await a.waitForTimeout(400);
  sc = await zev(a, () => [scrollY, dlg.scrollTop]);
  C('обратно вверх: панель в начале, таблица на месте', sc[1] === 0 && sc[0] === y0);
  await a.mouse.move(pb.x + 300, pb.y + 300); await a.mouse.wheel(0, 500); await a.waitForTimeout(400);
  C('колёсико над таблицей прокручивает таблицу', await zev(a, () => scrollY) > y0);
  await a.mouse.wheel(0, -500); await a.waitForTimeout(400);
  await a.setViewportSize({ width: 1440, height: 900 }); await a.waitForTimeout(300);

  // 2. одно нажатие на другую клетку — место переехало, введённое не сбросилось
  await zev(a, () => { sv('fClient', 'Сергеев'); sv('fLen', 60); document.getElementById('fLen').dispatchEvent(new Event('change')); });
  await cell(P[3], 900).click(); await a.waitForTimeout(300);
  f = await form(); fr = await frame();
  C('нажатие на клетку: пост и время из таблицы, клиент остался, новая запись — на одну клетку (30 мин)', f.post === P[3] && f.start === 900 && f.len === 30 && f.client === 'Сергеев');
  C('рамка переехала, на 1 строку, с подписью', fr && fr.row === (await rowOf(P[3], 900) + 2) + ' / span 1' && /15:00–15:30 · 30 мин/.test(fr.txt) && !fr.dash);
  await zev(a, () => { sv('fStart', 960); document.getElementById('fStart').dispatchEvent(new Event('change')); });
  fr = await frame();
  C('время сменили в поле — рамка переехала', fr && fr.row.startsWith(String(await rowOf(P[3], 960) + 2)));

  // 3. закрытие — таблица снова на всю ширину, рамки нет
  await zev(a, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))); await a.waitForTimeout(300);
  f = await form();
  C('Esc закрывает панель, таблица на всю ширину, рамки нет', !f.open && !f.body && !(await frame()));
  // ✕ — обратная анимация: панель уезжает вправо, потом закрывается
  await cell(P[2], 720).dblclick(); await a.waitForTimeout(400);
  await zev(a, () => document.getElementById('fX').click());
  const mid = await zev(a, () => ({ open: dlg.open, out: dlg.classList.contains('out'), anim: getComputedStyle(dlg).animationName, body: document.body.classList.contains('fside') }));
  C('✕: панель уезжает (анимация), таблица уже возвращается на всю ширину', mid.open && mid.out && mid.anim === 'fsOut' && !mid.body);
  await a.waitForTimeout(400);
  f = await form();
  C('✕: после анимации панель закрыта', !f.open && !f.body && !(await zev(a, () => dlg.classList.contains('out'))));
  // таблица сужается и расширяется плавно (transition в обе стороны), а строка в середине экрана не прыгает
  const still = await zev(a, async (_, [d, p]) => {
    const tr = getComputedStyle(document.querySelector('main')).transitionProperty;
    const m = document.querySelector('main').getBoundingClientRect(), el = document.elementFromPoint(m.left + 20, innerHeight * 0.55).closest('.tc,.day');
    const day = () => { const x = anchor(); return x && x.dataset.d; }, d0 = day(), wait = () => new Promise(r => requestAnimationFrame(r));
    let w0 = m.width, wMid = 0;
    openForm(null, { date: d, post: p, start: 1080 }); const o2 = el.getBoundingClientRect().top;
    let mx = 0; for (let i = 0; i < 30; i++) { await wait(); mx = Math.max(mx, Math.abs(el.getBoundingClientRect().top - o2)); if (i === 5) wMid = document.querySelector('main').getBoundingClientRect().width; }
    const open = { mx, mid: wMid > 0 && wMid < w0 };
    const o3 = el.getBoundingClientRect().top, w1 = document.querySelector('main').getBoundingClientRect().width; mx = 0; wMid = 0;
    document.getElementById('fX').click();
    for (let i = 0; i < 30; i++) { await wait(); mx = Math.max(mx, Math.abs(el.getBoundingClientRect().top - o3)); if (i === 5) wMid = document.querySelector('main').getBoundingClientRect().width; }
    return { tr, open, close: { mx, mid: wMid > w1 && wMid < w0 }, sameDay: day() === d0 };
  }, [td, P[0]]);
  await a.waitForTimeout(300);
  C('ширина таблицы меняется плавно и при открытии, и при закрытии', /margin-right/.test(still.tr) && still.open.mid && still.close.mid);
  C('при открытии и закрытии строка в середине не сдвигается, день тот же', still.open.mx < 2 && still.close.mx < 2 && still.sameDay);
  // закрыли и сразу открыли другую — открывается, а не закрывается
  await cell(P[2], 720).dblclick(); await a.waitForTimeout(400);
  await zev(a, () => document.getElementById('fX').click()); await a.waitForTimeout(60);
  await zev(a, (_, [d, p]) => openForm(null, { date: d, post: p, start: 780 }), [td, P[1]]); await a.waitForTimeout(400);
  f = await form();
  C('открыли запись во время закрытия — панель открыта', f.open && f.side && f.body && f.post === P[1] && !(await zev(a, () => dlg.classList.contains('out'))));
  await zev(a, () => dlg.close()); await a.waitForTimeout(200);

  // 4. протягивание мышью по клеткам — время и длительность, потом панель
  let b1 = await cell(P[2], 840).boundingBox(), b2 = await cell(P[2], 930).boundingBox();
  await a.mouse.move(b1.x + 20, b1.y + 8); await a.mouse.down();
  await a.mouse.move(b1.x + 20, b1.y + 30, { steps: 3 }); await a.mouse.move(b2.x + 20, b2.y + 8, { steps: 6 });
  fr = await frame();
  C('во время протягивания — пунктирная рамка 14:00–16:00 · 2 ч', fr && fr.dash && /14:00–16:00 · 2 ч/.test(fr.txt));
  C('пока тянем, панель не открыта', !(await form()).open);
  await a.mouse.up(); await a.waitForTimeout(500);
  f = await form();
  C('отпустили — панель новой записи: пост, 14:00, 2 ч', f.open && f.side && f.post === P[2] && f.start === 840 && f.len === 120 && f.date === td);
  fr = await frame();
  C('рамка сплошная на 4 строки', fr && !fr.dash && /span 4$/.test(fr.row));
  // протянули ещё раз при открытой панели — переставили, введённое осталось
  await zev(a, () => sv('fClient', 'Орлов'));
  b1 = await cell(P[3], 600).boundingBox(); b2 = await cell(P[3], 630).boundingBox();
  await a.mouse.move(b1.x + 20, b1.y + 8); await a.mouse.down(); await a.mouse.move(b2.x + 20, b2.y + 8, { steps: 5 }); await a.mouse.up(); await a.waitForTimeout(300);
  f = await form();
  C('протянули при открытой панели — 10:00, 1 ч, Пост 4, клиент остался', f.post === P[3] && f.start === 600 && f.len === 60 && f.client === 'Орлов');
  // после выделения нескольких клеток нажатие на другую клетку выделяет одну её
  await cell(P[2], 690).click(); await a.waitForTimeout(300);
  f = await form(); fr = await frame();
  C('выделили 2 клетки, нажали на другую — выделена одна: 11:30, 30 мин', f.post === P[2] && f.start === 690 && f.len === 30 && f.client === 'Орлов' && fr && / \/ span 1$/.test(fr.row));

  // 5. несохранённая запись и двойной клик по другой записи — вопрос
  await a.z.locator('#days .bk[data-id="x1"]').first().dblclick(); await a.waitForTimeout(300);
  C('другая запись при несохранённой — вопрос', await zev(a, () => !document.getElementById('pwM').hidden && /не сохранена/.test(document.getElementById('pwT').textContent)));
  await zev(a, () => document.getElementById('pwNo').click()); await a.waitForTimeout(200);
  f = await form();
  C('«Отмена» — остаёмся в своей записи', f.open && f.client === 'Орлов' && f.title === 'Новая запись');
  await a.z.locator('#days .bk[data-id="x1"]').first().dblclick(); await a.waitForTimeout(300);
  await zev(a, () => document.getElementById('pwOk').click()); await a.waitForTimeout(300);
  f = await form();
  C('согласились — открыта запись Иванова в той же панели', f.open && f.side && f.client === 'Иванов' && f.title === 'Изменить запись');
  fr = await frame();
  C('рамка поверх самой записи — без подписи (текст записи не перекрывается)', fr && /span 4$/.test(fr.row) && fr.txt === '');
  // перенос существующей записи нажатием на клетку и сохранение
  await cell(P[1], 900).click(); await a.waitForTimeout(200);
  fr = await frame();
  C('на новом месте — рамка «Запись 15:00–17:00 · 2 ч»', fr && /Запись\n15:00–17:00 · 2 ч/.test(fr.txt));
  C('нажатая клетка не выделяется отдельной рамкой', await zev(a, () => ![...document.querySelectorAll('#days button.sl')].some(x => getComputedStyle(x).outlineStyle !== 'none')));
  await zev(a, () => document.getElementById('fSave').click()); await a.waitForTimeout(500);
  const x1 = await zev(a, () => ({ post: state.b.x1.post, start: state.b.x1.start, len: state.b.x1.len, open: dlg.open, body: document.body.classList.contains('fside') }));
  C('запись перенесена нажатием на клетку и сохранена; панель закрыта', x1.post === P[1] && x1.start === 900 && x1.len === 120 && !x1.open && !x1.body);

  // 6. узкий экран — обычное окно; сузили при открытой панели — тоже
  await a.setViewportSize({ width: 800, height: 900 }); await a.waitForTimeout(300);
  await cell(P[0], 1020).dblclick(); await a.waitForTimeout(400);
  f = await form();
  C('узкий экран — обычное окно по центру', f.open && f.modal && !f.side && !f.body);
  await zev(a, () => dlg.close());
  await a.setViewportSize({ width: 1440, height: 900 }); await a.waitForTimeout(300);
  await cell(P[0], 1020).dblclick(); await a.waitForTimeout(400);
  C('широкий экран снова — панель', (await form()).side);
  await a.setViewportSize({ width: 700, height: 900 }); await a.waitForTimeout(400);
  f = await form();
  C('сузили при открытой панели — стала обычным окном', f.open && f.modal && !f.side && !f.body && !(await frame()));
  await zev(a, () => dlg.close());
  await a.setViewportSize({ width: 1440, height: 900 });

  // 7. без права менять записи: панель открывается для просмотра, клетки и протягивание ничего не меняют
  const p = await dev(b, CUR.url);
  await p.setViewportSize({ width: 1440, height: 900 });
  await login(p, 'petrov-1'); await p.evaluate(() => showTab('zapis')); await p.waitForTimeout(500);
  const can = await zev(p, () => can('edit'));
  if (!can) {
    await zev(p, () => openForm(state.b.x1)); await p.waitForTimeout(300);
    const pc = p.z.locator(`#days .day[data-d="${td}"] button.sl[data-p="${P[3]}"][data-t="660"]`);
    await pc.click(); await p.waitForTimeout(200);
    C('без права менять: нажатие на клетку запись не двигает', await zev(p, (_, P) => fv('fPost') === P[1] && +fv('fStart') === 900, P));
  } else C.fail('у отдела запчастей оказалось право менять записи — проверка без прав не выполнена');

  noErrors([a, p]);
  await b.close(); CUR.close(); finish();
})();
