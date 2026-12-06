'use strict';
/* Автообновление при выходе новой версии сайта: ждёт, пока сотрудник занят, и обновляется, когда не мешает.
   Запуск: node tests/run.js (все) или node tests/05-auto-update.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg } = require('./lib');

const fs=require('fs'),path=require('path');let COPY;const bump=(f,t)=>fs.appendFileSync(path.join(COPY.dir,f),t);
const fast=p=>p.evaluate(()=>{UPD.every=1500;UPD.confirm=800;UPD.idle=2500;window.MARK=1});
const marked=p=>p.evaluate(()=>window.MARK===1).catch(()=>false);
const banner=p=>p.locator('#upd').isVisible();
(async()=>{const b=await chromium.launch();
  COPY=await copySite();  // копия сайта: в ней «выходит новая версия»
  const p=await dev(b,COPY.url);await p.waitForTimeout(5000);await fast(p);
  await p.evaluate(()=>updCheck());await p.waitForTimeout(4000);
  C('без новой версии полоски нет и перезагрузки нет',!(await banner(p))&&await marked(p));
  // 1. занят: открыт диалог в «Записи»
  await p.evaluate(()=>showTab('zapis'));await zev(p,()=>{pwDialog('Тест',{ph:'x'})});
  bump('grafik.html','\n<!-- v2 -->');await p.evaluate(()=>updCheck());await p.waitForTimeout(6000);
  C('новая версия замечена — полоска видна',await banner(p));
  C('пока открыт диалог, сама не перезагружается',await marked(p));
  // 2. набирается текст
  await zev(p,()=>{document.getElementById('pwNo').click()});await p.waitForTimeout(300);
  await zev(p,()=>{const i=document.querySelector('#lockBox input,#pw1');i&&i.focus();if(i)i.value='черновик'});
  await p.waitForTimeout(5000);C('пока в поле набран текст, не перезагружается',await marked(p));
  // 3. несохранённые изменения + кнопка «Обновить»
  await zev(p,()=>{const i=document.activeElement;if(i){i.value='';i.blur()}window._d=window.apexDirty;window.apexDirty=()=>true});
  await p.waitForTimeout(4000);C('пока есть несохранённое, не перезагружается',await marked(p));
  await p.click('#updGo');await p.waitForTimeout(500);
  C('по кнопке ждёт сохранения',/Сохраняю/.test(await p.locator('#updT').innerText())&&await marked(p));
  bump('common.js','\nwindow.CJV=2;');
  await zev(p,()=>{window.apexDirty=window._d});await p.waitForTimeout(16500);
  C('после сохранения перезагрузилась',!(await marked(p)));
  await p.waitForTimeout(4000);p.z=p.frameLocator('#fz');
  C('после перезагрузки общий common.js свежий',await zev(p,()=>window.CJV===2));
  C('после перезагрузки полоски нет',!(await banner(p)));
  // 4. просто ушли от компьютера — перезагружается сама
  await fast(p);await p.waitForTimeout(500);bump('zapis.html','\n<!-- v3 -->');await p.evaluate(()=>updCheck());await p.waitForTimeout(3000);
  C('после бездействия перезагрузилась сама',!(await marked(p))||await p.evaluate(()=>!UPD.ready).catch(()=>true));
  await p.waitForTimeout(5000);
  // 5. окно свёрнуто
  await fast(p);await p.evaluate(()=>{UPD.idle=999999});bump('obr.html','\n<!-- v4 -->');await p.evaluate(()=>updCheck());await p.waitForTimeout(3000);
  C('активен — ждёт (полоска есть)',await banner(p)&&await marked(p));
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await p.waitForTimeout(1500);
  C('окно свернули — перезагрузилась',!(await marked(p)));
  noErrors([p]);
  await b.close();finish()})();
