'use strict';
/* Защита от подсунутого кода (XSS): данные пишут все сотрудники, и текст из них не должен становиться кодом на странице.
   1) «Отзывы и ошибки»: поля записи попадают в разметку только экранированными или из списка известных значений.
   2) Политика безопасности страниц: даже если где-то текст попадёт в разметку как есть, браузер не выполнит
      ни встроенный обработчик (onerror=…), ни <script>. Запуск: node tests/run.js 12 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);
  await setup(a, 'Владелец', 'owner-pass-1');

  // 1. запись в «Отзывах и ошибках» с подсунутой разметкой во всех полях
  const BAD = '"><img src=x onerror="window.__pwn=1">';
  await zev(a, (_, BAD) => {
    state.fb = state.fb || {};
    state.fb['x' + BAD] = { id: 'x' + BAD, t: Date.now(), u: Date.now(), last: Date.now(), k: 'err' + BAD, n: '5' + BAD, txt: 'текст' + BAD, by: 'Кто' + BAD, dev: 'ПК' + BAD, tab: 'вкладка' + BAD, st: 'new' };
    state.fb.y = { id: 'y', t: Date.now(), u: Date.now(), last: Date.now(), k: 'err', n: '3', txt: 'ошибка', who: ['Кто'], st: 'new', sig: 's' };
    state.fb.z = { id: 'z', t: Date.now(), u: Date.now(), last: Date.now(), k: 'err', n: '4' + BAD, txt: 'ошибка 2', who: ['Кто'], st: 'new', sig: 's2' };
    openFb();
  }, BAD);
  await a.waitForTimeout(800);
  const R = await zev(a, () => ({ imgs: document.querySelectorAll('#fbBody img').length, pwn: !!window.__pwn, kinds: [...document.querySelectorAll('#fbBody .fbk')].map(e => e.className), txt: document.getElementById('fbBody').innerText, ids: [...document.querySelectorAll('#fbBody .fbst')].map(e => e.dataset.id) }));
  C('в списке нет подсунутых элементов и код не выполнился', R.imgs === 0 && !R.pwn);
  C('вид записи — только из известных (неизвестный показан как «Проблема»)', R.kinds.every(c => /^fbk (bug|idea|err)$/.test(c)) && /Проблема/.test(R.txt));
  C('текст показан как текст, вместе с «<img»', R.txt.includes('текст"><img src=x onerror='));
  C('счётчик повторов — только число (не число — не показан)', /повторялась 3 раз/.test(R.txt) && !/повторялась 4/.test(R.txt));
  C('номер записи в кнопках сохранился как есть', R.ids.includes('x' + BAD));
  // кнопка статуса у записи с «плохим» номером работает
  await zev(a, () => [...document.querySelectorAll('#fbBody .fbst')].find(e => e.dataset.id.startsWith('x')).querySelector('[data-st="work"]').click());
  C('статус у такой записи меняется', await zev(a, (_, id) => state.fb[id].st === 'work', 'x' + BAD));
  await zev(a, () => closeFb());

  // 2. политика безопасности: текст попал в разметку как есть — обработчик и <script> не выполняются
  const before = a.errs.length;
  for (const fr of ['#fz', '#fg', '#fo']) {
    const r = await a.frameLocator(fr).locator('body').evaluate(async () => {
      const d = document.createElement('div');
      d.innerHTML = '<img src="data:," onerror="window.__pwn=1"><a id="jsl" href="javascript:window.__pwn2=1">x</a>';
      document.body.appendChild(d);
      const s = document.createElement('div'); s.innerHTML = '<iframe srcdoc="<script>parent.__pwn3=1<\/script>"></iframe>'; document.body.appendChild(s);
      document.getElementById('jsl').click();
      await new Promise(r => setTimeout(r, 700));
      const res = { pwn: !!window.__pwn, pwn2: !!window.__pwn2, pwn3: !!window.__pwn3, csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]') };
      d.remove(); s.remove(); return res;
    });
    C(fr + ': политика есть, подсунутые onerror, javascript: и <script> не выполнились', r.csp && !r.pwn && !r.pwn2 && !r.pwn3);
  }
  C('браузер сообщил о заблокированном', a.errs.slice(before).some(e => e.startsWith('CSP:')));
  a.errs.splice(before);

  // 3. обычная работа под политикой: страница грузится без нарушений, синхронизация идёт
  C('данные сохраняются и читаются (запросы к GitHub разрешены)', await zev(a, () => !!(KEY && me())));
  noErrors([a]);
  await b.close(); CUR.close(); finish();
})();
