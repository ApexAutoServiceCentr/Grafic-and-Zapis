/* Запись на сервис — запуск страницы; резервные копии, их просмотр и возврат записей; предупреждение, что копии перестали делаться.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */
/* ---------- запуск ---------- */
var rzT=null,rzN=innerWidth<600;addEventListener('resize',function(){clearTimeout(rzT);rzT=setTimeout(function(){var n=innerWidth<600;if(n!==rzN||(appVisible()&&!n&&calcRH()!==RH)){rzN=n;if(appVisible())render()}},150)});
(async function(){
  var clk=apexClock();
  if(!window.crypto||!crypto.subtle){document.getElementById('syncSt').textContent='Этот браузер не поддерживает шифрование. Откройте страницу по адресу https:// в современном браузере.';return}
  loadGraphCache();
  await loadKey();
  await Promise.race([clk,new Promise(function(r){setTimeout(r,2500)})]);
  var t0=await apexTokenLoad();if(t0!==token){token=t0;canWrite=!!token}
  if(KEY&&await loadCache()){openApp();render()}else showLock();
  setSt();
  await pull();
  if(!KEY&&remoteReady)showLock();
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')pull()});
  setInterval(function(){if(document.visibilityState==='visible'&&!dlg.open)pull()},60000);
})();
/* переключатель разделов рисует общая страница (index.html) поверх этого места: он не двигается при смене раздела */

window.tabShown=function(){sibGraph();if(KEY&&appVisible())rerender();pull()};
apexOn(function(){if(sib('fg'))sibGraph()});



/* окна пунктов меню открываются сразу под строкой с нажатой кнопкой, а не внизу под всеми кнопками */
(function(P){P.forEach(function(p){var t=document.getElementById(p[0]),b=document.getElementById(p[1]);if(!t||!b)return;var r=t.closest('.mrow,.tools');if(!r)return;var a=r._lastBox||r;a.parentNode.insertBefore(b,a.nextSibling);r._lastBox=b;b.classList.add('mbx')})})([['uToggle','uBox'],['gToggle','ghBox'],['msToggle','msBox']]);


/* ================= карточка клиента =================
   клиент = номер телефона (последние 10 цифр); без телефона — по госномеру. Собираем записи и обращения. */

/* список клиентов собирается заново только когда данные поменялись (а не каждые полторы секунды) */
var CC={k:'',m:null};
function ccAll(){var ck=REV+'|'+UID+'|'+Object.keys(state.b).length+'|'+Object.keys(state.o||{}).length;if(CC.m&&CC.k===ck)return CC.m;var M=ccBuild();CC={k:ck,m:M};return M}
function ccBuild(){var M={},k,b,o;
  function add(key,name,ph,rec){if(!key)return;var c=M[key]||(M[key]={key:key,names:{},phone:'',plates:{},cars:{},items:[],last:''});
    if(name)c.names[name]=(c.names[name]||0)+1;if(ph&&!c.phone)c.phone=ph;c.items.push(rec)}
  var HB=histB();for(k in HB){b=HB[k];if(!live(b))continue;var pk=phoneKey(b.phone),pl=normPlate(b.plate),key=pk?'t'+pk:(pl?'p'+pl:'');if(!key)continue;
    add(key,(b.client||'').trim(),pk,{k:'b',d:b.date,t:b.start,b:b});var c=M[key];if(pl)c.plates[pl]=1;var bm=splitCar(b),ck=carKey(b);c.cars[ck]=[bm.brand,bm.model,b.year].filter(Boolean).join(' ')+(b.plate?' · '+b.plate:'');if(b.date>c.last)c.last=b.date}
  var ob=histO();for(k in ob){o=ob[k];if(!o||o.del)continue;var pk2=phoneKey(o.phone);if(!pk2)continue;var key2='t'+pk2;var dd=new Date(o.t);
    add(key2,(o.client||'').trim(),pk2,{k:'o',d:iso(dd),t:dd.getHours()*60+dd.getMinutes(),o:o});var c2=M[key2];var car=[o.brand,o.model,o.year].filter(Boolean).join(' ');if(car&&!Object.keys(c2.cars).some(function(x){return c2.cars[x].indexOf(car)===0}))c2.cars['o:'+car.toLowerCase()]=car;if(iso(dd)>c2.last)c2.last=iso(dd)}
  return M}
