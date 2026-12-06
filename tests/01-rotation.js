'use strict';
/* Смена ключа данных: переход со старой защиты, удаление сотрудника, старый ключ не открывает новые данные.
   Запуск: node tests/run.js (все) или node tests/01-rotation.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg, reload } = require('./lib');
(async()=>{const b=await chromium.launch();
  const CUR=await site(ROOT),OLD=await oldSite('fba85aa');  // fba85aa — версия до смены ключа (старая защита)
  // 1. старая версия: разработчик, два сотрудника, запись и график
  const o=await dev(b,OLD.url);await o.z.locator('#pwName').fill('Владелец');await o.z.locator('#pw1').fill('owner-pass-1');await o.z.locator('#pw2').fill('owner-pass-1');await o.z.locator('#pwNew').click();await o.waitForTimeout(5000);
  await zev(o,async()=>{for(const [n,pw] of [['Петров','petrov-1'],['Сидоров','sidorov-1']]){const id=uid();state.users[id]={id,name:n,role:'sc',u:now()};await setUserPw(id,pw)}state.b.t1={id:'t1',date:'2026-12-06',client:'Тестовый клиент',phone:'77000000000',u:now()};commit()});
  await o.waitForTimeout(4000);const f0=F('zapis.json');C('старая версия: файл старого формата, 3 пользователя',f0.u.length===3&&f0.u.every(e=>e.w&&!e.pk)&&!f0.kid);
  C('старая версия: график создан',!!files['data.json']);await o.context().close();
  // 2. новая версия: Петров входит → переходит на новую защиту
  const pe=await dev(b,CUR.url);await login(pe,'petrov-1');C('Петров вошёл (старая защита)',await pe.z.locator('#app').isVisible());await pe.waitForTimeout(4000);
  let f1=F('zapis.json'),ids=await zev(pe,()=>{const r={};for(const k in state.users)r[state.users[k].name]=k;return r});
  const ent=id=>F('zapis.json').u.find(e=>e.id===id);
  C('Петров переведён на новую защиту (pk, без w)',!!(ent(ids['Петров'])&&ent(ids['Петров']).pk&&!ent(ids['Петров']).w));
  C('Сидоров пока на старой защите',!!(ent(ids['Сидоров'])&&ent(ids['Сидоров']).w));
  // 3. Сидоров входит на своём устройстве и запоминает ключ (как будто сохранил его)
  const si=await dev(b,CUR.url);await login(si,'sidorov-1');C('Сидоров вошёл',await si.z.locator('#app').isVisible());await si.waitForTimeout(3000);
  const sidKey=await zev(si,()=>JSON.stringify({k:b64(KEYX)}));
  // 4. Владелец (новая версия, кэшированный вход по старой защите) — подтверждение пароля
  const ow=await dev(b,CUR.url);await login(ow,'owner-pass-1');await ow.waitForTimeout(3000);
  C('владелец переведён на новую защиту при входе',!!ent(ids['Владелец']).pk);
  // создаём ещё одного со старой защитой не получится в новой версии — проверим, что новые пользователи сразу с новой
  await zev(ow,async()=>{const id=uid();state.users[id]={id,name:'Новиков',role:'sc',u:now()};await setUserPw(id,'novikov-1');commit()});await ow.waitForTimeout(3000);
  ids=await zev(ow,()=>{const r={};for(const k in state.users)r[state.users[k].name]=k;return r});
  C('новый пользователь сразу с новой защитой',!!ent(ids['Новиков']).pk);
  // 5. Удаляем Сидорова → смена ключа
  await ow.evaluate(()=>showTab('zapis'));await ow.waitForTimeout(500);await zev(ow,()=>{zApi.open('u')});await ow.waitForTimeout(500);
  await zev(ow,()=>{const d=document.getElementById('usrD');if(d)d.open=true});
  const btn=ow.z.locator('[data-ud="'+ids['Сидоров']+'"]');await btn.click();await btn.click();await ow.waitForTimeout(800);
  await dlg(ow,'owner-pass-1');await ow.waitForTimeout(9000);
  const msg=await ow.z.locator('#uErr').innerText();console.log('     сообщение:',msg);
  const f2=F('zapis.json'),g2=F('data.json');
  C('ключ сменён: у файла новый kid',!!f2.kid);
  C('график перешифрован новым ключом',g2.kid===f2.kid);
  C('удалённого Сидорова нет в списке ключей',!f2.u.some(e=>e.id===ids['Сидоров']));
  C('у оставшихся (Владелец, Петров, Новиков) — выдан новый ключ',['Владелец','Петров','Новиков'].every(nm=>{const e=f2.u.find(x=>x.id===ids[nm]);return e&&e.pk&&e.kw}));
  // 6. Старый ключ Сидорова не открывает новые данные
  const can=await si.evaluate(async([kraw,f])=>{const k=await crypto.subtle.importKey('raw',Uint8Array.from(atob(JSON.parse(kraw).k),c=>c.charCodeAt(0)),{name:'AES-GCM'},false,['decrypt']);
    try{await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(atob(f.iv),c=>c.charCodeAt(0))},k,Uint8Array.from(atob(f.ct),c=>c.charCodeAt(0)));return true}catch(e){return false}},[sidKey,f2]);
  C('сохранённый Сидоровым старый ключ НЕ открывает новые записи',can===false);
  const can2=await si.evaluate(async([kraw,f])=>{const k=await crypto.subtle.importKey('raw',Uint8Array.from(atob(JSON.parse(kraw).k),c=>c.charCodeAt(0)),{name:'AES-GCM'},false,['decrypt']);
    try{await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(atob(f.iv),c=>c.charCodeAt(0))},k,Uint8Array.from(atob(f.ct),c=>c.charCodeAt(0)));return true}catch(e){return false}},[sidKey,g2]);
  C('и новый график тоже не открывает',can2===false);
  // 7. Устройство Сидорова: выход; его пароль больше не подходит
  await zev(si,()=>pull());await si.waitForTimeout(3000);C('у Сидорова выход на экран входа',await si.z.locator('#lockBox').isVisible());
  await login(si,'sidorov-1');C('пароль Сидорова больше не подходит',!(await si.z.locator('#app').isVisible()));
  // 8. Петров: на его устройстве просьба войти заново; входит, видит запись и график
  await zev(pe,()=>pull());await pe.waitForTimeout(3000);const lt=await pe.z.locator('#lockBox').innerText();console.log('     экран Петрова:',JSON.stringify(lt.slice(0,160)));
  C('у Петрова сообщение «сменил ключ данных»',/сменил ключ данных/.test(lt));
  await login(pe,'petrov-1');C('Петров вошёл с новым ключом',await pe.z.locator('#app').isVisible());await pe.waitForTimeout(3000);
  C('Петров видит запись клиента',await zev(pe,()=>!!(state.b.t1&&state.b.t1.client==='Тестовый клиент')));
  C('у Петрова загружен график',await zev(pe,()=>G.ok===true));
  // 9. новое устройство Новикова
  const nv=await dev(b,CUR.url);await login(nv,'novikov-1');C('Новиков входит на новом устройстве',await nv.z.locator('#app').isVisible());
  noErrors([pe,ow,nv,si]);
  await b.close();finish()})();

