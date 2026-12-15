/* Общий код вкладок приложения (подключается в grafik, zapis, obr, rem, cli). Правится здесь — меняется везде.
   После правки запустить node tests/csp-update.js — он сам поменяет версию в адресе common.js?v=… во всех страницах
   (иначе браузеры до 10 минут могут брать старую копию; тест 00-syntax это проверяет). */
/* ---------- ошибки приложения: ловим и складываем в очередь на устройстве (apex-errq).
   «Запись» раз в полминуты отправляет её в «Отзывы и ошибки». Одинаковая ошибка с одного устройства — не чаще раза в час. ---------- */
/* для автообновления сайта (index.html): когда сотрудник последний раз что-то делал в этой вкладке и не занят ли он —
   открыт диалог, набирается текст или есть изменения, которые ещё не сохранены (window.apexDirty задаёт сама вкладка) */
var apexAct=Date.now();['pointerdown','keydown','wheel','touchstart','input'].forEach(function(t){document.addEventListener(t,function(){apexAct=Date.now()},true)});
window.apexIdle=function(){return Date.now()-apexAct};
window.apexBusy=function(){try{if(window.apexDirty&&window.apexDirty())return 'save';
  if(document.querySelector('dialog[open]'))return 'dlg';
  var m=document.querySelectorAll('.pwm,[role="dialog"]');for(var i=0;i<m.length;i++)if(!m[i].hidden&&m[i].offsetParent!==null&&getComputedStyle(m[i]).display!=='none')return 'dlg';
  var a=document.activeElement;if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='checkbox'&&a.type!=='radio'&&a.value))return 'typing'}catch(e){}return ''};
/* перемены без постоянных таймеров: вкладка, у которой поменялись данные, вход, права или связь, вызывает apexPing(),
   и на общей странице срабатывает событие apex-data; вкладки подписываются на него через apexOn(fn) и перерисовывают своё.
   Страховочная проверка — раз в 15 с (только когда окно на экране), на случай пропущенного сигнала. */
function apexHub(){try{if(window.parent!==window&&parent.document)return parent}catch(e){}return window}
var apexPingT=0;function apexPing(){if(apexPingT)return;apexPingT=setTimeout(function(){apexPingT=0;try{apexHub().dispatchEvent(new Event('apex-data'))}catch(e){}},50)}
function apexOn(fn,ms){var t=0;function run(){t=0;try{fn()}catch(e){}}
  try{apexHub().addEventListener('apex-data',function(){if(!t)t=setTimeout(run,0)})}catch(e){}
  setInterval(function(){if(document.visibilityState==='visible')run()},ms||15000)}
var TAB_NAME={grafik:'График смен',zapis:'Запись на сервис',obr:'Обращения',rem:'Напоминания',cli:'Карточка клиента',index:'Общая страница'};
function apexTab(){var m=/(\w+)\.html/.exec(location.pathname);return TAB_NAME[m?m[1]:'index']||''}
function apexErrLog(msg,src,line,stack){try{msg=String(msg||'').slice(0,300);if(!msg||/ResizeObserver loop|Script error\.?$/.test(msg))return;
  var tab=apexTab(),file=String(src||'').split('/').pop().split('?')[0]+(line?':'+line:''),sig=tab+'|'+msg+'|'+file,now=Date.now(),m={};
  try{m=JSON.parse(localStorage.getItem('apex-errs')||'{}')}catch(e){}if(m[sig]&&now-m[sig]<3600000)return;m[sig]=now;for(var k in m)if(now-m[k]>864e5)delete m[k];
  var q=[];try{q=JSON.parse(localStorage.getItem('apex-errq')||'[]')}catch(e){}q.push({t:now,tab:tab,msg:msg,src:file,st:String(stack||'').split('\n').slice(0,6).join('\n').slice(0,600)});if(q.length>30)q=q.slice(-30);
  localStorage.setItem('apex-errs',JSON.stringify(m));localStorage.setItem('apex-errq',JSON.stringify(q))}catch(e){}}
window.addEventListener('error',function(e){if(e&&e.message)apexErrLog(e.message,e.filename,e.lineno,e.error&&e.error.stack)});
window.addEventListener('unhandledrejection',function(e){var r=e&&e.reason;if(r&&typeof r==='object'&&r.code)return;apexErrLog('Promise: '+(r&&r.message||String(r)),'',0,r&&r.stack)});
/* меню пользователя → «Сообщить о проблеме или идее»: окно открывается на общей странице, поверх всех вкладок */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#uFb');if(!b)return;var m=document.getElementById('uMenu');if(m)m.hidden=true;var u=document.getElementById('uB');if(u)u.setAttribute('aria-expanded','false');
  try{parent.fbOpen(apexTab())}catch(x){}});