function ccName(c){var n=Object.keys(c.names).sort(function(a,b){return c.names[b]-c.names[a]});return n[0]||'Без имени'}
/* открыть вкладку «Карточка клиента» (cli.html); q — телефон или текст для поиска */
function ccOpen(q){if(!(feat('card')&&!noCli()))return;try{parent.tabGo('cli');var w=parent.document.getElementById('fc').contentWindow;if(w.cliOpen)w.cliOpen(String(q||''))}catch(e){}}
function ccHtml(ccKey,qRaw){var box={innerHTML:''},back={hidden:true},q0=String(qRaw||'').trim();
  if(!ccKey&&q0.length<2)return{h:'<div class="sub">Введите хотя бы 2 символа: часть телефона, имени или госномера.</div>',back:false};
  var M=ccAll();
  if(ccKey&&M[ccKey]){back.hidden=false;box.innerHTML=ccCard(M[ccKey]);return{h:box.innerHTML,back:!back.hidden}}
  if(ccKey&&!M[ccKey]){back.hidden=false;box.innerHTML='<div class="sub">По этому номеру ещё нет ни записей, ни обращений.</div>';return{h:box.innerHTML,back:!back.hidden}}
  back.hidden=true;var q=String(qRaw||'').trim().toLowerCase(),qd=digits(q),qp=normPlate(q),L=[];
  for(var k in M){var c=M[k],hit=(qd.length>=3&&c.phone.indexOf(qd)>=0)||Object.keys(c.names).some(function(n){return n.toLowerCase().indexOf(q)>=0})||(qp.length>=2&&Object.keys(c.plates).some(function(p){return p.indexOf(qp)>=0}));if(hit)L.push(c)}
  L.sort(function(a,b){return a.last<b.last?1:-1});
  box.innerHTML=L.length?'<div class="ccl">'+L.slice(0,40).map(function(c){var cars=Object.keys(c.cars).map(function(x){return c.cars[x]});return '<button type="button" class="ccr" data-ck="'+esc(c.key)+'"><b>'+esc(ccName(c))+'</b><span class="m">'+(c.phone?'+7 '+esc(phFmt(c.phone)):'без телефона')+'</span><span class="m" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(cars.join(', '))+'</span><span class="m">'+c.items.length+' · был '+fshort(c.last)+'</span></button>'}).join('')+'</div>':'<div class="sub">Никого не нашли.</div>';return{h:box.innerHTML,back:!back.hidden}}
function ccCard(c){var cars=Object.keys(c.cars).map(function(x){return c.cars[x]}),nb=0,no=0,nd=0,nn=0,first='';
  c.items.forEach(function(it){if(it.k==='b'){nb++;var s=st(it.b);if(s==='done')nd++;if(s==='nos')nn++}else no++;if(!first||it.d<first)first=it.d});
  var its=c.items.slice().sort(function(a,b){return a.d===b.d?b.t-a.t:(a.d<b.d?1:-1)}),ph=c.phone;
  var h='<div class="ccard"><div class="cch"><b>'+esc(ccName(c))+'</b>'+(ph?'<span class="sub" style="margin:0">+7 '+esc(phFmt(ph))+'</span>':'')+'<span style="flex:1"></span>'+(first?'<span class="sub" style="margin:0">с нами с '+fshort(first)+' '+first.slice(0,4)+'</span>':'')+(ph&&feat('wa')?'<button type="button" class="pri" data-ccwa="'+ph+'">WhatsApp</button>':'')+'</div>';
  if(Object.keys(c.names).length>1)h+='<div class="ccrow"><span class="k">Имена</span><span>'+esc(Object.keys(c.names).join(', '))+'</span></div>';
  h+='<div class="ccrow"><span class="k">Машины</span><span>'+(cars.length?esc(cars.join('  ·  ')):'—')+'</span></div>';
  h+='<div class="ccrow"><span class="k">Итого</span><span>'+nb+' '+plural(nb,'запись','записи','записей')+(nd?' · приехал '+nd:'')+(nn?' · не приехал '+nn:'')+(no?' · '+no+' '+plural(no,'обращение','обращения','обращений'):'')+'</span></div>';
  its.forEach(function(it){var dd=parseIso(it.d),ds=pad(dd.getDate())+'.'+pad(dd.getMonth()+1)+'.'+dd.getFullYear();
    if(it.k==='b'){var b=it.b,s=st(b),bm=splitCar(b);h+='<div class="ccrow cce" data-ccb="'+b.id+'"><span class="k">'+ds+' '+fm(b.start)+'</span><span class="ccp '+s+'">'+esc(SN[s]||s)+'</span>'+(b.arc?'<span class="sub" style="margin:0">архив</span>':'')+'<span style="flex:1;min-width:200px">'+esc([tName(b),[bm.brand,bm.model].filter(Boolean).join(' '),b.desc].filter(Boolean).join(' · '))+'</span><span class="sub" style="margin:0">'+esc(postName(b.post))+'</span></div>'}
    else{var o=it.o,res=o.st==='done'?({book:'записан',cons:'проконсультирован',other:'закрыто'}[o.res]||'закрыто'):'открыто';h+='<div class="ccrow cce" data-cco="'+o.id+'"><span class="k">'+ds+' '+fm(it.t)+'</span><span class="ccp ob">Обращение</span><span style="flex:1;min-width:200px">'+esc([o.way,o.why,o.desc].filter(Boolean).join(' · '))+' → '+res+'</span><span class="sub" style="margin:0">'+esc(o.by||'')+'</span></div>'}});
  return h+'</div>'}
function plural(n,a,b,c){var m=n%10,h=n%100;return m===1&&h!==11?a:(m>=2&&m<=4&&(h<10||h>=20)?b:c)}
/* данные и действия для вкладки «Карточка клиента» (cli.html) */
zApi.card={
  ok:function(){return !!(KEY&&me())},
  allowed:function(){return !!(KEY&&me())&&feat('card')&&!noCli()},
  me:function(){var u=me();return u?{name:u.name,roleName:(ROLES[u.role]||{}).n||''}:null},
  keyOf:function(q){var pk=phoneKey(q);return pk?'t'+pk:''},
  html:function(key,q){return ccHtml(key,q)},
  act:function(t,id){
    if(t==='ck')return;
    if(t==='wa'){waOpen('7'+id,'');return}
    if(t==='b'){var b=state.b[id];if(b&&live(b)){try{parent.tabGo('zapis')}catch(x){}goto(b.date,true);openForm(b)}return}
    if(t==='o'){try{parent.tabGo('obr');var w=parent.document.getElementById('fo').contentWindow;if(w.obOpenItem)w.obOpenItem(id)}catch(x){}}}
};
/* в форме записи — ссылка на карточку клиента */
function fCardUpd(){var w=document.getElementById('fCard');if(!w)return;var pk=phoneKey(fv('fPhone'));if(!pk||!(feat('card')&&!noCli())){w.hidden=true;return}
  var M=ccAll(),c=M['t'+pk];w.hidden=false;document.getElementById('fCardN').textContent=c?String(c.items.length):'';
  w.title='Карточка клиента — '+(c?(c.items.length+' в истории · последний раз '+fshort(c.last)):'новый клиент');w.setAttribute('aria-label',w.title)}
/* переход в карточку клиента из окна записи: если запись не сохранена — спрашиваем «сохранить?» */
function fUnsaved(){if(!(canWrite&&KEY&&can('edit')))return false;var d=collect();
  if(edId){var o=state.b[edId];return !!o&&Object.keys(hDiff(o,d)).length>0}
  return !!(d.client||d.phone||d.brand||d.model||d.plate||d.desc||d.year||d.km)}
function fGoCard(pk){document.getElementById('fAsk').hidden=true;if(dlg.open)dlg.close();ccOpen(pk)}
document.getElementById('fCard').onclick=function(){var pk=phoneKey(fv('fPhone'));if(!pk)return;
  if(!fUnsaved()){fGoCard(pk);return}
  var a=document.getElementById('fAsk');a.hidden=false;document.getElementById('fAskY').focus();
  document.getElementById('fAskY').onclick=function(){a.hidden=true;document.getElementById('fSave').onclick();if(!dlg.open)ccOpen(pk)};
  document.getElementById('fAskN').onclick=function(){fGoCard(pk)}};
document.getElementById('fAsk').addEventListener('click',function(e){if(e.target===this)this.hidden=true});
document.getElementById('fAsk').addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.hidden=true}});
document.getElementById('fPhone').addEventListener('input',fCardUpd);
/* ================= напоминания (вкладка «Напоминания», rem.html) =================
   Здесь только данные и действия; список рисует rem.html */
