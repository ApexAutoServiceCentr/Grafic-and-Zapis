'use strict';
/* Сайт в программе для ПК (имитация): ключ данных и токен GitHub в хранилище Windows, перенос со старых версий.
   Запуск: node tests/run.js (все) или node tests/06-desktop-store.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg, reload } = require('./lib');

// имитация программы для ПК: хранилище «Windows» в localStorage['__win'] (в виде ENC:...); включается флагом __dk
const FAKE=()=>{if(localStorage.getItem('__dk')!=='1'||window.parent!==window)return;let fail=localStorage.getItem('__dkfail')==='1';
  window.apexDesktop={isDesktop:true,keyStore:{get:async()=>({ok:true,v:localStorage.getItem('__win')?atob(localStorage.getItem('__win').slice(4)):''}),
    set:async v=>{if(fail)return{ok:false};localStorage.setItem('__win','ENC:'+btoa(v));return{ok:true}},del:async()=>{localStorage.removeItem('__win');return{ok:true}}},
    tokenStore:{get:async()=>({ok:true,v:localStorage.getItem('__wintok')?atob(localStorage.getItem('__wintok').slice(4)):''}),
    set:async v=>{if(fail)return{ok:false};localStorage.setItem('__wintok','ENC:'+btoa(v));return{ok:true}},del:async()=>{localStorage.removeItem('__wintok');return{ok:true}}}}};
const idbGet=p=>zev(p,()=>new Promise(r=>{const q=indexedDB.open('apex-keys',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>{const t=q.result.transaction('k').objectStore('k').get('zap');t.onsuccess=()=>r(t.result?true:null)}}));
const ls=(p,k)=>zev(p,(e,k)=>localStorage.getItem(k),k);const setls=(p,k,v)=>zev(p,(e,[k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v),[k,v]);
async function devDK(b,url,on){const c=await b.newContext();await c.route('https://api.github.com/**',H);await c.addInitScript(()=>{if(!localStorage.getItem('shift-gh-token')&&!localStorage.getItem('__wintok')&&!localStorage.getItem('__notok'))localStorage.setItem('shift-gh-token','github_pat_x')});if(on)await c.addInitScript(()=>localStorage.setItem('__dk','1'));await c.addInitScript(FAKE);const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto(url+'index.html');await p.waitForTimeout(2500);p.z=p.frameLocator('#fz');return p}
(async()=>{const b=await chromium.launch();
  const CUR=await site(ROOT);
  // владелец в браузере создаёт данные
  const o=await dev(b,CUR.url);await o.z.locator('#pwName').fill('Владелец');await o.z.locator('#pw1').fill('owner-pass-1');await o.z.locator('#pw2').fill('owner-pass-1');await o.z.locator('#pwNew').click();await o.waitForTimeout(5000);
  await zev(o,async()=>{state.b.t1={id:'t1',date:'2026-12-06',client:'Тестовый клиент',phone:'77000000000',u:now()};for(const [n,pw] of [['Петров','petrov-1']]){const id=uid();state.users[id]={id,name:n,role:'sc',u:now()};await setUserPw(id,pw)}commit()});await o.waitForTimeout(4000);
  // 1. новая программа для ПК: вход
  const d=await devDK(b,CUR.url,true);await login(d,'petrov-1');C('вход в программе для ПК',await d.z.locator('#app').isVisible());
  C('ключ в хранилище Windows',/^ENC:/.test(await ls(d,'__win')||'')&&await zev(d,()=>KSTORE)==='win');
  C('в IndexedDB ключа нет',(await idbGet(d))===null);
  await reload(d);C('после перезапуска вход сохранён, ключ из Windows',await d.z.locator('#app').isVisible()&&await zev(d,()=>KSTORE)==='win'&&await zev(d,()=>!!state.b.t1));
  const gv=(p,x)=>p.frameLocator('#fg').locator('body').evaluate(x);
  C('токен перенесён в хранилище Windows, в localStorage его нет',(await ls(d,'__wintok'))==='ENC:'+Buffer.from('github_pat_x').toString('base64')&&(await ls(d,'shift-gh-token'))===null);
  C('после перезапуска токен есть и в «Записи», и в «Графике»',await zev(d,()=>token)==='github_pat_x'&&await gv(d,()=>token)==='github_pat_x'&&await zev(d,()=>canWrite));
  const w0=log.length;await zev(d,()=>{state.b.t2={id:'t2',date:'2026-12-07',client:'Второй',phone:'77000000001',u:now()};commit()});await d.waitForTimeout(4000);
  C('с токеном из Windows данные сохраняются',log.slice(w0).some(x=>/zapis.json/.test(x)));
  // ввод нового токена в настройках
  await zev(d,()=>{ghOpen=false;document.getElementById('gToggle').click();document.getElementById('ghTok').value='github_pat_NEW';document.getElementById('ghSave').click()});await d.waitForTimeout(2500);
  C('новый токен — в Windows, не в localStorage',(await ls(d,'__wintok'))==='ENC:'+Buffer.from('github_pat_NEW').toString('base64')&&(await ls(d,'shift-gh-token'))===null);
  C('«График» подхватил новый токен без перезагрузки',await gv(d,()=>token)==='github_pat_NEW');
  await setls(d,'__notok','1');await zev(d,()=>{document.getElementById('ghDel').click()});await d.waitForTimeout(1500);
  C('удаление токена стирает его из Windows и из «Графика»',(await ls(d,'__wintok'))===null&&await gv(d,()=>token)==='');
  await zev(d,()=>{document.getElementById('ghTok').value='github_pat_x';document.getElementById('ghSave').click()});await d.waitForTimeout(2500);await setls(d,'__notok',null);
  C('ключ неизвлекаемый и в памяти без байтов',await zev(d,async()=>{try{await crypto.subtle.exportKey('raw',KEY);return false}catch(e){return KEYX===null}}));
  await zev(d,()=>doLogout());await d.waitForTimeout(800);C('выход стирает ключ из Windows',(await ls(d,'__win'))===null);
  // 2. программа обновилась, а вход был раньше (ключ в IndexedDB) → один раз спрашивает пароль и переносит
  const m=await devDK(b,CUR.url,false);await login(m,'petrov-1');C('старая программа: ключ в IndexedDB',(await idbGet(m))===true&&await zev(m,()=>KSTORE)==='idb');
  await setls(m,'__dk','1');await reload(m);C('после обновления программы вход сохранён',await m.z.locator('#app').isVisible()&&await zev(m,()=>KSTORE)==='idb');
  await m.evaluate(()=>showTab('zapis'));await m.waitForTimeout(8000);C('один раз спрашивает пароль',/защищён Windows/.test(await m.z.locator('#pwT').innerText())&&await m.z.locator('#pwM').isVisible());
  await dlg(m,'petrov-1');await m.waitForTimeout(3000);
  C('ключ перенесён в Windows и удалён из IndexedDB',await zev(m,()=>KSTORE)==='win'&&/^ENC:/.test(await ls(m,'__win')||'')&&(await idbGet(m))===null);
  await reload(m);await m.waitForTimeout(8000);C('после перезапуска — из Windows, пароль больше не спрашивает',await zev(m,()=>KSTORE)==='win'&&!(await m.z.locator('#pwM').isVisible()));
  // 3. хранилище Windows не сработало → IndexedDB, программа работает
  const f=await devDK(b,CUR.url,true);await setls(f,'__dkfail','1');await reload(f);await login(f,'owner-pass-1');
  C('хранилище Windows отказало — ключ в IndexedDB, вход работает',await f.z.locator('#app').isVisible()&&await zev(f,()=>KSTORE)==='idb'&&(await idbGet(f))===true);
  noErrors([o,d,m,f]);
  await b.close();finish()})();
