/* Запись на сервис — блок синхронизации; статистика источников; загрузка на неделю; отчёты; отзывы и ошибки; журнал действий; меню.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */
/* ---------- блок синхронизации ---------- */
function renderGh(box){
  box.innerHTML='<div class="set"><div class="row"><label style="min-width:90px">Хранилище</label><span>'+esc(GH.owner+'/'+GH.repo)+'</span></div><div class="row"><label style="min-width:90px">Токен</label><input type="text" class="pwx" spellcheck="false" autocapitalize="off" data-lpignore="true" data-1p-ignore id="ghTok" placeholder="'+(token?'токен сохранён на этом устройстве':'github_pat_…')+'" autocomplete="off"><button id="ghSave" class="pri">Сохранить</button><button id="ghDel" title="Токен останется действовать в GitHub — его только сотрут на этом устройстве">Стереть с этого устройства</button></div><div class="row"><label style="min-width:90px" for="ghDevN">Пользователь</label><input type="text" id="ghDevN" maxlength="60" placeholder="Имя сотрудника" value="'+esc(((devPending()||{}).n)||(devMine()&&!devMine().del&&!devMine().auto&&devMine().n!==devMine().k&&devMine().n)||(me()&&me().name)||'')+'"></div><div class="row"><label style="min-width:90px" for="ghExp">Токен до</label><input type="date" id="ghExp" value="'+esc(((devPending()||{}).exp)||(devMine()&&!devMine().del&&devMine().exp)||'')+'"><small style="color:var(--mu)">срок действия — GitHub показывает его при создании токена</small></div></div><div class="sub" style="margin-top:8px">Данные хранятся в закрытом хранилище, поэтому токен GitHub нужен на каждом устройстве, даже чтобы смотреть. Токен: Settings → Developer settings → Personal access tokens → Fine-grained tokens, владелец '+esc(GH.owner)+', доступ только к репозиторию '+esc(GH.repo)+', право Contents: Read-only — только смотреть, Read and write — смотреть и записывать. Токен общий с графиком смен и хранится только на этом устройстве. Называйте токен в GitHub по имени пользователя, как здесь, — тогда его легко найти и отозвать.</div>';
  var gw=null;try{gw=parent.document.getElementById('fg').contentWindow}catch(e){}
  if(me()&&me().role==='owner'&&gw&&gw.gBackup){box.insertAdjacentHTML('beforeend','<div class="set" style="margin-top:8px"><div class="row"><b>Копия графика смен</b></div><div class="row"><button id="gbExp">Скачать копию графика</button><button id="gbImp">Загрузить копию графика…</button><input type="file" id="gbFile" accept="application/json,.json" style="display:none"></div><div class="err" id="gbErr"></div></div>');
    document.getElementById('gbExp').onclick=function(){gw.gBackup.exp()};
    document.getElementById('gbImp').onclick=function(){document.getElementById('gbFile').click()};
    document.getElementById('gbFile').onchange=function(ev){var f=ev.target.files&&ev.target.files[0];if(!f)return;gw.gBackup.imp(f,function(e){if(!e){jr('gimp',f.name);commit()}var er=document.getElementById('gbErr');if(er){er.style.color=e?'':'var(--ok)';er.textContent=e||'Копия графика загружена'}});ev.target.value=''}}
  if(me()&&me().role==='owner'&&token){box.insertAdjacentHTML('beforeend','<div class="set" style="margin-top:8px" id="bkBox"></div>');var bb=document.getElementById('bkBox');bkRender(bb);bb.addEventListener('click',function(e){bkClick(e,bb)})}
  document.getElementById('ghSave').onclick=async function(){
    var dn=fv('ghDevN').trim(),de=fv('ghExp');
    if(de&&!devExpOk(de)){box.insertAdjacentHTML('afterbegin','<div class="err" style="margin:0 0 8px">Проверьте дату «Токен до»: год — четыре цифры, например '+new Date().getFullYear()+'.</div>');return}
    if(dn||de)devSetPending({n:dn,exp:de});
    var t=fv('ghTok').replace(/[\s\u200B-\u200D\u2060\uFEFF"'«»`]/g,'');
    if(t){token=t;tokNew=true;await apexTokenSave(t);if(lockMsg===KILLED||lockMsg===TOKLOST)lockMsg=''}
    tokBad=false;repoOk=false;canWrite=!!token;remoteSha=null;remoteReady=false;conn='connecting';stMsg='';setSt();renderGh(box);
    pull().then(function(){if(!KEY)showLock();if(tokBad&&box.isConnected)box.insertAdjacentHTML('afterbegin','<div class="err" style="margin:0 0 8px">GitHub не принял этот токен. Скопируйте его ещё раз целиком (начинается с github_pat_ или ghp_) — возможно, он истёк. Пока можно только смотреть.</div>')});
  };
  document.getElementById('ghDel').onclick=function(){token='';tokBad=false;repoOk=false;canWrite=false;apexTokenDel();conn='need';setSt();renderGh(box)};
}
var ghOpen=false;
document.getElementById('gToggle').onclick=function(){ghOpen=!ghOpen;var b=document.getElementById('ghBox');b.style.display=ghOpen?'':'none';this.textContent='Синхронизация GitHub '+(ghOpen?'▾':'▸');this.setAttribute('aria-expanded',ghOpen);if(ghOpen)renderGh(b)};
/* клик по свободному месту в меню сворачивает «Настройки» и «Синхронизацию GitHub» */
/* ---------- статистика источников за месяц ---------- */
/* «Статистика» перенесена в отчёт по обращениям (блок «Записи на сервис по источнику») */
var SRCC={call:'#378ADD',visit:'#EF9F27',online:'#1D9E75',none:'#8a919c'};
/* ---------- загрузка на неделю ---------- */
var ldOpen=false,ldMon=null;
/* ===== Отчёт по записям ===== */
var zr={per:'week',a:null,b:null,by:'visit'},zrOpen=false;
var ZMN=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function zrRange(){var td=iso(new Date());if(!zr.a){zr.a=td;zr.b=td}
  if(zr.per==='day')return [zr.a,zr.a];
  if(zr.per==='week'){var a=ldMonday(zr.a);return [a,addDays(a,6)]}
  if(zr.per==='month'){var m=parseIso(zr.a);return [iso(new Date(m.getFullYear(),m.getMonth(),1)),iso(new Date(m.getFullYear(),m.getMonth()+1,0))]}
  return zr.a<=zr.b?[zr.a,zr.b]:[zr.b,zr.a]}
function zrLbl(r){var a=parseIso(r[0]),b=parseIso(r[1]);if(zr.per==='day')return DN[a.getDay()]+', '+a.getDate()+' '+MN[a.getMonth()]+' '+a.getFullYear();if(zr.per==='month')return ZMN[a.getMonth()]+' '+a.getFullYear();
  return a.getDate()+(a.getMonth()!==b.getMonth()?' '+MN[a.getMonth()]:'')+(a.getFullYear()!==b.getFullYear()?' '+a.getFullYear():'')+' – '+b.getDate()+' '+MN[b.getMonth()]+' '+b.getFullYear()}
function zrDay(b){return zr.by==='made'?(b.c?iso(new Date(b.c)):null):b.date}
function zrPct(n,t){return t?Math.round(n*100/t)+'%':'—'}
function zrList(r){var L=[],k,b,d,B=histB();for(k in B){b=B[k];if(!live(b))continue;d=zrDay(b);if(d&&d>=r[0]&&d<=r[1])L.push(b)}return L}
function zrDays(a,b){return Math.round((parseIso(b)-parseIso(a))/864e5)}
function renderZr(){var r=zrRange(),L=zrList(r),n=L.length,t=iso(new Date());
  document.getElementById('zrL').textContent=zrLbl(r);document.getElementById('zrCust').hidden=zr.per!=='cust';document.getElementById('zrNav').hidden=zr.per==='cust';
  [].forEach.call(document.querySelectorAll('#zrPer button'),function(x){x.classList.toggle('on',x.dataset.p===zr.per)});[].forEach.call(document.querySelectorAll('#zrBy button'),function(x){x.classList.toggle('on',x.dataset.b===zr.by)});
  if(zr.per==='cust'){document.getElementById('zrFrom').value=r[0];document.getElementById('zrTo').value=r[1]}
  document.getElementById('zrN').disabled=zr.by==='made'&&r[1]>=t;
  // сравнение с прошлым периодом той же длины (идущий период — с тем же числом дней)
  var len=zrDays(r[0],r[1])+1,el=zr.by==='made'&&r[1]>t?Math.max(1,zrDays(r[0],t)+1):len,ps=zr.per==='month'?(function(){var m=parseIso(r[0]);return iso(new Date(m.getFullYear(),m.getMonth()-1,1))})():addDays(r[0],-len),pn=zrList([ps,addDays(ps,el-1)]).length,df=n-pn;
  var done=0,nos=0,wait=0,wn=0,lead=[],sameDay=0,rep=0,first={},k,b;
  var HB=histB();for(k in HB){b=HB[k];if(!live(b))continue;var ph=String(b.phone||'').replace(/\D/g,'').slice(-10);if(ph.length===10&&(!first[ph]||b.date<first[ph]))first[ph]=b.date}
  var obk={},HO=histO();for(k in HO){if(HO[k].bk)obk[HO[k].bk]=1}
  var TY={},BR={},E={},HM={},LB=[0,0,0,0,0],LBn=[0,0,0,0,0];
  L.forEach(function(b){var s=st(b),ph=String(b.phone||'').replace(/\D/g,'').slice(-10);if(s==='done')done++;else if(s==='nos')nos++;else if(b.date>=t)wait++;if(b.wn)wn++;
    if(ph.length===10&&first[ph]<b.date)rep++;
    var ld=null;if(b.c){ld=Math.max(0,zrDays(iso(new Date(b.c)),b.date));lead.push(ld);var bi=ld===0?0:ld===1?1:ld<=3?2:ld<=7?3:4;LB[bi]++;if(s==='nos')LBn[bi]++;if(ld===0)sameDay++}
    var ty=b.type||'—';TY[ty]=TY[ty]||[0,0];TY[ty][0]++;if(s==='nos')TY[ty][1]++;
    var bm=splitCar(b).brand||'Не указана';BR[bm]=(BR[bm]||0)+1;
    var who=b.by||'—',e=E[who]=E[who]||{n:who,c:0,d:0,x:0,w:0,o:0,m:0};e.c++;if(s==='done')e.d++;if(s==='nos')e.x++;if(b.wn)e.w++;if(obk[b.id])e.o++;
    e.m+=(b.h||[]).filter(function(h){var c=h.ch||{};return c.date||c.start||c.post}).length;
    var wd=(parseIso(b.date).getDay()+6)%7,hh=Math.floor(b.start/60);HM[wd+'_'+hh]=(HM[wd+'_'+hh]||0)+1});
  var avg=lead.length?lead.reduce(function(a,c){return a+c},0)/lead.length:null,past=done+nos;
  var h='<div class="lkp"><div><small>Всего записей</small><b>'+n+'</b><i>'+(pn||n?(df>0?'+'+df:df<0?'−'+(-df):'столько же')+' к прошлому периоду':'')+'</i></div>'
   +'<div><small>Приехали</small><b style="color:var(--ok)">'+done+'</b><i>'+zrPct(done,n)+'</i></div>'
   +'<div><small>Не приехали</small><b style="color:'+(nos?'var(--danger)':'inherit')+'">'+nos+'</b><i>'+zrPct(nos,n)+(wait?' · ещё ждём '+wait:'')+'</i></div>'
   +'<div><small>Клиент предупреждён</small><b>'+wn+'</b><i>'+zrPct(wn,n)+' записей</i></div>'
   +'<div><small>Повторные клиенты</small><b>'+rep+'</b><i>'+zrPct(rep,n)+' уже были у нас</i></div>'
   +'<div><small>Записываются заранее</small><b>'+(avg==null?'—':(Math.round(avg*10)/10).toString().replace('.',',')+' дн')+'</b><i>'+(lead.length?'в среднем · день в день '+zrPct(sameDay,lead.length):'')+'</i></div></div>';
  h+='<div class="zg3">';
  var tk=Object.keys(TY).sort(function(a,c){return TY[c][0]-TY[a][0]}),tm=tk.length?TY[tk[0]][0]:1;
  h+='<div class="lrc"><h3>По видам работ <span class="sub" style="font-weight:400;margin:0">· красным — «не приехал»</span></h3>'+(tk.length?tk.map(function(k){var v=TY[k];return '<div class="lhb"><span>'+esc(k==='eq'?'Доп. оборудование':(TN[k]||'Без вида работ'))+'</span><div class="zbar" style="max-width:none"><i style="width:'+Math.round((v[0]-v[1])*100/tm)+'%;background:var(--'+k+',var(--ac))"></i><i style="width:'+Math.round(v[1]*100/tm)+'%;background:var(--danger)"></i></div><b>'+v[0]+(v[1]?' · '+v[1]+' н/п':'')+'</b></div>'}).join(''):'<div class="sub" style="margin:0">Записей нет</div>')+'</div>';
  var LBL=['День в день','За 1 день','За 2–3 дня','За 4–7 дней','Больше недели'],lm=Math.max.apply(null,LB.concat([1])),early=LB[3]+LB[4],earlyN=LBn[3]+LBn[4],lateN=LBn[0]+LBn[1]+LBn[2],late=LB[0]+LB[1]+LB[2];
  h+='<div class="lrc"><h3>Насколько заранее записываются</h3>'+LBL.map(function(l,i){return '<div class="lhb"><span>'+l+'</span><div class="zbar"><i style="width:'+Math.round(LB[i]*100/lm)+'%;background:var(--ac)"></i></div><b>'+LB[i]+' · '+zrPct(LB[i],lead.length)+'</b></div>'}).join('')
    +(early&&late?'<div class="znote">«Не приехал»: при записи за 4+ дней — '+zrPct(earlyN,early)+', ближе к дате — '+zrPct(lateN,late)+'</div>':'')+'</div>';
  var c=CF(),h0=Math.floor(c.open/60),h1=Math.ceil(c.close/60),hrs=[],x;for(x=h0;x<h1;x++)hrs.push(x);var hmx=1;for(k in HM)if(HM[k]>hmx)hmx=HM[k];
  var dn=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],used=dn.filter(function(_,i){return hrs.some(function(hh){return HM[i+'_'+hh]})||i<6});
  h+='<div class="lrc"><h3>Популярное время визита</h3><div class="zhm" style="grid-template-columns:30px repeat('+hrs.length+',minmax(0,1fr))"><span></span>'+hrs.map(function(hh){return '<span>'+hh+'</span>'}).join('')
    +dn.map(function(d,i){if(used.indexOf(d)<0)return '';return '<span>'+d+'</span>'+hrs.map(function(hh){var v=HM[i+'_'+hh]||0;return '<i title="'+d+' '+hh+':00 — '+v+' зап." style="background:'+(v?'color-mix(in srgb, var(--ac) '+Math.round(20+v*80/hmx)+'%, var(--bg))':'var(--bg)')+'"></i>'}).join('')}).join('')
    +'</div><div class="znote">Ярче — больше записей на это время</div></div></div>';
  var ER=Object.keys(E).map(function(k){return E[k]}).sort(function(a,c){return c.c-a.c});
  var bk=Object.keys(BR).sort(function(a,c){return BR[c]-BR[a]});if(bk.length>6){var rest=bk.slice(5).reduce(function(s,k){return s+BR[k]},0);bk=bk.slice(0,5);BR['Остальные']=rest;bk.push('Остальные')}var bmx=bk.length?Math.max.apply(null,bk.map(function(k){return BR[k]})):1;
  h+='<div class="lrg"><div class="lrc"><h3>По сотрудникам <span class="sub" style="font-weight:400;margin:0">· кто записывал</span></h3>'+(ER.length?'<div style="overflow-x:auto"><table class="zt"><tr><th>Сотрудник</th><th>Записей</th><th>Приехали</th><th>Не приехали</th><th>Предупредил</th><th>Из обращений</th><th>Переносов</th></tr>'
    +ER.map(function(e){return '<tr><td>'+esc(e.n)+'</td><td>'+e.c+'</td><td>'+(e.d||'—')+'</td><td>'+(e.x?e.x+' · '+zrPct(e.x,e.c):'—')+'</td><td>'+zrPct(e.w,e.c)+'</td><td>'+(e.o||'—')+'</td><td>'+(e.m||'—')+'</td></tr>'}).join('')+'</table></div>':'<div class="sub" style="margin:0">Записей нет</div>')+'</div>';
  h+='<div class="lrc"><h3>По маркам</h3>'+(bk.length?bk.map(function(k){return '<div class="lhb"><span>'+esc(k)+'</span><div class="zbar"><i style="width:'+Math.round(BR[k]*100/bmx)+'%;background:var(--ac)"></i></div><b>'+BR[k]+' · '+zrPct(BR[k],n)+'</b></div>'}).join(''):'<div class="sub" style="margin:0">Записей нет</div>')+'</div></div>';
  document.getElementById('zrBody').innerHTML=h}
function openZr(){zrOpen=true;menuOpen=false;applyMenu();document.getElementById('zrRep').hidden=false;renderZr();document.getElementById('zrX').focus()}
function closeZr(){zrOpen=false;document.getElementById('zrRep').hidden=true}
document.getElementById('zrToggle').onclick=openZr;document.getElementById('zrX').onclick=closeZr;
document.addEventListener('keydown',function(e){if(zrOpen&&e.key==='Escape'&&!document.querySelector('dialog[open]'))closeZr()});
/* ===== отзывы и ошибки =====
   Сотрудник пишет из меню пользователя «Сообщить о проблеме или идее» (окно на общей странице index.html),
   ошибки приложения ловит common.js и складывает в очередь apex-errq на устройстве. Всё лежит в state.fb (зашифровано вместе с записями).
   Разбирает тот, у кого функция «Отзывы и ошибки» (по умолчанию — разработчик). */
var FBK={bug:'Проблема',idea:'Идея',err:'Ошибка приложения'},FBS={'new':'Новое',work:'В работе',done:'Сделано',no:'Не будем'};
var fbOpen=false,fbF={k:'',s:'open'};
function devName(){var u=navigator.userAgent||'',d='';try{if(parent.apexDesktop)d='Программа для ПК'}catch(e){}
  if(!d)d=/iPhone|iPad/.test(u)?'iPhone/iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Другое';
  var b=/Edg\//.test(u)?'Edge':/YaBrowser/.test(u)?'Яндекс':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':/Firefox/.test(u)?'Firefox':'';
  return d+(b&&d!=='Программа для ПК'?' · '+b:'')+' · '+innerWidth+'px'}
function fbAdd(k,tab,txt){var u=me();if(!u||!KEY)return 'Сначала войдите';if(!canWrite)return 'На этом устройстве нет права записи (не введён токен GitHub) — сообщение не отправится. Напишите с другого устройства или руководителю.';
  txt=String(txt||'').trim().slice(0,2000);if(!txt)return 'Опишите, что случилось или что хотите предложить';
  var id='f'+uid(),t=now();state.fb=state.fb||{};state.fb[id]={id:id,t:t,u:t,k:k==='idea'?'idea':'bug',tab:String(tab||'').slice(0,40),txt:txt,by:u.name,byU:UID,dev:devName(),st:'new'};commit();return ''}
/* ошибки из очереди устройства: одинаковые складываем в одну запись и считаем, сколько раз */
function fbFlush(){if(!KEY||!me()||!canWrite||!remoteReady)return;var q;try{q=JSON.parse(localStorage.getItem('apex-errq')||'[]')}catch(e){q=[]}if(!q.length)return;
  try{localStorage.removeItem('apex-errq')}catch(e){}state.fb=state.fb||{};var ch=false,dv=devName();
  q.forEach(function(x){var sig=(x.tab||'')+'|'+(x.msg||'')+'|'+(x.src||''),f=null,k;for(k in state.fb){var y=state.fb[k];if(y.k==='err'&&y.sig===sig&&y.st!=='done'&&y.st!=='no'){f=y;break}}
    if(f){f.n=(f.n||1)+1;f.last=x.t;f.u=now();if((f.who||[]).indexOf(me().name)<0)(f.who=f.who||[]).push(me().name);ch=true}
    else{var id='e'+uid();state.fb[id]={id:id,t:x.t,u:now(),last:x.t,k:'err',sig:sig,tab:x.tab||'',txt:x.msg||'',src:x.src||'',st:'new',stack:x.st||'',n:1,by:me().name,byU:UID,who:[me().name],dev:dv,v:x.v||''};ch=true}});
  /* не больше 150 записей об ошибках: лишние старые закрытые и самые давние убираем */
  var errs=Object.keys(state.fb).map(function(k){return state.fb[k]}).filter(function(f){return f.k==='err'});if(errs.length>150){errs.sort(function(a,b){return (a.last||a.t)-(b.last||b.t)}).slice(0,errs.length-150).forEach(function(f){delete state.fb[f.id]})}
  if(ch)commit()}
setInterval(fbFlush,30000);setTimeout(fbFlush,8000);
function fbList(){var L=[],k;for(k in (state.fb||{})){var f=state.fb[k];if(f&&!f.del)L.push(f)}return L}
function fbNew(){return feat('fb')?fbList().filter(function(f){return f.st==='new'}).length:0}
function fbCnt(){var b=document.getElementById('fbToggle');if(!b)return;var n=KEY&&me()?fbNew():0;b.innerHTML='Отзывы и ошибки'+(n?'<b>'+n+'</b>':'')}
function fbShown(){return fbList().filter(function(f){return (!fbF.k||f.k===fbF.k)&&(fbF.s==='all'||(f.st!=='done'&&f.st!=='no'))}).sort(function(a,b){return (b.last||b.t)-(a.last||a.t)})}
function fbWhen(t){var d=new Date(t);return d.getDate()+' '+MN[d.getMonth()]+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function renderFb(){var L=fbShown(),h='';
  if(!L.length)h='<div class="sub">'+(fbList().length?'Здесь ничего нет — смените фильтр.':'Пока пусто. Сотрудники пишут через меню пользователя → «Сообщить о проблеме или идее», ошибки приложения попадают сюда сами.')+'</div>';
  else{h='<div class="fbl">';L.forEach(function(f){var cl=f.st==='done'||f.st==='no';
    /* данные пишут все сотрудники — в разметку только известные виды, числа и экранированный текст */
    var fk=Object.prototype.hasOwnProperty.call(FBK,f.k)?f.k:'bug',fn=Math.max(1,Math.floor(+f.n)||1);
    h+='<div class="fbi'+(cl?' closed':'')+'"><div class="fbh"><span class="fbk '+fk+'">'+FBK[fk]+'</span><span>'+fbWhen(f.t)+(fk==='err'&&fn>1?' · повторялась '+fn+' раз, последний — '+fbWhen(f.last):'')+'</span><span>'+esc(f.k==='err'?(f.who||[f.by]).join(', '):f.by||'')+'</span>'+(f.tab?'<span>вкладка «'+esc(f.tab)+'»</span>':'')+'<span>'+esc(f.dev||'')+'</span></div>';
    h+='<div class="fbt">'+esc(f.txt)+'</div>';
    if(f.k==='err'&&(f.src||f.stack))h+='<div class="fbe">'+esc((f.src?f.src+'\n':'')+(f.stack||''))+'</div>';
    if(f.note)h+='<div class="sub" style="margin:0 0 8px">Ответ: '+esc(f.note)+'</div>';
    h+='<div class="fbst" data-id="'+esc(f.id)+'">'+Object.keys(FBS).map(function(s){return '<button type="button" data-st="'+s+'"'+(f.st===s?' class="on"':'')+(canWrite?'':' disabled')+'>'+FBS[s]+'</button>'}).join('')+'</div></div>'});h+='</div>'}
  document.getElementById('fbBody').innerHTML=h;
  document.querySelectorAll('#fbK button').forEach(function(b){b.classList.toggle('on',b.dataset.k===fbF.k)});document.querySelectorAll('#fbS button').forEach(function(b){b.classList.toggle('on',b.dataset.s===fbF.s)})}
function openFb(){if(!feat('fb'))return;fbOpen=true;menuOpen=false;applyMenu();document.getElementById('fbRep').hidden=false;renderFb();document.getElementById('fbX').focus()}
function closeFb(){fbOpen=false;document.getElementById('fbRep').hidden=true}
document.getElementById('fbToggle').onclick=openFb;document.getElementById('fbX').onclick=closeFb;
document.getElementById('fbK').onclick=function(e){var b=e.target.closest('button');if(b){fbF.k=b.dataset.k;renderFb()}};
document.getElementById('fbS').onclick=function(e){var b=e.target.closest('button');if(b){fbF.s=b.dataset.s;renderFb()}};
document.getElementById('fbBody').onclick=function(e){var b=e.target.closest('[data-st]');if(!b||!canWrite||!feat('fb'))return;var f=state.fb[b.parentNode.dataset.id];if(!f||f.st===b.dataset.st)return;
  f.st=b.dataset.st;f.u=now();f.stBy=me().name;commit()};
/* текст для чата с Claude: всё не закрытое, по одному пункту */
document.getElementById('fbCopy').onclick=function(){var L=fbList().filter(function(f){return f.st!=='done'&&f.st!=='no'}).sort(function(a,b){return a.t-b.t});
  var t='Отзывы и ошибки Apex Auto Service ('+L.length+'):\n\n'+L.map(function(f,i){return (i+1)+'. ['+FBK[f.k]+(f.st==='work'?', в работе':'')+'] '+fbWhen(f.t)+' · '+(f.k==='err'?(f.who||[f.by]).join(', '):f.by)+(f.tab?' · вкладка «'+f.tab+'»':'')+' · '+(f.dev||'')+(f.k==='err'&&f.n>1?' · повторялась '+f.n+' раз':'')+'\n'+f.txt+(f.k==='err'&&f.src?'\n'+f.src+(f.stack?'\n'+f.stack:''):'')}).join('\n\n');
  var b=this,done=function(){b.textContent='Скопировано ✓';setTimeout(function(){b.textContent='Скопировать для Claude'},1800)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,function(){prompt('Скопируйте текст:',t)});else prompt('Скопируйте текст:',t)};
document.addEventListener('keydown',function(e){if(fbOpen&&e.key==='Escape'&&!document.querySelector('dialog[open]'))closeFb()});
/* ===== журнал важных действий (смотрит только разработчик) =====
   Кто, когда и с какого устройства: входы и неверные пароли, пользователи, роли, пароли и доступ, токены и ключ данных,
   удаления записей и обращений, возвраты из резервных копий, загрузка копии графика, изменения настроек.
   Лежит в state.jr (зашифрован вместе с записями), строки только добавляются. Входы хранятся 60 дней, остальное — год,
   не больше 2000 строк. Повторы (входы за день на том же устройстве, правки одних настроек за полчаса) — одной строкой со счётчиком.
   Это журнал для порядка, а не защита от взлома: сотрудник с токеном на запись технически может его подправить. */
var JR_A={'in':['in','вход'],bad:['in','неверный пароль на экране входа'],uadd:['acc','добавил(а) пользователя'],udel:['acc','удалил(а) пользователя'],urole:['acc','сменил(а) роль'],upw:['acc','задал(а) новый пароль'],mypw:['acc','сменил(а) свой пароль'],acc:['acc','доступ к функциям'],tok:['acc','удалил(а) токен'],rot:['acc','сменил(а) ключ данных'],bdel:['del','удалил(а) запись'],odel:['del','удалил(а) обращение'],bk:['oth','вернул(а) из резервной копии'],gimp:['oth','загрузил(а) копию графика'],cfg:['oth','изменил(а) настройки']};
var JR_IN=60,JR_DAYS=365,JR_MAX=2000,jrOpen=false,jrF={g:'',w:''};
function jrDev(){var m=devMine();return String(m&&!m.del&&m.n||devName().replace(/ · \d+px$/,'')).slice(0,60)}
/* записать строку; win — окно (мс), в котором такая же строка того же человека с того же устройства не повторяется, а считается */
function jr(a,x,win){var u=me();if(!KEY||!u||!JR_A[a])return;var t=now(),d=jrDev(),k,e;x=String(x||'').slice(0,300);state.jr=state.jr||{};
  if(win)for(k in state.jr){e=state.jr[k];if(e.w===UID&&e.a===a&&e.x===x&&e.d===d&&t-(e.t0||e.t)<win){state.jr[k]=Object.assign({},e,{t:t,c:(e.c||1)+1});return}}
  var id='j'+uid();state.jr[id]={id:id,t:t,t0:t,w:UID,n:u.name,a:a,x:x,d:d}}
function jrPurge(s){var J=s.jr;if(!J)return;var t=now(),k,e;
  for(k in J){e=J[k];if(!e||(e.t||0)<t-(JR_A[e.a]&&JR_A[e.a][0]==='in'?JR_IN:JR_DAYS)*864e5)delete J[k]}
  var L=Object.keys(J);if(L.length>JR_MAX)L.sort(function(a,b){return (J[a].t||0)-(J[b].t||0)}).slice(0,L.length-JR_MAX).forEach(function(k){delete J[k]})}
/* неверные пароли на экране входа: ключа ещё нет, поэтому копим на устройстве и пишем в журнал при ближайшем входе */
function jrBad(who){var q;try{q=JSON.parse(localStorage.getItem('apex-jr-bad')||'[]')}catch(e){q=[]}q.push({t:now(),n:String(who||'').slice(0,60)});try{localStorage.setItem('apex-jr-bad',JSON.stringify(q.slice(-200)))}catch(e){}}
function jrLogin(){if(!KEY||!me()||!canWrite)return;var q;try{q=JSON.parse(localStorage.getItem('apex-jr-bad')||'[]')}catch(e){q=[]}
  var by={};q.forEach(function(x){var g=by[x.n]=by[x.n]||{c:0,t:x.t};g.c++;if(x.t<g.t)g.t=x.t});
  Object.keys(by).forEach(function(n){jr('bad',(n?'за «'+n+'»':'без выбора имени')+' — '+jrTimes(by[n].c)+', первый '+fbWhen(by[n].t))});
  try{localStorage.removeItem('apex-jr-bad')}catch(e){}
  jr('in','',12*3600000);commit()}
function jrTimes(c){var m=c%10,h=c%100;return c+(m>=2&&m<=4&&(h<12||h>14)?' раза':' раз')}
function jrHM(t){var d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function jrList(){var L=[],k;for(k in (state.jr||{})){var e=state.jr[k];if(e&&JR_A[e.a])L.push(e)}return L.sort(function(a,b){return b.t-a.t})}
function jrLine(e){var A=JR_A[e.a],c=Math.max(1,Math.floor(+e.c)||1);
  return '<div class="jri"><span class="jrt">'+jrHM(e.t)+'</span><span class="jrw"><b>'+esc(e.n||'?')+'</b>'+(e.d?' · '+esc(e.d):'')+'</span><span class="jra jr-'+(e.a==='bad'?'bad':A[0])+'">'+A[1]+(e.x?': '+esc(e.x):'')+(c>1?' <span class="sub" style="margin:0">('+jrTimes(c)+', с '+((e.t0||e.t)<e.t-864e5||new Date(e.t0||e.t).getDate()!==new Date(e.t).getDate()?fbWhen(e.t0||e.t):jrHM(e.t0||e.t))+')</span>':'')+'</span></div>'}
function renderJr(){var L=jrList(),W={},h='';L.forEach(function(e){if(e.w&&!W[e.w])W[e.w]=e.n||'?'});
  var sel=document.getElementById('jrW'),cur=jrF.w;sel.innerHTML='<option value="">Все сотрудники</option>'+Object.keys(W).sort(function(a,b){return W[a].localeCompare(W[b],'ru')}).map(function(k){return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+esc(W[k])+'</option>'}).join('');
  var F=L.filter(function(e){return (!jrF.g||JR_A[e.a][0]===jrF.g)&&(!jrF.w||e.w===jrF.w)}),day='';
  if(!F.length)h='<div class="sub">'+(L.length?'Здесь ничего нет — смените фильтр.':'Пока пусто. Сюда попадают входы, неверные пароли, изменения пользователей и доступа, удаления записей, возвраты из копий и изменения настроек.')+'</div>';
  F.slice(0,500).forEach(function(e){var d=new Date(e.t),dk=d.getDate()+' '+MN[d.getMonth()]+' '+d.getFullYear();if(dk!==day){day=dk;h+='<h4 class="jrd">'+dk+'</h4>'}h+=jrLine(e)});
  if(F.length>500)h+='<div class="sub">Показаны последние 500 из '+F.length+' — уточните фильтр.</div>';
  document.getElementById('jrBody').innerHTML=h;document.querySelectorAll('#jrG button').forEach(function(b){b.classList.toggle('on',b.dataset.g===jrF.g)})}
function openJr(){var u=me();if(!u||u.role!=='owner')return;jrOpen=true;menuOpen=false;applyMenu();document.getElementById('jrRep').hidden=false;renderJr();document.getElementById('jrX').focus()}
function closeJr(){jrOpen=false;document.getElementById('jrRep').hidden=true}
document.getElementById('jrToggle').onclick=openJr;document.getElementById('jrX').onclick=closeJr;
document.getElementById('jrG').onclick=function(e){var b=e.target.closest('button');if(b){jrF.g=b.dataset.g;renderJr()}};
document.getElementById('jrW').onchange=function(){jrF.w=this.value;renderJr()};
document.addEventListener('keydown',function(e){if(jrOpen&&e.key==='Escape'&&!document.querySelector('dialog[open]'))closeJr()});

document.getElementById('zrPer').addEventListener('click',function(e){var b=e.target.closest('button[data-p]');if(!b)return;var r=zrRange();zr.per=b.dataset.p;if(zr.per==='cust'){zr.a=r[0];zr.b=r[1]}else zr.a=iso(new Date());renderZr()});
document.getElementById('zrBy').addEventListener('click',function(e){var b=e.target.closest('button[data-b]');if(!b)return;zr.by=b.dataset.b;renderZr()});
function zrShift(d){var r=zrRange();if(zr.per==='day')zr.a=addDays(zr.a,d);else if(zr.per==='week')zr.a=addDays(r[0],7*d);else if(zr.per==='month'){var m=parseIso(r[0]);zr.a=iso(new Date(m.getFullYear(),m.getMonth()+d,1))}renderZr()}
document.getElementById('zrP').onclick=function(){zrShift(-1)};document.getElementById('zrN').onclick=function(){zrShift(1)};
document.getElementById('zrFrom').onchange=function(){if(this.value){zr.a=this.value;renderZr()}};document.getElementById('zrTo').onchange=function(){if(this.value){zr.b=this.value;renderZr()}};
/* отчёт загрузки цеха открывается поверх страницы, как отчёт по обращениям */
var lrOpen=false;
function applyLdBox(){var t=document.getElementById('ldToggle');t.textContent='Отчёт загрузки цеха';t.setAttribute('aria-expanded','false')}
function openLoad(){lrOpen=true;menuOpen=false;applyMenu();document.getElementById('ldRep').hidden=false;renderLoad();document.getElementById('ldX').focus()}
function closeLoad(){lrOpen=false;document.getElementById('ldRep').hidden=true}
document.getElementById('ldToggle').onclick=openLoad;
document.getElementById('ldX').onclick=closeLoad;
document.addEventListener('keydown',function(e){if(lrOpen&&e.key==='Escape'&&!document.querySelector('dialog[open]'))closeLoad()});
document.getElementById('ldP').onclick=function(){ldMon=addDays(ldMon,-7);renderLoad()};
document.getElementById('ldN').onclick=function(){ldMon=addDays(ldMon,7);renderLoad()};
document.getElementById('ldT').onclick=function(){ldMon=null;renderLoad()};
applyLdBox();
function ldMonday(s){var d=parseIso(s),w=(d.getDay()+6)%7;return addDays(s,-w)}
/* рабочие минуты поста за день (без обеда) и сколько из них занято */
function ldCell(p,D){var a=postAvail(p,D),c=CF(),br=c.brk||[];
  if(!a.free&&!a.open)return{off:true,why:a.why};
  var end=a.free?MD().day:a.end,work=end-c.open,k;br.forEach(function(m){if(m>=c.open&&m+30<=end)work-=30});
  var busy=0;dayList(D).forEach(function(b){if(b.post!==p.id||st(b)==='nos')return;var s0=Math.max(b.start,c.open),e0=Math.min(b.start+b.len,end),m;if(e0<=s0)return;for(m=s0;m<e0;m+=30)if(br.indexOf(m)<0)busy+=Math.min(30,e0-m)});
  busy=Math.min(busy,work);return{off:false,work:work,busy:busy}}
function ldH(m){var h=m/60;return (Math.round(h*2)/2).toString().replace('.',',')+' ч'}
/* ближайшее свободное время: первые полчаса без записи на любом посту, начиная с текущего момента (на 21 день вперёд) */
function ldNextFree(){var c=CF(),br=c.brk||[],now=new Date(),t=iso(now),nm=now.getHours()*60+now.getMinutes(),d,D,best;
  for(d=0;d<21;d++){D=addDays(t,d);best=null;var L=dayList(D);
    state.cfg.posts.forEach(function(p){var a=postAvail(p,D);if(!a.free&&!a.open)return;var end=a.free?MD().day:a.end,m=c.open;if(d===0)m=Math.max(m,Math.ceil(nm/30)*30);
      for(;m+30<=end;m+=30){if(br.indexOf(m)>=0)continue;var busy=L.some(function(b){return b.post===p.id&&st(b)!=='nos'&&b.start<m+30&&b.start+b.len>m});if(!busy){if(!best||m<best.m)best={D:D,m:m,p:p};break}}});
    if(best)return best}return null}
function hhmm(m){return Math.floor(m/60)+':'+('0'+m%60).slice(-2)}
function renderLoad(){if(!ldMon)ldMon=ldMonday(iso(new Date()));var P=state.cfg.posts,days=[],i,t=iso(new Date());for(i=0;i<7;i++)days.push(addDays(ldMon,i));
  var a=parseIso(days[0]),b=parseIso(days[6]),tw=0,tb=0,dayT=days.map(function(){return{w:0,b:0,n:0}}),rows='',nb=0,nos=0,past=0,TY={};
  document.getElementById('ldL').textContent=a.getDate()+(a.getMonth()!==b.getMonth()?' '+MN[a.getMonth()]:'')+' – '+b.getDate()+' '+MN[b.getMonth()]+' '+b.getFullYear();
  document.getElementById('ldT').hidden=ldMon===ldMonday(t);
  days.forEach(function(D,j){dayList(D).forEach(function(x){if(st(x)==='nos'){nos++;return}nb++;dayT[j].n++;var k=x.type||'—';TY[k]=(TY[k]||0)+(x.len||0);if(D<=t)past++})});
  P.forEach(function(p){var pw=0,pb=0,cells='';days.forEach(function(D,j){var c=ldCell(p,D),n=dayList(D).filter(function(x){return x.post===p.id&&st(x)!=='nos'}).length;
    if(c.off){cells+='<td class="off c" data-ld="'+D+'" title="'+esc(c.why||'мастера нет на смене')+'">закрыт</td>';return}
    var pc=c.work?Math.round(c.busy/c.work*100):0;tw+=c.work;tb+=c.busy;pw+=c.work;pb+=c.busy;dayT[j].w+=c.work;dayT[j].b+=c.busy;
    cells+='<td class="c '+(pc>=80?'l3':pc>=50?'l2':'l1')+'" data-ld="'+D+'" title="Занято '+ldH(c.busy)+' из '+ldH(c.work)+', записей: '+n+'">'+pc+'%<small>своб. '+(c.work-c.busy?ldH(c.work-c.busy):'0')+(n?' · '+n+' зап.':'')+'</small></td>'});
    var pp=pw?Math.round(pb/pw*100):null;rows+='<tr><td class="p">'+esc(p.name)+'</td>'+cells+'<td class="wk '+(pp==null?'off':pp>=80?'l3':pp>=50?'l2':'l1')+'">'+(pp==null?'—':pp+'%')+'</td></tr>'});
  var best=-1,bv=101;dayT.forEach(function(x,j){if(!x.w||days[j]<t)return;var v=x.b/x.w*100;if(v<bv){bv=v;best=j}});
  var nf=ldNextFree(),nfs=nf?(nf.D===t?'сегодня':nf.D===addDays(t,1)?'завтра':DN[parseIso(nf.D).getDay()]+' '+parseIso(nf.D).getDate()+' '+MN[parseIso(nf.D).getMonth()])+' '+hhmm(nf.m):'нет на 3 недели';
  var h='<div class="lkp"><div><small>Занятость за неделю</small><b>'+(tw?Math.round(tb/tw*100):0)+'%</b><i>'+ldH(tb)+' из '+ldH(tw)+'</i></div>'
    +'<div><small>Свободно</small><b>'+ldH(tw-tb)+'</b><i>можно записать</i></div>'
    +'<div><small>Записей</small><b>'+nb+'</b><i>за неделю</i></div>'
    +'<div><small>Не приехали</small><b style="color:'+(nos?'var(--danger)':'inherit')+'">'+nos+'</b><i>'+(nb+nos?Math.round(nos*100/(nb+nos))+'% от записей':'')+'</i></div>'
    +'<div><small>Самый свободный день</small><b>'+(best>=0?DN[parseIso(days[best]).getDay()]+' '+parseIso(days[best]).getDate():'—')+'</b><i>'+(best>=0?Math.round(bv)+'% занято':'')+'</i></div>'
    +'<div'+(nf?' class="c" data-ld="'+nf.D+'" style="cursor:pointer"':'')+'><small>Ближайшее свободное время</small><b style="font-size:18px">'+esc(nfs)+'</b><i>'+(nf?esc(nf.p.name):'')+'</i></div></div>';
  h+='<div class="lrc ld"><h3>Загрузка постов по дням</h3><div class="tw"><table><tr><th class="p">Пост</th>'+days.map(function(D){var x=parseIso(D),cd=G.ok&&cDay(D);return '<th class="'+(D===t?'td':'')+'"'+(cd?' title="'+esc(cd.n||'')+'"':'')+'>'+DN[x.getDay()]+' '+x.getDate()+(cd&&cd.t==='short'?'*':'')+'</th>'}).join('')+'<th class="wk">Неделя</th></tr>'+rows;
  h+='<tr class="tot"><td class="p">Всего</td>'+dayT.map(function(x){return '<td>'+(x.w?Math.round(x.b/x.w*100)+'%':'—')+(x.n?'<small>'+x.n+' зап.</small>':'')+'</td>'}).join('')+'<td class="wk">'+(tw?Math.round(tb/tw*100)+'%':'—')+'</td></tr></table></div>';
  h+='<div class="lg"><span><i style="background:rgba(29,158,117,.35)"></i>до 50% — есть место</span><span><i style="background:rgba(239,159,39,.35)"></i>50–79%</span><span><i style="background:rgba(226,75,74,.35)"></i>от 80% — почти занято</span><span><i style="background:var(--bg);border:1px solid var(--bd)"></i>мастера нет на смене</span><span>Нажмите на клетку, чтобы открыть этот день в записи</span></div></div>';
  var tk=Object.keys(TY).sort(function(x,y){return TY[y]-TY[x]}),tm=tk.length?TY[tk[0]]:1,ts=tk.reduce(function(s,k){return s+TY[k]},0);
  h+='<div class="lrg"><div class="lrc"><h3>Чем занят цех · часы по видам работ</h3>'+(tk.length?tk.map(function(k){return '<div class="lhb"><span>'+esc(TN[k]||'Без вида работ')+'</span><div class="tr"><i style="width:'+Math.round(TY[k]*100/tm)+'%;background:var(--'+k+',var(--ac))"></i></div><b>'+ldH(TY[k])+' · '+Math.round(TY[k]*100/ts)+'%</b></div>'}).join(''):'<div class="sub" style="margin:0">Записей на этой неделе нет</div>')+'</div>';
  var dmax=Math.max.apply(null,dayT.map(function(x){return x.n}).concat([1]));
  h+='<div class="lrc"><h3>Записей по дням</h3>'+days.map(function(D,j){var x=parseIso(D);return '<div class="lhb"><span>'+DN[x.getDay()]+' '+x.getDate()+(D===t?' · сегодня':'')+'</span><div class="tr"><i style="width:'+Math.round(dayT[j].n*100/dmax)+'%;background:var(--ac)"></i></div><b>'+dayT[j].n+'</b></div>'}).join('')+'</div></div>';
  document.getElementById('load').innerHTML=h}
document.getElementById('load').addEventListener('click',function(e){var t=e.target.closest('[data-ld]');if(!t)return;closeLoad();goto(t.dataset.ld,true)});
function collapseMenuSections(){closeU();if(msOpen&&SP!=='ms'){msOpen=false;applyMsBox()}if(ldOpen){ldOpen=false;applyLdBox()}if(ghOpen){ghOpen=false;document.getElementById('ghBox').style.display='none';var gt=document.getElementById('gToggle');gt.textContent='Синхронизация GitHub ▸';gt.setAttribute('aria-expanded',false)}}
document.getElementById('menu').addEventListener('mousedown',function(e){var t=e.target;
  if(t.closest('#ghBox')||t.closest('#ldBox')||t.closest('#msBox')||t.closest('#uBox')||t.closest('button,input,select,textarea,a,label'))return;
  if(ghOpen||uOpen||ldOpen||msOpen){var a=anchor(),t0=a?a.getBoundingClientRect().top:0;collapseMenuSections();fitMenu();if(a)scrollBy(0,a.getBoundingClientRect().top-t0)}});

/* ---------- скрываемое меню в закреплённом заголовке ---------- */
var menuOpen=false;try{localStorage.removeItem('zap-menu')}catch(e){}
function fitMenu(){var m=document.getElementById('menu'),h=document.getElementById('hdr');if(m.style.display==='none')return;m.style.maxHeight='none';m.style.maxHeight=Math.max(160,innerHeight-(h.offsetHeight-m.offsetHeight)-24)+'px'}
addEventListener('resize',fitMenu);
/* отступ справа под ползунок меню — только когда меню прокручивается */
(function(){var m=document.getElementById('menu');function ov(){var o=m.scrollHeight>m.clientHeight+1;if(m.classList.contains('ov')!==o)m.classList.toggle('ov',o)}
if(window.ResizeObserver){var ro=new ResizeObserver(ov);ro.observe(m);for(var i=0;i<m.children.length;i++)ro.observe(m.children[i])}addEventListener('resize',ov)})();
function applyMenu(){var b=document.getElementById('menuB');if(!menuOpen){closeU();if(ldOpen){ldOpen=false;applyLdBox()}if(msOpen&&SP!=='ms'){msOpen=false;applyMsBox()}if(ghOpen){ghOpen=false;var gb=document.getElementById('ghBox');gb.style.display='none';var gt=document.getElementById('gToggle');gt.textContent='Синхронизация GitHub ▸';gt.setAttribute('aria-expanded',false)}}document.getElementById('menu').style.display=menuOpen?'':'none';fitMenu();b.textContent='☰ Меню '+(menuOpen?'▾':'▸');b.setAttribute('aria-expanded',menuOpen)}
function setMenu(open){if(menuOpen===open)return;var a=anchor(),t0=a?a.getBoundingClientRect().top:0;menuOpen=open;applyMenu();if(a)scrollBy(0,a.getBoundingClientRect().top-t0)}
document.getElementById('menuB').onclick=function(){setMenu(!menuOpen)};
/* клик по таблице, кнопкам сверху или любому месту вне меню закрывает его */
document.addEventListener('mousedown',function(e){if(!menuOpen)return;var t=e.target;if(t.closest('#menu')||t.closest('#menuB')||t.closest('dialog')||t.closest('#pwM'))return;setMenu(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menuOpen&&!dlg.open)setMenu(false)});