function rmList(d){var r=[],k,b;for(k in state.b){b=state.b[k];if(live(b)&&b.date===d&&st(b)==='zap')r.push(b)}r.sort(function(a,c){return a.start-c.start||postIdx(a.post)-postIdx(c.post)});return r}
function rmMark(b,on){if(!(canWrite&&KEY&&can('edit')))return;var u=me(),d=Object.assign({},b);if(on){d.wn=now();d.wnb=u.name}else{delete d.wn;delete d.wnb}
  var ch=hDiff(b,d);d.u=now();d.ub=u.name;d.ui=UID;d.h=(b.h||[]).concat([{t:d.u,u:UID,n:u.name,a:'e',ch:ch}]).slice(-60);state.b[b.id]=d;commit()}
zApi.rem={
  ok:function(){return !!(KEY&&me())},
  allowed:function(){return !!(KEY&&me())&&feat('rem')},
  canMark:function(){return !!(canWrite&&KEY&&can('edit'))},
  me:function(){var u=me();return u?{name:u.name,roleName:(ROLES[u.role]||{}).n||''}:null},
  list:function(d){return rmList(d).map(function(b){var bm=splitCar(b),ph=digits(b.phone||'');return{id:b.id,tm:fm(b.start),start:b.start,client:b.client||'',phone:b.phone||'',
    sub:[[bm.brand,bm.model].filter(Boolean).join(' '),tName(b),postName(b.post)].filter(Boolean).join(' · '),wn:!!b.wn,wnb:b.wnb||'',wa:feat('wa')&&ph.length>=10}})},
  count:function(){return feat('rem')?rmList(addDays(iso(new Date()),1)).filter(function(b){return !b.wn}).length:0},
  mark:function(id,on){var b=state.b[id];if(b)rmMark(b,!!on)},
  wa:function(id){var b=state.b[id];if(!b)return;waOpen('7'+digits(b.phone).slice(-10),msgFor(b,'r'));if(!b.wn&&canWrite&&KEY&&can('edit'))rmMark(b,true)}
};
/* ================= резервные копии =================
   Раз в день первый, у кого есть токен, кладёт копию data.json и zapis.json в папку backups/ГГГГ-ММ-ДД в том же репозитории.
   Хранятся 30 дней. Посмотреть копию и вернуть из неё удалённые или изменённые записи и обращения может разработчик:
   «Синхронизация GitHub» → «Резервные копии» → «Посмотреть и вернуть». */