/* меню пользователя: тема и синхронизация GitHub */
(function(){function cur(){try{return localStorage.getItem('app-theme')||''}catch(e){return ''}}
  function mark(anim){var t=cur();[].forEach.call(document.querySelectorAll('.uth'),function(g){var on=null;[].forEach.call(g.querySelectorAll('button'),function(b){var a=b.dataset.th===t;b.classList.toggle('on',a);b.setAttribute('aria-pressed',a?'true':'false');if(a)on=b});
    var i=g.querySelector('.uthi');if(!i||!on||!on.offsetWidth)return;if(!anim){g.classList.add('noanim')}i.style.width=on.offsetWidth+'px';i.style.transform='translateX('+on.offsetLeft+'px)';if(!anim){void i.offsetWidth;g.classList.remove('noanim')}})}
  window.themeApply=function(){var t=cur();if(t)document.documentElement.setAttribute('data-theme',t);else document.documentElement.removeAttribute('data-theme');mark(true)};
  document.addEventListener('click',function(e){if(e.target.closest('#uB'))setTimeout(function(){mark(false)},0)},true);
  document.addEventListener('click',function(e){var b=e.target.closest('.uth button');if(b){try{localStorage.setItem('app-theme',b.dataset.th)}catch(x){}try{if(window.parent!==window&&parent.themeAll){parent.themeAll();return}}catch(x){}window.themeApply();return}
    if(e.target.closest('#uGh')){try{var m=document.getElementById('uMenu');if(m)m.hidden=true;var ub=document.getElementById('uB');if(ub)ub.setAttribute('aria-expanded','false')}catch(x){}
      try{var z=parent.document.getElementById('fz').contentWindow;if(z!==window)parent.showTab('zapis');z.zApi.open('g')}catch(x){try{zApi.open('g')}catch(y){}}}});
  mark()})();
/* единое меню: в каждом разделе видны пункты всех разделов; чужие (со стрелкой ↗) переключают раздел и открывают нужный пункт там */
(function(){function zw(){try{return parent.document.getElementById('fz').contentWindow}catch(e){return null}}
  function fw(k){try{return parent.document.getElementById({grafik:'fg',obr:'fo',zapis:'fz'}[k]).contentWindow}catch(e){return null}}
  document.addEventListener('click',function(e){var b=e.target.closest('[data-mgo]');if(!b)return;var q=b.dataset.mgo.split(':'),t=q[0],a=q[1],w=fw(t);if(!w)return;
    try{if(typeof setMenu==='function')setMenu(false);else if(typeof menuSet==='function')menuSet(false)}catch(x){}
    try{parent.showTab(t)}catch(x){}
    setTimeout(function(){try{if(t==='grafik'){if(a==='exp'){w.document.getElementById('expB').click()}else w.openSec(a)}else if(t==='zapis')w.zApi.open(a);else if(t==='obr')w.openRep()}catch(x){}},60)});
  function upd(){var z=zw(),p={};try{p=(z&&z.permFor&&z.permFor())||{}}catch(e){}
    [].forEach.call(document.querySelectorAll('[data-mgo]'),function(b){var n=b.dataset.need,t=b.dataset.mgo.split(':')[0],okT=t==='obr'?!!p.ob:t==='grafik'?p.tg!==false:p.tz!==false;
      b.hidden=!p.role||!okT||!(n==='any'||(n==='owner'?p.role==='owner':!!p[n]))});
  }
  /* права меняются при входе, выходе и правке доступа — «Запись» сообщает об этом; и перед открытием меню */
  apexOn(upd);document.addEventListener('pointerdown',function(e){if(e.target.closest&&e.target.closest('#menuB'))upd()},true);upd()})();
/* браузер не должен подсказывать ранее введённые значения (имена, телефоны и т. п.) — отключаем автозаполнение у всех полей, кроме входа */
(function(){var SEL='input:not([type=checkbox]):not([type=radio]):not([type=date]):not([type=hidden]):not([type=range]):not([type=color]):not([type=file])';
  function fix(r){[].forEach.call((r.querySelectorAll?r:document).querySelectorAll(SEL),function(i){if(i.id==='pwName'||i.autocomplete==='current-password'||i.dataset.acOk)return;if(i.getAttribute('autocomplete')!=='off')i.setAttribute('autocomplete','off')})}
  fix(document);new MutationObserver(function(m){m.forEach(function(x){[].forEach.call(x.addedNodes,function(n){if(n.nodeType===1){if(n.matches&&n.matches(SEL))fix(n.parentNode||document);else fix(n)}})})}).observe(document.body,{childList:true,subtree:true})})();
