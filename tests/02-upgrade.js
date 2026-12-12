'use strict';
/* Переход на новую защиту без повторного входа; ручная смена ключа при сотрудниках со старой защитой.
   Запуск: node tests/run.js (все) или node tests/02-upgrade.js */
const { chromium, ROOT, H, files, log, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, login, setup, dlg } = require('./lib');

/* ждём нужного состояния, а не фиксированное время: на медленной машине (GitHub Actions) шаги идут дольше */
const until=async(fn,ms=30000)=>{const t=Date.now();for(;;){let v;try{v=await fn()}catch(e){v=false}if(v||Date.now()-t>ms)return v;await new Promise(r=>setTimeout(r,250))}};
(async()=>{const b=await chromium.launch();
  const CUR=await site(ROOT),OLD=await oldSite('fba85aa');
  const o=await dev(b,OLD.url);await o.z.locator('#pwName').fill('Владелец');await o.z.locator('#pw1').fill('owner-pass-1');await o.z.locator('#pw2').fill('owner-pass-1');await o.z.locator('#pwNew').click();await o.waitForTimeout(5000);
  await zev(o,async()=>{const id=uid();state.users[id]={id,name:'Иванов',role:'sc',u:now()};await setUserPw(id,'ivanov-1');commit()});await until(()=>F('zapis.json').u.length>=2);await o.waitForTimeout(500);
  // устройство Иванова: вошёл в СТАРОЙ версии (ключ сохранён), потом сайт обновился
  const ctx=await b.newContext();await ctx.route('https://api.github.com/**',H);await ctx.addInitScript(()=>{if(!localStorage.getItem('shift-gh-token'))localStorage.setItem('shift-gh-token','github_pat_x')});
  const iv=await ctx.newPage();iv.errs=[];iv.on('pageerror',e=>iv.errs.push(e.message));await iv.goto(OLD.url+'index.html');await iv.waitForTimeout(2500);iv.z=iv.frameLocator('#fz');await login(iv,'ivanov-1');
  const kv=await iv.evaluate(()=>localStorage.getItem('zap-key'));
  await ctx.addInitScript(k=>{localStorage.setItem('zap-key',k)},kv);
  const iv2=await ctx.newPage();iv2.errs=[];iv2.on('pageerror',e=>iv2.errs.push(e.message));await iv.close();await iv2.goto(CUR.url+'index.html');iv2.z=iv2.frameLocator('#fz');await until(()=>iv2.z.locator('#pwM').isVisible());await iv2.waitForTimeout(300);
  const dt=await iv2.z.locator('#pwT').innerText().catch(()=>'');const shown=await iv2.z.locator('#pwM').isVisible();
  C('новая версия просит Иванова подтвердить пароль ('+dt.slice(0,40)+'…)',shown&&/один раз/.test(dt));
  await iv2.evaluate(()=>showTab('zapis'));await dlg(iv2,'ivanov-1');
  let ids=await zev(iv2,()=>{const r={};for(const k in state.users)r[state.users[k].name]=k;return r});
  await until(()=>F('zapis.json').u.find(e=>e.id===ids['Иванов']).pk);
  C('Иванов переведён на новую защиту без повторного входа',!!F('zapis.json').u.find(e=>e.id===ids['Иванов']).pk);
  // владелец ещё на старой защите, но не входит заново; добавим Козлова в старой версии → у него старая защита
  await zev(o,async()=>{await pull();const id=uid();state.users[id]={id,name:'Козлов',role:'sc',u:now()};await setUserPw(id,'kozlov-1');commit()});await until(()=>F('zapis.json').u.length>=3);await o.waitForTimeout(500);await o.context().close();
  const ow=await dev(b,CUR.url);await login(ow,'owner-pass-1');await ow.waitForTimeout(3000);
  ids=await zev(ow,()=>{const r={};for(const k in state.users)r[state.users[k].name]=k;return r});
  C('у Козлова старая защита',!!F('zapis.json').u.find(e=>e.id===ids['Козлов']).w);
  // ручная смена ключа: предупреждение о Козлове, затем пароль
  await ow.evaluate(()=>showTab('zapis'));await ow.waitForTimeout(400);await zev(ow,()=>{zApi.open('u')});await ow.waitForTimeout(400);await zev(ow,()=>{const d=document.getElementById('usrD');if(d)d.open=true});
  await ow.z.locator('#rotGo').click();await ow.waitForTimeout(700);const wt=await ow.z.locator('#pwT').innerText();
  C('предупреждение называет Козлова',/Козлов/.test(wt));await ow.z.locator('#pwOk').click();await ow.waitForTimeout(500);await dlg(ow,'owner-pass-1');await until(async()=>/Козлов/.test(await ow.z.locator('#uErr').innerText()),40000);
  const m=await ow.z.locator('#uErr').innerText();console.log('     сообщение:',m);C('сообщение: у Козлова нет доступа',/Козлов/.test(m));
  const k1=await b.newContext();await k1.route('https://api.github.com/**',H);await k1.addInitScript(()=>{localStorage.setItem('shift-gh-token','github_pat_x')});const kp=await k1.newPage();await kp.goto(CUR.url+'index.html');await kp.waitForTimeout(2500);kp.z=kp.frameLocator('#fz');
  await login(kp,'kozlov-1');C('Козлов со старым паролем не входит',!(await kp.z.locator('#app').isVisible()));
  // владелец задаёт Козлову новый пароль
  await zev(ow,()=>renderUsers());await zev(ow,()=>{const d=document.getElementById('usrD');if(d)d.open=true});await ow.z.locator('[data-up="'+ids['Козлов']+'"]').click();await ow.waitForTimeout(400);
  await ow.z.locator('#pwI').fill('kozlov-2');await ow.z.locator('#pwI2').fill('kozlov-2');await ow.z.locator('#pwOk').click();
  await until(()=>F('zapis.json').u.find(e=>e.id===ids['Козлов']).pk);await ow.waitForTimeout(500);
  await kp.reload();await kp.waitForTimeout(2500);kp.z=kp.frameLocator('#fz');await login(kp,'kozlov-2');C('Козлов входит с новым паролем',await until(()=>kp.z.locator('#app').isVisible()));
  noErrors([iv2,ow]);
  await b.close();finish()})();