var BK_DAYS=30,bkTried='';
async function ghRaw(path){var r=await fetch(ghUrl('/contents/'+path),{headers:ghHead(),cache:'no-cache'});if(r.status===404)return null;if(!r.ok)throw{code:'http',status:r.status};var j=await r.json();
  if(Array.isArray(j))return j;var c=j.content;if(!c||j.encoding==='none'){var r2=await fetch(ghUrl('/git/blobs/'+j.sha),{headers:ghHead(),cache:'no-cache'});if(!r2.ok)throw{code:'http'};c=(await r2.json()).content}return{sha:j.sha,content:String(c).replace(/\s/g,'')}}
async function ghPutRaw(path,b64,msg,sha){var body={message:msg,content:b64};if(sha)body.sha=sha;var r=await fetch(ghUrl('/contents/'+path),{method:'PUT',headers:ghHead({'Content-Type':'application/json'}),body:JSON.stringify(body)});if(!r.ok)throw{code:'http',status:r.status};return r.json()}
async function ghDel(path,sha,msg){var r=await fetch(ghUrl('/contents/'+path),{method:'DELETE',headers:ghHead({'Content-Type':'application/json'}),body:JSON.stringify({message:msg,sha:sha})});return r.ok}
async function bkDaily(){var td=iso(new Date());if(!(token&&canWrite&&KEY)||bkTried===td)return;bkTried=td;
  try{var last='';try{last=localStorage.getItem('apex-bk-day')||''}catch(e){}if(last===td)return;
    var dir=await ghRaw('backups');var days=Array.isArray(dir)?dir.filter(function(x){return x.type==='dir'&&/^\d{4}-\d{2}-\d{2}$/.test(x.name)}).map(function(x){return x.name}):[];
    if(days.indexOf(td)<0){for(var f of ['zapis.json','data.json']){var s=await ghRaw(f);if(s&&s.content){try{await ghPutRaw('backups/'+td+'/'+f,s.content,'Резервная копия '+td)}catch(e){if(!(e&&e.status===422))throw e}}}days.push(td)}
    var cut=addDays(td,-BK_DAYS);for(var d of days.filter(function(x){return x<cut})){var fl=await ghRaw('backups/'+d);if(Array.isArray(fl))for(var x of fl)await ghDel(x.path,x.sha,'Удаление старой резервной копии '+d)}
    try{localStorage.setItem('apex-bk-day',td)}catch(e){}}catch(e){bkTried=''}}
