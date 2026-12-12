'use strict';
/* Программа для ПК (desktop/app/main.js): хранение ключа данных и токена в хранилище Windows.
   Electron подменён: safeStorage «шифрует» префиксом ENC:, остальное — заглушки. Запуск: node tests/desktop-main.js */
const path=require('path'),fs=require('fs'),os=require('os'),Module=require('module');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'apx-'));process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});let handlers={};
function P(name,over){const cache={};const f=function(){return P(name+'()')};return new Proxy(f,{get(t,k){if(over&&k in over)return over[k];if(k==='then')return undefined;if(k===Symbol.toPrimitive)return()=>name;return cache[k]||(cache[k]=P(name+'.'+String(k)))},construct(){return P('new '+name)},apply(){return P(name+'()')}})}
let enc=true;
/* как в Electron 45+: только асинхронные функции (синхронных нет — их вызов уронил бы тест) */
const safeStorage={isAsyncEncryptionAvailable:async()=>enc,getSelectedStorageBackend:()=>'dpapi',encryptStringAsync:async s=>Buffer.from('ENC:'+Buffer.from(s).toString('base64')),decryptStringAsync:async b=>{b=b.toString();if(!b.startsWith('ENC:'))throw new Error('bad');return{result:Buffer.from(b.slice(4),'base64').toString(),shouldReEncrypt:false}}};
let readyCb;const app=P('app',{getPath:()=>tmp,setPath(){},setName(){},setAppUserModelId(){},requestSingleInstanceLock:()=>true,getVersion:()=>'1.8.0',whenReady:()=>({then:cb=>{readyCb=cb}}),on(){},quit(){}});
const ipcMain=P('ipcMain',{on(){},handle(n,f){handlers[n]=f}});
const views=[],opened=[];
/* у каждого окна запоминаем обработчики событий (will-navigate и др.), чтобы проверить их ниже */
const electron=P('electron',{app,ipcMain,safeStorage,shell:P('shell',{openExternal:u=>{opened.push(u)}}),WebContentsView:function(){const n='view'+views.length,ev={};const wc=P(n+'.wc',{on(k,f){ev[k]=f},ev});const v=P(n,{webContents:wc});views.push(v);return v}});
const orig=Module._load;Module._load=function(r,...a){return r==='electron'?electron:orig.call(this,r,...a)};
require(path.resolve(__dirname,'..','desktop','app','main.js'));
try{readyCb&&readyCb()}catch(e){console.log('(запуск окна в подмене:',e.message,')')}
(async()=>{
const hs=handlers.secret;const h=(e,c,v)=>hs(e,c,'key',v);let ok=true;const C=(t,c)=>{console.log((c?'OK   ':'FAIL ')+t);if(!c)ok=false};
C('обработчик ключа зарегистрирован',typeof h==='function');
const bad={sender:{},senderFrame:{url:'https://apexautoservicecentr.github.io/Grafic-and-Zapis/'}};
C('чужому окну отказ',(await h(bad,'get')).ok===false);
const SITE='https://apexautoservicecentr.github.io/Grafic-and-Zapis/';
let av=null;for(const v of views)if((await h({sender:v.webContents,senderFrame:{url:SITE}},'get')).ok){av=v;break}
C('окно сайта найдено (создано окон: '+views.length+')',!!av);
const E=(url)=>({sender:av.webContents,senderFrame:{url}});const e=E(SITE+'index.html');
C('пока ключа нет — пусто',JSON.stringify(await h(e,'get'))==='{"ok":true,"v":""}');
C('сохранить',(await h(e,'set','{"k":"abc"}')).ok);
const raw=fs.readFileSync(path.join(tmp,'key.bin')).toString();C('на диске зашифрованным (не открытым текстом)',!raw.includes('abc')&&raw.startsWith('ENC:'));
C('прочитать',(await h(e,'get')).v==='{"k":"abc"}');
C('чужой адрес в окне программы — отказ',(await h(E('https://evil.example/'),'get')).ok===false&&(await h(E('https://apexautoservicecentr.github.io/Other/'),'get')).ok===false);
C('пустое и слишком длинное не сохраняет',!(await h(e,'set','')).ok&&!(await h(e,'set','x'.repeat(5000))).ok&&!(await h(e,'set',123)).ok);
fs.writeFileSync(path.join(tmp,'key.bin'),'мусор');C('испорченный файл — отказ, без падения',(await h(e,'get')).ok===false);
C('удалить',(await h(e,'del')).ok&&!fs.existsSync(path.join(tmp,'key.bin'))&&(await h(e,'get')).v==='');
C('токен — отдельный файл',(await hs(e,'set','token','github_pat_x')).ok&&fs.existsSync(path.join(tmp,'token.bin'))&&(await hs(e,'get','token')).v==='github_pat_x'&&(await h(e,'get')).v==='');
C('другие имена не принимает',(await hs(e,'set','../evil','x')).ok===false&&(await hs(e,'get','__proto__')).ok===false&&!fs.existsSync(path.join(tmp,'..','evil')));
/* окно сайта переходит только на свои страницы программы, а не на любой файл компьютера */
const nav=av.webContents.ev['will-navigate'];C('окно сайта следит за переходами',typeof nav==='function');
const go=u=>{let blocked=false;nav({preventDefault(){blocked=true}},u);return !blocked};
const DIR=path.resolve(__dirname,'..','desktop','app'),U=f=>require('url').pathToFileURL(f).href;
C('сайт и страница «Нет связи» программы — можно',go(SITE+'index.html')&&go(U(path.join(DIR,'offline.html'))));
C('файл в другой папке, не .html, вне папки программы — нельзя',!go(U(path.join(DIR,'..','sign-update.html')))&&!go(U(path.join(DIR,'main.js')))&&!go(U(path.join(os.tmpdir(),'x.html')))&&!go('file:///C:/Windows/win.ini'));
C('чужой сайт — нельзя, открывается в браузере',!go('https://evil.example/')&&opened.includes('https://evil.example/'));
enc=false;C('хранилище Windows недоступно — отказ (сайт возьмёт IndexedDB)',(await h(e,'set','{"k":1}')).ok===false);
console.log(ok?'\nВСЁ ПРОШЛО':'\nЕСТЬ ОШИБКИ');process.exit(ok?0:1);
})().catch(e=>{console.log('FAIL',e);process.exit(1)});
