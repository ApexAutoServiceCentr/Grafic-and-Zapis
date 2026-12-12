'use strict';
/* Требования к новому паролю (не короче 7, не повторяющийся символ, не распространённый, не ряд клавиш, не дата)
   и индикатор надёжности. Запуск: node tests/run.js 10 */
const { chromium, ROOT, C, finish, noErrors, site, dev, zev, setup } = require('./lib');

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT);
  const a = await dev(b, CUR.url);

  // первая настройка: индикатор и проверка у пароля разработчика
  await a.z.locator('#pwName').fill('Владелец');
  await a.z.locator('#pw1').fill('Zx9#mq2L');
  C('настройка: индикатор под паролем — «не подходит», для разработчика — от 12 символов', /не подходит.*не короче 12/.test(await a.z.locator('.pwmeter').innerText()));
  await a.z.locator('#pw2').fill('Zx9#mq2L'); await a.z.locator('#pwNew').click(); await a.waitForTimeout(500);
  C('настройка: пароль разработчика короче 12 не принимается', /не короче 12/.test(await a.z.locator('#pwErr').innerText()));
  await a.z.locator('#pw1').fill('112233445566'); await a.z.locator('#pw2').fill('112233445566'); await a.z.locator('#pwNew').click(); await a.waitForTimeout(500);
  C('настройка: распространённый пароль не принимается', /распространённый/.test(await a.z.locator('#pwErr').innerText()));
  await a.z.locator('#pw1').fill(''); await a.z.locator('#pw2').fill('');
  await setup(a, 'Владелец', 'owner-pass-1');

  // правила
  const R = await zev(a, () => ['abc123', '1111111', 'ааааааааа', '!!!!!!!!', '12121212', 'password1', 'QWERTY123', '1234567', '87654321', 'qwertyui', 'йцукенгш', 'abcdefgh', '01011990', '1990-05-21',
    'Петров С.', 'kolbasa', 'Кол1баса!', 'Zx9#mq2L'].map(v => [v, pwWeak(v), pwScore(v)]));
  const bad = R.slice(0, 14), ok = R.slice(14);
  C('коротких, одинаковых символов, распространённых, рядов и дат — нет: ' + bad.filter(r => !r[1]).map(r => r[0]).join(','), bad.every(r => r[1]));
  C('короче 7 — «не короче 7 символов»', /не короче 7/.test(R[0][1]));
  C('«1111111» — «одного повторяющегося символа»', /одного повторяющегося символа/.test(R[1][1]));
  C('обычные пароли подходят (в том числе совпадающий с именем): ' + ok.filter(r => r[1]).map(r => r[0]).join(','), ok.every(r => !r[1]));
  C('надёжность растёт: kolbasa < Кол1баса! < Zx9#mq2L-длинный', R[15][2] === 1 && R[16][2] >= 2 && (await zev(a, () => pwScore('Zx9#mq2L-Rt5!wq'))) === 4);

  // длиннее — для разработчика, директора и руководителя сервиса
  const S = await zev(a, () => [pwWeak('Zx9#mq2Lab', 'owner'), pwWeak('Zx9#mq2Lab', 'dir'), pwWeak('Zx9#mq2Lab', 'head'), pwWeak('Zx9#mq2Lab', 'sc'), pwWeak('Zx9#mq2Lab', 'mc'), pwWeak('Zx9#mq2Lab-x1', 'dir'), pwScore('Zx9#mq2Lab', 'owner')]);
  C('10 символов: разработчику, директору, руководителю — мало; консультанту и мастеру — можно', /Директор.*не короче 12/.test(S[1]) && /не короче 12/.test(S[0]) && /не короче 12/.test(S[2]) && !S[3] && !S[4] && !S[5] && S[6] === 0);

  // добавление пользователя
  await a.evaluate(() => showTab('zapis')); await zev(a, () => { if (!uOpen) zApi.open('u'); renderUsers(); document.getElementById('usrD').open = true; }); await a.waitForTimeout(300);
  await a.z.locator('#nuName').fill('Петров'); await a.z.locator('#nuPw').fill('7777777');
  C('добавление: индикатор под паролем', /не подходит/.test(await a.z.locator('#usr .pwmeter').innerText()));
  await a.z.locator('#nuGo').click(); await a.waitForTimeout(500);
  C('добавление: «7777777» не принимается', /одного повторяющегося символа/.test(await a.z.locator('#uErr').innerText()) && !(await zev(a, () => Object.values(state.users).some(u => u.name === 'Петров'))));
  // руководителю сервиса короткий пароль не подходит, индикатор и подсказка меняются вместе с ролью
  await a.z.locator('#nuRole').selectOption('head'); await a.z.locator('#nuPw').fill('petrov-1');
  C('добавление руководителя: подсказка и индикатор — «не короче 12»', /не короче 12/.test(await a.z.locator('#nuPw').getAttribute('placeholder')) && /не короче 12/.test(await a.z.locator('#usr .pwmeter').innerText()));
  await a.z.locator('#nuGo').click(); await a.waitForTimeout(500);
  C('добавление руководителя: «petrov-1» не принимается', /Руководитель сервиса.*не короче 12/.test(await a.z.locator('#uErr').innerText()));
  await a.z.locator('#nuRole').selectOption('sc');
  C('роль консультанта — снова «не короче 7», пароль подходит', /не короче 7/.test(await a.z.locator('#nuPw').getAttribute('placeholder')) && !/не подходит/.test(await a.z.locator('#usr .pwmeter').innerText()));
  await a.z.locator('#nuPw').fill('petrov-1'); await a.z.locator('#nuGo').click(); await a.waitForTimeout(2500);
  C('добавление: нормальный пароль принят', await zev(a, () => Object.values(state.users).some(u => u.name === 'Петров' && !u.del)));

  // «Новый пароль» сотруднику — индикатор в окне, слабый не принимается
  const pid = await zev(a, () => Object.keys(state.users).find(k => state.users[k].name === 'Петров'));
  await zev(a, () => { if (!uOpen) zApi.open('u'); renderUsers(); document.getElementById('usrD').open = true; }); await a.waitForTimeout(300);
  await a.z.locator(`[data-up="${pid}"]`).click(); await a.waitForTimeout(400);
  await a.z.locator('#pwI').fill('Кол1баса!');
  C('окно нового пароля: индикатор «хороший» или «надёжный»', /хороший|надёжный/.test(await a.z.locator('#pwM .pwmeter').innerText()));
  await a.z.locator('#pwI').fill('12345678'); await a.z.locator('#pwI2').fill('12345678'); await a.z.locator('#pwOk').click(); await a.waitForTimeout(500);
  C('окно нового пароля: ряд цифр не принимается', /Ряд клавиш/.test(await a.z.locator('#pwE').innerText()));
  await a.z.locator('#pwNo').click(); await a.waitForTimeout(300);

  // повысили до руководителя — нынешний пароль работает, новый — от 12
  await zev(a, (_, id) => { const s = document.querySelector('[data-ur="' + id + '"]'); s.value = 'head'; s.dispatchEvent(new Event('change', { bubbles: true })); }, pid); await a.waitForTimeout(500);
  C('смена роли на руководителя: сообщение про 12 символов', /не короче 12/.test(await a.z.locator('#uErr').innerText()));
  await a.z.locator(`[data-up="${pid}"]`).click(); await a.waitForTimeout(400);
  await a.z.locator('#pwI').fill('Petrov-pass9'); await a.z.locator('#pwI2').fill('Petrov-pass9');
  C('окно нового пароля руководителю: подсказка «не короче 12», 12 символов подходят', /не короче 12/.test(await a.z.locator('#pwI').getAttribute('placeholder')) && !/не подходит/.test(await a.z.locator('#pwM .pwmeter').innerText()));
  await a.z.locator('#pwI').fill('Petrov-p9'); await a.z.locator('#pwI2').fill('Petrov-p9'); await a.z.locator('#pwOk').click(); await a.waitForTimeout(500);
  C('окно нового пароля руководителю: 9 символов не принимается', /не короче 12/.test(await a.z.locator('#pwE').innerText()));
  await a.z.locator('#pwNo').click(); await a.waitForTimeout(300);
  C('окно проверки своего пароля — без индикатора', await zev(a, () => { pwDialog('Проверка', { ph: 'Ваш пароль' }); const r = !document.querySelector('#pwM .pwmeter'); document.getElementById('pwNo').click(); return r; }));

  noErrors([a]);
  await b.close(); finish();
})();