setTimeout(bkDaily,20000);setInterval(bkDaily,30*60000);
var bkMsg='',BKV=null,BK_LAST=null;
async function bkList(){var dir=await ghRaw('backups');return Array.isArray(dir)?dir.filter(function(x){return x.type==='dir'&&/^\d{4}-\d{2}-\d{2}$/.test(x.name)}).map(function(x){return x.name}).sort().reverse():[]}
/* ---------- возврат из резервной копии ----------
   Копию не накладываем целиком: старый файл вернул бы удалённых сотрудников, прежние пароли и ключ данных,
   а устройства со свежими данными тут же перебили бы его своими правками. Вместо этого копия расшифровывается
   здесь же, сравнивается с текущими данными, и владелец возвращает только отмеченные записи и обращения —
   как новые правки (с текущим временем), поэтому они расходятся на все устройства как обычно. */
function bkTxtB(b){return fshort(b.date)+' '+fm(b.start||0)+' · '+[b.client,b.car,b.plate].filter(Boolean).join(' · ')}
function bkTxtO(o){return '№'+(o.n||'?')+' от '+fshort(iso(new Date(o.t)))+' · '+[o.client,o.why].filter(Boolean).join(' · ')}
function bkSame(a,b){var x=Object.assign({},a),y=Object.assign({},b);['u','ub','ui','h','tries'].forEach(function(k){delete x[k];delete y[k]});return JSON.stringify(x)===JSON.stringify(y)}
function bkBusy(b){var k,x;for(k in state.b){x=state.b[k];if(k!==b.id&&!x.del&&x.date===b.date&&x.post===b.post&&x.start<b.start+b.len&&b.start<x.start+x.len)return x}return null}
async function bkOpen(d){var s=await ghRaw('backups/'+d+'/zapis.json');if(!s)throw new Error('в копии нет файла записей');
  var f=JSON.parse(new TextDecoder().decode(unb64(s.content)));var bk;
  try{bk=await decryptObj(f,KEY)}catch(e){throw new Error('копию не открыть: она зашифрована ключом данных, которого нет среди известных')}
  var to=arcKnown(),L=[];
  [['b',bk.b||{},state.b,arcOldB,bkTxtB],['o',bk.o||{},state.o||{},arcOldO,bkTxtO]].forEach(function(g){var k,x,c;
    for(k in g[1]){x=g[1][k];if(!x||x.del||g[3](x,to))continue;c=g[2][k];
      if(!c)L.push({g:g[0],id:k,x:x,st:'нет в текущих данных'});
      else if(c.del)L.push({g:g[0],id:k,x:x,st:'удалена'+(c.ub?' ('+c.ub+')':'')+(c.u?' '+fshort(iso(new Date(c.u))):'')});
      else if(!bkSame(x,c))L.push({g:g[0],id:k,x:x,st:'изменена после копии'+(c.ub?' ('+c.ub+')':'')})}});
  L.forEach(function(r){r.t=r.g==='b'?bkTxtB(r.x):bkTxtO(r.x);if(r.g==='b'){var z=bkBusy(r.x);if(z)r.busy=z}});
  return{d:d,L:L,sel:{}}}
