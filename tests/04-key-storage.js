'use strict';
/* Ключ данных на устройстве: неизвлекаемый, в IndexedDB; переезд со старого хранения в localStorage.
   Запуск: node tests/run.js (все) или node tests/04-key-storage.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg, reload } = require('./lib');

const idbGet=p=>zev(p,()=>new Promise(r=>{const q=indexedDB.open('apex-keys',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>{const t=q.result.transaction('k').objectStore('k').get('zap');t.onsuccess=()=>{const o=t.result;r(o?{ext:o.k.extractable,type:o.k.type,uid:o.uid}:null)}}}));
const ls=(p,k)=>zev(p,(e,k)=>localStorage.getItem(k),k);
(async()=>{const b=await chromium.launch();
  const CUR=await site(ROOT),SW=await oldSite('47ccd54');  // 47ccd54 — последняя версия, хранившая ключ строкой в localStorage; потом на том же адресе — текущая
  // 1. старая версия на том же адресе: ключ строкой в localStorage
  const o=await dev(b,SW.url);await o.z.locator('#pwName').fill('Владелец');await o.z.locator('#pw1').fill('owner-pass-1');await o.z.locator('#pw2').fill('owner-pass-1');await o.z.locator('#pwNew').click();await o.waitForTimeout(5000);
  await zev(o,()=>{state.b.t1={id:'t1',date:'2026-12-06',client:'Тестовый клиент',phone:'77000000000',u:now()};commit()});await o.waitForTimeout(3000);
  C('старая версия: ключ лежит строкой в localStorage',!!JSON.parse(await ls(o,'zap-key')||'{}').k);
  // 2. сайт обновился → перезагрузка
  SW.setRoot(ROOT);await reload(o);
  C('после обновления вход сохранён (без пароля)',await o.z.locator('#app').isVisible());
  C('запись клиента читается',await zev(o,()=>!!(state.b.t1&&state.b.t1.client==='Тестовый клиент')));
  C('строки с ключом в localStorage больше нет',(await ls(o,'zap-key'))===null);
  let k=await idbGet(o);C('ключ в IndexedDB, неизвлекаемый',k&&k.type==='secret'&&k.ext===false);
  // 3. ещё перезагрузка — ключ берётся из IndexedDB
  await reload(o);C('после второй перезагрузки вход сохранён',await o.z.locator('#app').isVisible());
  C('скрипт не может достать байты ключа',await zev(o,async()=>{try{await crypto.subtle.exportKey('raw',KEY);return false}catch(e){return true}}));
  C('в localStorage нет байтов ключа',await zev(o,()=>!Object.keys(localStorage).some(k=>/key/i.test(k))));
  // 4. выдать доступ после перезагрузки → спрашивает свой пароль
  await o.evaluate(()=>showTab('zapis'));await o.waitForTimeout(500);await zev(o,()=>{renderUsers();document.getElementById('nuName').value='Петров';document.getElementById('nuPw').value='petrov-1';document.getElementById('nuGo').click()});await o.waitForTimeout(800);
  C('при добавлении сотрудника просит свой пароль',await o.z.locator('#pwM').isVisible());
  await dlg(o,'wrong-pass');await o.waitForTimeout(2500);C('неверный пароль не принят',/неверный/i.test(await o.z.locator('#pwE').innerText()));
  await dlg(o,'owner-pass-1');await o.waitForTimeout(3500);
  C('Петров добавлен',await zev(o,()=>Object.values(state.users).some(u=>u.name==='Петров'&&u.pk)));
  await zev(o,()=>{document.getElementById('nuName').value='Сидоров';document.getElementById('nuPw').value='sidorov-1';document.getElementById('nuGo').click()});await o.waitForTimeout(3500);
  C('второй раз в том же сеансе пароль не спрашивает',!(await o.z.locator('#pwM').isVisible())&&await zev(o,()=>Object.values(state.users).some(u=>u.name==='Сидоров')));
  await o.waitForTimeout(3000);
  const pe=await dev(b,CUR.url);await login(pe,'petrov-1');C('Петров входит на другом устройстве',await pe.z.locator('#app').isVisible());
  C('Петров видит запись',await zev(pe,()=>!!state.b.t1));
  k=await idbGet(pe);C('у Петрова ключ сразу в IndexedDB',k&&k.ext===false&&(await ls(pe,'zap-key'))===null);
  // 5. смена ключа после перезагрузки (пароль спрашивается в самом диалоге)
  await reload(o);await o.evaluate(()=>showTab('zapis'));await zev(o,()=>{rotateFlow('')});await o.waitForTimeout(800);await dlg(o,'owner-pass-1');await o.waitForTimeout(9000);
  console.log('    ',await zev(o,()=>uMsg+' | '+(document.getElementById('uErr')||{}).textContent+' | pwM '+!document.getElementById('pwM').hidden+' '+document.getElementById('pwT').textContent),F('zapis.json').kid);C('смена ключа после перезагрузки прошла',/сменён/.test(await zev(o,()=>uMsg+(document.getElementById('uErr')||{}).textContent)));
  await reload(o);C('после смены и перезагрузки вход сохранён',await o.z.locator('#app').isVisible()&&await zev(o,()=>!!state.b.t1));
  // 6. выход
  await zev(o,()=>doLogout());await o.waitForTimeout(1000);C('выход стирает ключ с устройства',(await idbGet(o))===null);
  await reload(o);C('после выхода и перезагрузки — экран входа',!(await o.z.locator('#app').isVisible()));
  noErrors([o,pe]);
  await b.close();finish()})();