/* меню: строки без доступных кнопок прячутся вместе с подписью; если доступных пунктов нет совсем — прячется и кнопка «Меню» */
function menuTidyInit(M,B,close){function vis(e){if(e.hidden)return false;var d=getComputedStyle(e).display;if(d==='none')return false;if(d==='contents')return [].some.call(e.children,vis);return true}
  function tidy(){var m=document.getElementById(M),b=document.getElementById(B);if(!m||!b)return;var any=false;
    [].forEach.call(m.children,function(r){if(!r.matches('.mrow,.tools'))return;r.hidden=false;var v=vis(r)&&[].some.call(r.children,vis);r.hidden=!v;var lb=r.previousElementSibling;if(lb&&lb.classList.contains('mlbl'))lb.hidden=!v;if(v)any=true});
    var was=b.classList.contains('mnone');b.classList.toggle('mnone',!any);if(!any&&!was){try{close()}catch(e){}}obs.takeRecords()}
  /* пересчитываем, когда в меню что-то спрятали или показали (или сменился класс страницы, от которого зависят стили), а не каждые 0,4 с */
  var q=0,obs=new MutationObserver(function(){if(!q)q=requestAnimationFrame(function(){q=0;tidy()})}),mm=document.getElementById(M);
  if(mm)obs.observe(mm,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','style','class','disabled']});
  obs.observe(document.body,{attributes:true,attributeFilter:['class']});obs.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  document.addEventListener('pointerdown',function(e){if(e.target.closest&&e.target.closest('#'+B))tidy()},true);
  window.menuTidy=tidy;apexOn(tidy);tidy()}
/* вкладки «Обращения», «Напоминания», «Карточка клиента»: меню пользователя и точка синхронизации (берётся из «Записи») */
function childChrome(){var $=function(i){return document.getElementById(i)};
  window.uMenuSet=function(o){$('uMenu').hidden=!o;$('uB').setAttribute('aria-expanded',o?'true':'false')};
  $('uB').onclick=function(e){e.stopPropagation();uMenuSet($('uMenu').hidden)};
  $('uPw').onclick=function(){uMenuSet(false);try{parent.showTab('zapis');parent.document.getElementById('fz').contentWindow.zApi.myPw()}catch(e){}};
  $('uOut').onclick=function(){uMenuSet(false);try{parent.document.getElementById('fz').contentWindow.zApi.logout();parent.showTab('zapis')}catch(e){}};
  document.addEventListener('pointerdown',function(e){if(!e.target.closest('.uchip'))uMenuSet(false)},true);
  function dot(){try{var zd=parent.document.getElementById('fz').contentDocument.getElementById('syncDot'),d=$('syncDot');if(zd&&(d.className!==zd.className||d.title!==zd.title)){d.className=zd.className;d.title=zd.title;d.setAttribute('aria-label',zd.getAttribute('aria-label')||zd.title)}d.hidden=!(typeof Z==='function'&&Z()&&Z().ok())}catch(e){}}
  apexOn(dot);dot()}
/* выпадающие списки в общем стиле: enhanceSelect — вместо обычного <select>, combo — поле ввода с подсказками (марки, модели) */
var SELS={};
function enhanceSelect(id){
  var sel=document.getElementById(id),wrap=document.createElement('div');wrap.className='cb cbs';sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);sel.hidden=true;sel.tabIndex=-1;
  var inp=document.createElement('input');inp.type='text';inp.readOnly=true;inp.id=id+'V';inp.setAttribute('role','combobox');inp.setAttribute('aria-expanded','false');inp.autocomplete='off';wrap.insertBefore(inp,sel);
  var lb=document.querySelector('label[for="'+id+'"]');if(lb)lb.htmlFor=inp.id;
  var btn=document.createElement('button');btn.type='button';btn.className='cbb';btn.tabIndex=-1;btn.textContent='▾';btn.setAttribute('aria-label','Открыть список');wrap.appendChild(btn);
  var list=document.createElement('div');list.className='cbl';list.setAttribute('role','listbox');list.hidden=true;wrap.appendChild(list);
  var act=-1;
  function sync(){var o=sel.options[sel.selectedIndex];if(!o||o.value===''){inp.value='';inp.placeholder=o?o.text:''}else inp.value=o.text;inp.disabled=sel.disabled;btn.disabled=sel.disabled}
  function items(){return [].filter.call(sel.options,function(o){return o.value!==''})}
  function open(){if(sel.disabled)return;var it=items();list.innerHTML=it.map(function(o,i){return '<div role="option" data-i="'+i+'" class="'+(o.value===sel.value?'cur':'')+'">'+esc(o.text)+'</div>'}).join('');list.hidden=false;inp.setAttribute('aria-expanded','true');act=-1;var c=list.querySelector('.cur');if(c)c.scrollIntoView({block:'nearest'})}
  function close(){list.hidden=true;inp.setAttribute('aria-expanded','false')}
  function pick(i){var o=items()[i];if(!o)return;sel.value=o.value;sync();close();sel.dispatchEvent(new Event('change',{bubbles:true}))}
  inp.addEventListener('mousedown',function(e){e.preventDefault();inp.focus();if(list.hidden)open();else close()});
  btn.addEventListener('mousedown',function(e){e.preventDefault();inp.focus();if(list.hidden)open();else close()});
  inp.addEventListener('blur',function(){setTimeout(close,150)});
  list.addEventListener('mousedown',function(e){var d=e.target.closest('div[data-i]');if(d){e.preventDefault();pick(+d.dataset.i)}});
  inp.addEventListener('keydown',function(e){
    if(list.hidden){if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){e.preventDefault();open()}return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();var n=list.children.length;act=(act+(e.key==='ArrowDown'?1:-1)+n)%n;[].forEach.call(list.children,function(c,i){c.classList.toggle('act',i===act)});list.children[act].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'){e.preventDefault();if(act>=0)pick(act);else close()}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  });
  SELS[id]={sync:sync,open:function(){inp.focus();open()}};sync();
}
function combo(id,opts,onPick){
  var inp=document.getElementById(id),wrap=inp.parentNode,btn=wrap.querySelector('.cbb'),list=wrap.querySelector('.cbl'),act=-1,shown=[];
  function open(filter){var all=opts(),q=filter?inp.value.trim().toLowerCase():'';shown=q?all.filter(function(o){return o.toLowerCase().indexOf(q)>=0}):all;
    if(!shown.length){close();return}
    list.innerHTML=shown.map(function(o,i){return '<div role="option" data-i="'+i+'" class="'+(o.toLowerCase()===inp.value.trim().toLowerCase()?'cur':'')+'">'+esc(o)+'</div>'}).join('');
    list.hidden=false;inp.setAttribute('aria-expanded','true');act=-1;var c=list.querySelector('.cur');if(c)c.scrollIntoView({block:'nearest'})}
  function close(){list.hidden=true;inp.setAttribute('aria-expanded','false')}
  function pick(i){inp.value=shown[i];close();if(onPick)onPick();inp.dispatchEvent(new Event('change'))}
  btn.addEventListener('mousedown',function(e){e.preventDefault();if(inp.disabled)return;if(list.hidden){inp.focus();open(false)}else close()});
  inp.addEventListener('click',function(){if(!inp.disabled&&list.hidden)open(false)});
  inp.addEventListener('input',function(){open(true)});
  inp.addEventListener('blur',function(){setTimeout(close,150)});
  list.addEventListener('mousedown',function(e){var d=e.target.closest('div[data-i]');if(d){e.preventDefault();pick(+d.dataset.i)}});
  inp.addEventListener('keydown',function(e){
    if(e.key==='ArrowDown'&&list.hidden){e.preventDefault();open(false);return}
    if(list.hidden)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();act=(act+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;[].forEach.call(list.children,function(c,i){c.classList.toggle('act',i===act)});list.children[act].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'&&act>=0){e.preventDefault();pick(act)}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  });
  return{close:close};
}
/* GitHub: чтение файлов (график и запись пользуются одними и теми же функциями; GH, token, sha-переменные — свои у каждой страницы).
   Данные лежат в приватном репозитории, а не на сайте: без токена с доступом к нему ничего не читается и не пишется.
   Нет файла — это «нет файла», только если сам репозиторий токену виден; иначе — «нет доступа»: тогда приложение
   не должно предлагать создать данные заново. */
/* токен GitHub: в программе для ПК (новые версии) — в защищённом хранилище Windows, иначе в localStorage, как раньше.
   Токен, сохранённый в localStorage до обновления программы, переносится в хранилище Windows и стирается из localStorage.
   О смене токена другие вкладки узнают по метке shift-gh-tokchg (в ней нет самого токена). */
function apexTS(){try{var d=parent.apexDesktop||window.apexDesktop;return d&&d.tokenStore||null}catch(e){return null}}
async function apexTokenLoad(){var t='';try{t=localStorage.getItem('shift-gh-token')||''}catch(e){}var d=apexTS();if(!d)return t;
  try{if(t){var r=await d.set(t);if(r&&r.ok)localStorage.removeItem('shift-gh-token');return t}var g=await d.get();return g&&g.ok?(g.v||''):''}catch(e){return t}}
async function apexTokenSave(t){var d=apexTS();
  if(d){try{var r=await d.set(t);if(r&&r.ok){try{localStorage.removeItem('shift-gh-token');localStorage.setItem('shift-gh-tokchg',String(Date.now()))}catch(e){}return}}catch(e){}}
  try{localStorage.setItem('shift-gh-token',t)}catch(e){}}
async function apexTokenDel(){var d=apexTS();if(d)try{await d.del()}catch(e){}try{localStorage.removeItem('shift-gh-token');localStorage.setItem('shift-gh-tokchg',String(Date.now()))}catch(e){}}
/* ---------- точное время ----------
   Правки с разных устройств сливаются по времени правки, поэтому оно не должно зависеть от часов устройства:
   спешащие часы «выигрывали» бы любой спор, отстающие — молча проигрывали. Время берём с сайта (заголовок Date
   ответа GitHub Pages) и храним поправку к часам устройства. Пока сайт не ответил — часы устройства как есть. */
var CLK={off:0,known:false,at:0};
async function apexClock(){
  try{var t0=Date.now(),r=await fetch('manifest.webmanifest?clk='+t0,{method:'HEAD',cache:'no-store'}),t1=Date.now(),d=Date.parse(r.headers.get('Date')||'');
    if(!d||t1-t0>8000)return CLK.known;
    /* Date — с точностью до секунды (вниз), поэтому +500 мс; расхождение меньше 2 секунд не трогаем */
    var off=Math.round(d+500-(t0+t1)/2);CLK.off=Math.abs(off)<2000?0:off;CLK.known=true;CLK.at=t1}catch(e){}
  return CLK.known}
function apexNow(){return Date.now()+CLK.off}
var DATA_REPO={owner:'ApexAutoServiceCentr',repo:'Grafic-and-Zapis-data'};
try{localStorage.removeItem('shift-gh-repo')}catch(e){}
var repoOk=false;
function b64e(s){return btoa(unescape(encodeURIComponent(s)))}
function b64d(s){return decodeURIComponent(escape(atob(String(s).replace(/\s/g,''))))}
function ghUrl(p){return 'https://api.github.com/repos/'+encodeURIComponent(GH.owner)+'/'+encodeURIComponent(GH.repo)+p}
/* ответ GitHub на запись: 403 — это или лимит запросов, или токен только для чтения */
async function ghWriteErr(r){if(r.status===409||r.status===422)return{code:'conflict'};if(r.status===401)return{code:'auth'};if(r.status===404)return{code:'noaccess'};
  if(r.status===429)return{code:'rate'};if(r.status===403){var t='';try{t=await r.text()}catch(e){}return /rate limit/i.test(t)?{code:'rate'}:{code:'ro'}}return{code:'http',status:r.status}}
async function ghFile(name){
  if(!token)throw{code:'notoken'};
  var r=await fetch(ghUrl('/contents/'+name),{headers:ghHead(),cache:'no-cache'});
  if(r.status===401){tokBad=true;throw{code:'auth'}}
  if(r.status===404){
    if(!repoOk){var a=await fetch(ghUrl(''),{headers:ghHead(),cache:'no-cache'});if(a.status===401){tokBad=true;throw{code:'auth'}}if(a.status===403||a.status===429)throw{code:'rate'};if(!a.ok)throw{code:'noaccess'};repoOk=true}
    return{exists:false}}
  if(r.status===403||r.status===429)throw{code:'rate'};
  if(!r.ok)throw{code:'http',status:r.status};
  repoOk=true;
  var j=await r.json(),content=j.content;
  if(!content||j.encoding==='none'){var r2=await fetch(ghUrl('/git/blobs/'+j.sha),{headers:ghHead(),cache:'no-cache'});if(!r2.ok)throw{code:'http'};content=(await r2.json()).content}
  return{exists:true,sha:j.sha,data:JSON.parse(b64d(content))}}
async function ghGet(){return ghFile(GH.path)}