function bkViewHtml(){var V=BKV,x=parseIso(V.d);
  var part=function(g,t){var R=V.L.filter(function(r){return r.g===g});if(!R.length)return '';
    return '<h4 style="margin:10px 0 4px">'+t+' · '+R.length+'</h4>'+R.map(function(r){var k=r.g+'|'+r.id;return '<label class="row" style="gap:8px;align-items:flex-start;margin:4px 0"><input type="checkbox" data-bks="'+esc(k)+'"'+(V.sel[k]?' checked':'')+'><span>'+esc(r.t)+'<br><span class="sub" style="margin:0">'+esc(r.st)+(r.busy?' · <b style="color:var(--danger)">это время на посту уже занято: '+esc(bkTxtB(r.busy))+'</b>':'')+'</span></span></label>'}).join('')};
  var n=Object.keys(V.sel).filter(function(k){return V.sel[k]}).length;
  return '<div class="row"><b>Копия за '+x.getDate()+' '+MN[x.getMonth()]+' '+V.d.slice(0,4)+'</b><button type="button" data-bkx>Закрыть</button></div>'+
    '<div class="sub">Здесь то, что в копии было, а сейчас удалено или изменено. Отметьте, что вернуть, — остальное не изменится. Сотрудники, пароли и график смен из копии не возвращаются.</div>'+
    (V.L.length?part('b','Записи на сервис')+part('o','Обращения')+'<div class="row" style="margin-top:8px"><button type="button" class="pri" data-bkgo'+(n?'':' disabled')+'>Вернуть отмеченные'+(n?' ('+n+')':'')+'</button></div>':'<div class="sub" style="color:var(--ok)">Всё, что было в этой копии, есть и в текущих данных — возвращать нечего.</div>')}
async function bkRender(box){if(!box)return;if(!(me()&&me().role==='owner'&&token)){box.innerHTML='';return}
  if(BKV){box.innerHTML=bkViewHtml();return}
  box.innerHTML='<div class="sub">Загружаю список резервных копий…</div>';
  try{var L=await bkList();if(L[0])BK_LAST=L[0];box.innerHTML='<div class="row"><b>Резервные копии</b><span class="sub" style="margin:0">· раз в день, хранятся '+BK_DAYS+' дней</span></div>'+(bkMsg?'<div class="sub" style="color:var(--ok)">'+esc(bkMsg)+'</div>':'')+
    (L.length?L.map(function(d){return '<div class="row" style="gap:8px;flex-wrap:wrap"><span style="min-width:150px">'+fshort(d)+' '+d.slice(0,4)+'</span><button type="button" data-bkv="'+d+'">Посмотреть и вернуть</button><button type="button" data-bkd="'+d+'">Скачать</button></div>'}).join(''):'<div class="sub">Копий пока нет — первая появится в течение дня.</div>')}
  catch(e){box.innerHTML='<div class="sub">Не удалось загрузить список копий.</div>'}}
