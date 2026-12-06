'use strict';
/* Вход по имени и паролю: список имён, одинаковые пароли у разных людей, запоминание последнего.
   Запуск: node tests/run.js (все) или node tests/03-name-login.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg } = require('./lib');

async function loginAs(p,name,pw){const v=await p.z.locator('#pwWho option',{hasText:name}).getAttribute('value');await p.z.locator('#pwWho').selectOption(v);await p.z.locator('#pw1').fill(pw);await p.z.locator('#pwGo').click();await p.waitForTimeout(3500)}
(async()=>{const b=await chromium.launch();
  const CUR=await site(ROOT),OLD=await oldSite('fba85aa');
  // старая версия: файл без имён в записях
  const o=await dev(b,OLD.url);await o.z.locator('#pwName').fill('Владелец');await o.z.locator('#pw1').fill('owner-pass-1');await o.z.locator('#pw2').fill('owner-pass-1');await o.z.locator('#pwNew').click();await o.waitForTimeout(5000);
  await zev(o,async()=>{const id=uid();state.users[id]={id,name:'Петров',role:'sc',u:now()};await setUserPw(id,'petrov-1');commit()});await o.waitForTimeout(3000);await o.context().close();
  // новая версия, файл без имён → вход по одному паролю
  const p1=await dev(b,CUR.url);C('переходный режим: списка имён нет',!(await p1.z.locator('#pwWho').count()));
  await login(p1,'owner-pass-1');C('переходный режим: вход по паролю',await p1.z.locator('#app').isVisible());await p1.waitForTimeout(4000);
  C('после записи новой версией в файле есть имена',F('zapis.json').u.every(e=>e.n));
  // одинаковые пароли теперь разрешены
  const r=await zev(p1,async()=>{const id=uid();state.users[id]={id,name:'Сидоров',role:'sc',u:now()};const e=await setUserPw(id,'petrov-1');commit();return e});
  C('одинаковый пароль у двух людей разрешён (нет утечки «пароль занят»)',r==='');await p1.waitForTimeout(4000);
  // вход по имени
  const p2=await dev(b,CUR.url);const opts=await p2.z.locator('#pwWho option').allInnerTexts();console.log('     список:',opts.join(' | '));
  C('на экране входа список имён',opts.includes('Петров')&&opts.includes('Сидоров')&&opts.includes('Владелец'));
  await p2.z.locator('#pw1').fill('petrov-1');await p2.z.locator('#pwGo').click();await p2.waitForTimeout(800);
  C('без выбора имени — подсказка',/Выберите себя/.test(await p2.z.locator('#pwErr').innerText()));
  await loginAs(p2,'Владелец','petrov-1');C('чужой пароль к выбранному имени не подходит',!(await p2.z.locator('#app').isVisible()));
  await loginAs(p2,'Сидоров','petrov-1');C('Сидоров входит своим (совпадающим с Петровым) паролем',await p2.z.locator('#app').isVisible());
  C('вошёл именно Сидоров',await zev(p2,()=>me().name)==='Сидоров');
  const p3=await dev(b,CUR.url);await loginAs(p3,'Петров','petrov-1');C('Петров с тем же паролем входит как Петров',await zev(p3,()=>me().name)==='Петров');
  await zev(p3,()=>doLogout());await p3.waitForTimeout(1500);
  const sel=await p3.z.locator('#pwWho').evaluate(e=>e.options[e.selectedIndex].text);C('устройство запомнило последнее имя ('+sel+')',sel==='Петров');
  // браузер не должен сохранять и подставлять пароль входа: поле не «пароль» для браузера, автозаполнение выключено
  C('поле пароля входа — без сохранения паролей браузером',await p3.z.locator('#pw1').evaluate(e=>e.type==='text'&&e.autocomplete==='off'&&e.classList.contains('pwx')));
  // выбрал себя и набирает пароль — проверка связи (раз в минуту, при возврате в окно) не сбрасывает имя и пароль
  const vS=await p3.z.locator('#pwWho option',{hasText:'Сидоров'}).getAttribute('value');
  await p3.z.locator('#pwWho').selectOption(vS);await p3.z.locator('#pw1').click();await p3.keyboard.type('petr',{delay:50});
  await zev(p3,()=>pull());await p3.waitForTimeout(1500);await zev(p3,()=>showLock());await p3.keyboard.type('ov-1',{delay:50});
  C('после проверки связи имя осталось, пароль набран целиком, фокус в поле',await p3.z.locator('#pwWho').inputValue()===vS&&await p3.z.locator('#pw1').inputValue()==='petrov-1'&&await zev(p3,()=>document.activeElement.id)==='pw1');
  await zev(p3,()=>showLock('Проверка: сообщение изменилось'));
  C('экран перестроился (новое сообщение) — имя и пароль сохранены',await p3.z.locator('#pwWho').inputValue()===vS&&await p3.z.locator('#pw1').inputValue()==='petrov-1');
  await p3.z.locator('#pwGo').click();await p3.waitForTimeout(3500);
  C('вход тем, кого выбрали',await zev(p3,()=>me()&&me().name)==='Сидоров');
  await zev(p3,()=>doLogout());await p3.waitForTimeout(1500);
  C('после выхода пароль в поле не остался',await p3.z.locator('#pw1').inputValue()==='');
  noErrors([p1,p2,p3]);
  await b.close();finish()})();
