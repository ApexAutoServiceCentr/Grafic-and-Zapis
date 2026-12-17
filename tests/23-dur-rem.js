'use strict';
/* Обычная длительность по виду работ в новой записи (протягивание её перекрывает), форма без «Клиент предупреждён»
   и без выбора «Напоминание», вкладка «Напоминания»: WhatsApp не отмечает сам, кнопка «Оповещён» — переключатель,
   оповещённые остаются в списке.
   Запуск: node tests/run.js 23 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url); await setup(a, 'Владелец', 'owner-pass-1');
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.evaluate(() => showTab('zapis')); await a.waitForTimeout(400);
  const P = await zev(a, async () => {
    const P = state.cfg.posts.map(p => p.id), t = new Date(), tm = iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1));
    const mk = (id, start, ph) => ({ id, date: tm, post: P[0], start, len: 60, type: 'rm', src: 'call', client: 'Клиент ' + id, phone: ph, brand: 'Kia', model: 'Rio', year: '2020', plate: 'A1' + id, status: 'zap', u: now(), h: [] });
    state.b.r1 = mk('r1', 600, '+7 701 000 00 01'); state.b.r2 = mk('r2', 660, '+7 701 000 00 02');
    commit(); await syncNow(); return P;
  });
  const td = await zev(a, () => iso(new Date()));
  const cell = (p, t) => a.z.locator('#days .day[data-d="' + td + '"] button.sl[data-p="' + p + '"][data-t="' + t + '"]');
  const len = () => zev(a, () => +fv('fLen'));
  const ty = k => zev(a, (_, k) => document.querySelector('#fType button[data-ty="' + k + '"]').click(), k);
  const ton = n => zev(a, (_, n) => { const d = document.querySelector('#tonList div[data-v="' + n + '"]'); d.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); }, n);

  // 1. новая запись: вид работ подставляет обычную длительность
  await cell(P[1], 720).dblclick(); await a.waitForTimeout(400);
  await ty('ml'); C('Замена масла — 1 ч', await len() === 60);
  await ty('to'); await ton('4'); C('ТО-4 — 1,5 ч', await len() === 90);
  await ty('to'); await ton('0'); C('ТО-0 — 30 мин', await len() === 30);
  await ty('to'); await ton('10'); C('ТО-10 — 2 ч', await len() === 120);
  await ty('ak'); C('Акция — 30 мин', await len() === 30);
  await ty('sh'); C('Шиномонтаж — 1,5 ч', await len() === 90);
  await ty('gr'); C('Гарантия — 2 ч', await len() === 120);
  await ty('eq'); C('Доп. оборудование — 4 ч', await len() === 240);
  await ty('dg'); C('Диагностика — 1 ч', await len() === 60);
  await ty('rm'); C('Ремонт — 2 ч', await len() === 120);
  const fr = await zev(a, () => { const f = document.querySelector('#days .fpk'); return f && f.style.gridRow; });
  C('рамка в таблице — на 4 клетки (2 ч)', /span 4$/.test(fr || ''));
  // нажатие на другую клетку — та же обычная длительность вида работ
  await cell(P[2], 600).click(); await a.waitForTimeout(300);
  C('нажатие на другую клетку — 10:00, 2 ч (по виду работ)', await zev(a, () => +fv('fStart') === 600 && +fv('fLen') === 120 && fv('fPost') === state.cfg.posts[2].id));

  // 2. протянули по клеткам — своя длительность, вид работ её уже не меняет
  const b1 = await cell(P[3], 840).boundingBox(), b2 = await cell(P[3], 870).boundingBox();
  await a.mouse.move(b1.x + 20, b1.y + 8); await a.mouse.down(); await a.mouse.move(b2.x + 20, b2.y + 8, { steps: 5 }); await a.mouse.up(); await a.waitForTimeout(300);
  C('протянули 2 клетки — 1 ч', await len() === 60);
  await ty('eq'); C('после протягивания вид работ длительность не меняет', await len() === 60);
  // нажатие на клетку снова даёт обычную длительность вида работ
  await cell(P[3], 600).click(); await a.waitForTimeout(300);
  C('нажатие на клетку после протягивания — снова по виду работ (4 ч)', await len() === 240);
  // выбрали длительность в поле — тоже своя
  await zev(a, () => { sv('fLen', 150); document.getElementById('fLen').dispatchEvent(new Event('change')); });
  await ty('ml'); C('длительность выбрана в поле — вид работ её не меняет', await len() === 150);
  await zev(a, () => dlg.close());

  // 3. сохранённая запись: смена вида работ длительность не трогает; отметка «оповещён» при правке сохраняется
  await zev(a, async () => { state.b.r1.wn = now(); state.b.r1.wnb = 'Владелец'; commit(); });
  await zev(a, () => openForm(state.b.r1)); await a.waitForTimeout(300);
  await ty('eq'); C('сохранённая запись: вид работ длительность не меняет', await len() === 60);
  await zev(a, async () => { document.getElementById('fSave').click(); await new Promise(r => setTimeout(r, 300)); });
  C('правка записи сохранила отметку «оповещён»', await zev(a, () => state.b.r1.type === 'eq' && !!state.b.r1.wn && state.b.r1.wnb === 'Владелец'));

  // пробег и комментарий: обязательны в новой записи, в старой — нет
  const nr = await zev(a, async (_, p) => { openForm(null, { post: p, start: 900, date: iso(new Date()) }); document.querySelector('#fType button[data-ty="rm"]').click(); setSrc('call'); sv('fClient', 'Тест'); setPhone('7011234567'); sv('fBrand', 'Kia'); sv('fModel', 'Rio'); sv('fYear', '2020'); sv('fPlate', '777AAA02');
    const star = getComputedStyle(document.querySelector('label[for="fKm"] .req')).display !== 'none';
    document.getElementById('fSave').click(); const e1 = document.getElementById('fErr').textContent, miss = ['fKm', 'fDesc'].map(id => missEl(id).classList.contains('miss'));
    sv('fKm', '85000'); sv('fDesc', 'стук'); document.getElementById('fSave').click(); return { star, e1, miss, open: dlg.open }; }, P[2]);
  C('новая запись без пробега и комментария не сохраняется: «Заполните: пробег, комментарий»', nr.star && /Заполните: пробег, комментарий/.test(nr.e1) && nr.miss.every(Boolean));
  C('с пробегом и комментарием — сохранена', !nr.open);
  const er = await zev(a, async () => { openForm(state.b.r2); const star = getComputedStyle(document.querySelector('label[for="fKm"] .req')).display !== 'none'; sv('fDesc', ''); sv('fKm', ''); sv('fPlate', 'B2r2'); document.getElementById('fSave').click(); return { star, open: dlg.open, err: document.getElementById('fErr').textContent }; });
  C('старая запись без пробега и комментария сохраняется, звёздочек у них нет', !er.star && !er.open && !er.err);

  // 4. в форме нет «Клиент предупреждён» и выбора «Напоминание»; WhatsApp и «Скопировать» — подтверждение записи
  const f = await zev(a, () => ({ warn: !!document.getElementById('fWarn'), seg: !!document.querySelector('#frm .mseg, #frm [data-mt]'), lbl: document.querySelector('.msgl') && document.querySelector('.msgl').textContent, wa: !!document.getElementById('fMsgW'), cp: !!document.getElementById('fMsgC') }));
  C('в форме нет «Клиент предупреждён» и кнопки «Напоминание»', !f.warn && !f.seg);
  C('остались «Скопировать» и «WhatsApp» с подписью «Подтверждение записи»', f.wa && f.cp && /Подтверждение записи/.test(f.lbl));

  // 5. вкладка «Напоминания»
  await zev(a, async () => { delete state.b.r1.wn; delete state.b.r1.wnb; commit(); });
  await zev(a, () => { window.open = () => null; });
  await a.evaluate(() => tabGo('rem')); await a.waitForTimeout(800);
  const R = a.frameLocator('#fr'), rev = fn => R.locator('body').evaluate(fn);
  const rows = () => rev(() => [...document.querySelectorAll('.rmr')].map(r => ({ who: r.querySelector('.who').textContent, btn: [...r.querySelectorAll('button')].map(b => b.textContent + (b.classList.contains('on') ? '+' : '')) })));
  let L = await rows();
  C('две записи, у каждой — WhatsApp и «Оповещён», «Позвонил» нет', L.length === 2 && L.every(r => r.btn.join() === 'WhatsApp,Оповещён'));
  C('заголовок: «Осталось оповестить: 2 из 2»', /Осталось оповестить: 2 из 2/.test(await rev(() => document.getElementById('rmH').textContent)));
  await rev(() => document.querySelector('.rmr button.wa').click()); await a.waitForTimeout(400);
  C('WhatsApp сам не отмечает «оповещён»', await zev(a, () => !state.b.r1.wn && !state.b.r2.wn));
  await rev(() => document.querySelector('.rmr button.ntf').click()); await a.waitForTimeout(400);
  L = await rows();
  C('«Оповещён» нажали — запись осталась в списке, кнопка нажата (белая)', L.length === 2 && L[0].btn[1] === '✓ Оповещён+' && await zev(a, () => !!state.b.r1.wn));
  const col = await rev(() => { const s = getComputedStyle(document.querySelector('.rmr button.ntf.on')); return s.backgroundColor; });
  C('нажатая «Оповещён» — белого цвета', col === 'rgb(255, 255, 255)');
  C('заголовок: «Осталось оповестить: 1 из 2»', /Осталось оповестить: 1 из 2/.test(await rev(() => document.getElementById('rmH').textContent)));
  await rev(() => document.querySelector('.rmr button.ntf.on').click()); await a.waitForTimeout(400);
  L = await rows();
  C('повторное нажатие снимает отметку', L[0].btn[1] === 'Оповещён' && await zev(a, () => !state.b.r1.wn));
  // день назад и вперёд — оповещённые на месте
  await rev(() => document.querySelector('.rmr button.ntf').click()); await a.waitForTimeout(300);
  await rev(() => { document.getElementById('dNext').click(); document.getElementById('dPrev').click(); }); await a.waitForTimeout(300);
  L = await rows();
  C('перелистнули дни и вернулись — оповещённая запись видна', L.length === 2 && L[0].btn[1] === '✓ Оповещён+');

  // карточка клиента: поиск — от 3 символов
  const cc = await zev(a, () => ({ two: zApi.card.html('', 'Ки').h, three: zApi.card.html('', 'Кли').h }));
  C('карточка клиента: 2 символа — «Введите хотя бы 3 символа», 3 — ищет', /Введите хотя бы 3 символа/.test(cc.two) && !/Введите хотя бы/.test(cc.three) && /Клиент/.test(cc.three));
  noErrors([a]);
  await b.close(); CUR.close(); finish();
})();