async function bkClick(e,box){var c=e.target.closest('[data-bks]');if(c&&BKV){BKV.sel[c.dataset.bks]=c.checked;var g=box.querySelector('[data-bkgo]'),n=Object.keys(BKV.sel).filter(function(k){return BKV.sel[k]}).length;if(g){g.disabled=!n;g.textContent='Вернуть отмеченные'+(n?' ('+n+')':'')}return}
  var t=e.target.closest('button');if(!t)return;
  if(t.dataset.bkx!==undefined){BKV=null;bkRender(box);return}
  if(t.dataset.bkv){var d0=t.dataset.bkv;t.disabled=true;t.textContent='Открываю…';bkMsg='';
    try{BKV=await bkOpen(d0)}catch(x){BKV=null;bkRender(box).then(function(){box.insertAdjacentHTML('afterbegin','<div class="sub" style="color:var(--danger)">Не получилось: '+esc(x&&x.message||'ошибка')+'</div>')});return}
    bkRender(box);return}
  if(t.dataset.bkd){var d=t.dataset.bkd;for(var f of ['zapis.json','data.json']){var s=await ghRaw('backups/'+d+'/'+f);if(!s)continue;var a=document.createElement('a');a.href='data:application/json;base64,'+s.content;a.download=d+'-'+f;document.body.appendChild(a);a.click();a.remove()}return}
  if(t.dataset.bkgo!==undefined&&BKV){if(!(canWrite&&KEY&&can('users'))){alertMsg('Вернуть данные можно на устройстве, где введён токен GitHub с правом записи.');return}
    var u=me(),n=0,tm=now(),R=[];
    BKV.L.forEach(function(r){if(!BKV.sel[r.g+'|'+r.id])return;var cur=r.g==='b'?state.b[r.id]:(state.o||{})[r.id],x=JSON.parse(JSON.stringify(r.x));
      delete x.del;x.u=tm;x.ub=u.name;x.ui=UID;x.h=mergeH(x.h,cur&&cur.h||[]);x.h=(x.h||[]).concat([{t:tm,u:UID,n:u.name,a:'r',d:BKV.d}]).slice(-60);
      if(r.g==='b')state.b[r.id]=x;else{state.o=state.o||{};state.o[r.id]=x}n++;R.push(r.t)});
    jr('bk','копия за '+fshort(BKV.d)+' — '+R.join('; '));commit();rerender();bkMsg='Возвращено из копии за '+BKV.d+': '+n+'. Изменения уже отправляются на остальные устройства.';BKV=null;bkRender(box)}}
/* ---------- копии перестали делаться: предупреждение владельцу ----------
   Копию делает любое устройство с токеном на запись. Если самой свежей копии больше 2 дней (например, у всех истёк токен
   или токены только на чтение), владелец видит предупреждение вверху. Проверяем при запуске и раз в 6 часов. */
var bkChecked=0;
async function bkCheck(){if(!(KEY&&me()&&me().role==='owner'&&token&&remoteReady)||Date.now()-bkChecked<6*3600000)return;bkChecked=Date.now();
  try{BK_LAST=(await bkList())[0]||''}catch(e){bkChecked=0}}
setTimeout(bkCheck,60000);setInterval(bkCheck,30*60000);
function bkNotice(){if(BK_LAST===null||!KEY||!me()||me().role!=='owner')return '';var td=iso(new Date());
  if(!BK_LAST)return 'Резервных копий данных нет. Их делает любое устройство с токеном на запись — проверьте токены в «Синхронизации GitHub».';
  var n=Math.round((parseIso(td)-parseIso(BK_LAST))/864e5);if(n<2)return '';
  return 'Резервные копии не делаются уже '+n+' дн. (последняя — '+fshort(BK_LAST)+'). Их делает любое устройство с токеном на запись: проверьте, не истекли ли токены, и откройте приложение на устройстве с действующим токеном.'}

menuTidyInit('menu','menuB',function(){setMenu(false)});
