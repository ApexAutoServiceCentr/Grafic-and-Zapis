'use strict';
/* Программа для ПК (desktop/app/main.js): хранение ключа данных и токена в хранилище Windows.
   Electron подменён: safeStorage «шифрует» префиксом ENC:, остальное — заглушки. Запуск: node tests/desktop-main.js */
const path=require('path'),fs=require('fs'),os=require('os'),Module=require('module');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'apx-'));process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});let handlers={};
function P(name,over){const cache={};const f=function(){return P(name+'()')};return new Proxy(f,{get(t,k){if(over&&k in over)return over[k];if(k==='then')return undefined;if(k===Symbol.toPrimitive)return()=>name;return cache[k]||(cache[k]=P(name+'.'+String(k)))},construct(){return P('new '+name)},apply(){return P(name+'()')}})}
let enc=true;
const safeStorage={isEncryptionAvailable:()=>enc,getSelectedStorageBackend:()=>'dpapi',encryptString:s=>Buffer.from('ENC:'+Buffer.from(s).toString('base64')),decryptString:b=>{b=b.toString();if(!b.startsWith('ENC:'))throw new Error('bad');return Buffer.from(b.slice(4),'base64').toString()}};
let readyCb;const app=P('app',{getPath:()=>tmp,setPath(){},setName(){},setAppUserModelId(){},requestSingleInstanceLock:()=>true,getVersion:()=>'1.8.0',whenReady:()=>({then:cb=>{readyCb=cb}}),on(){},quit(){}});
const ipcMain=P('ipcMain',{on(){},handle(n,f){handlers[n]=f}});
const views=[];const electron=P('electron',{app,ipcMain,safeStorage,WebContentsView:function(){const v=P('view'+views.length);views.push(v);return v}});
const orig=Module._load;Module._load=function(r,...a){return r==='electron'?electron:orig.call(this,r,...a)};
require(path.resolve(__dirname,'..','desktop','app','main.js'));
try{readyCb&&readyCb()}catch(e){console.log('(запуск окна в подмене:',e.message,')')}
const hs=handlers.secret;const h=(e,c,v)=>hs(e,c,'key',v);let ok=true;const C=(t,c)=>{console.log((c?'OK   ':'FAIL ')+t);if(!c)ok=false};
C('обработчик ключа зарегистрирован',typeof h==='function');
const bad={sender:{},senderFrame:{url:'https://apexautoservicecentr.github.io/Grafic-and-Zapis/'}};
C('чужому окну отказ',h(bad,'get').ok===false);
const SITE='https://apexautoservicecentr.github.io/Grafic-and-Zapis/';
const av=views.find(v=>h({sender:v.webContents,senderFrame:{url:SITE}},'get').ok);
C('окно сайта найдено (создано окон: '+views.length+')',!!av);
const E=(url)=>({sender:av.webContents,senderFrame:{url}});const e=E(SITE+'index.html');
C('пока ключа нет — пусто',JSON.stringify(h(e,'get'))==='{"ok":true,"v":""}');
C('сохранить',h(e,'set','{"k":"abc"}').ok);
const raw=fs.readFileSync(path.join(tmp,'key.bin')).toString();C('на диске зашифрованным (не открытым текстом)',!raw.includes('abc')&&raw.startsWith('ENC:'));
C('прочитать',h(e,'get').v==='{"k":"abc"}');
C('чужой адрес в окне программы — отказ',h(E('https://evil.example/'),'get').ok===false&&h(E('https://apexautoservicecentr.github.io/Other/'),'get').ok===false);
C('пустое и слишком длинное не сохраняет',!h(e,'set','').ok&&!h(e,'set','x'.repeat(5000)).ok&&!h(e,'set',123).ok);
fs.writeFileSync(path.join(tmp,'key.bin'),'мусор');C('испорченный файл — отказ, без падения',h(e,'get').ok===false);
C('удалить',h(e,'del').ok&&!fs.existsSync(path.join(tmp,'key.bin'))&&h(e,'get').v==='');
enc=false;enc=true;C('токен — отдельный файл',hs(e,'set','token','github_pat_x').ok&&fs.existsSync(path.join(tmp,'token.bin'))&&hs(e,'get','token').v==='github_pat_x'&&h(e,'get').v==='');
C('другие имена не принимает',hs(e,'set','../evil','x').ok===false&&hs(e,'get','__proto__').ok===false&&!fs.existsSync(path.join(tmp,'..','evil')));
enc=false;C('хранилище Windows недоступно — отказ (сайт возьмёт IndexedDB)',h(e,'set','{"k":1}').ok===false);
console.log(ok?'\nВСЁ ПРОШЛО':'\nЕСТЬ ОШИБКИ');process.exit(ok?0:1);
