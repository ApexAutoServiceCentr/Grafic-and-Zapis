/* Запись на сервис — шаблоны сообщений; обращения клиентов; перенос клиентов; день мастера; история изменений; одновременные правки.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */
/* ---------- сообщения клиенту по шаблонам (подтверждение и напоминание) ---------- */
var MSG_DEF={c:'{приветствие} Вы записаны на {дата} в {время}.\nЖдём Вас по адресу Восточный промрайон, 143. {сервис}.',
  r:'{приветствие} Напоминаем Вам о записи на {дата} в {время}.\nЖдём Вас по адресу Восточный промрайон, 143. {сервис}.'};
var MSG_N={c:'Подтверждение записи',r:'Напоминание о записи'};
var SVC_DEF={list:[{b:'Hyundai',n:'Сервис Hyundai Bayantau'},{b:'BYD',n:'Сервис BYD'},{b:'MG',n:'Сервис MG'},{b:'Geely Galaxy',n:'Сервис Geely Galaxy'}],other:'Сервис Apex Auto'};
var MSGK=['приветствие','дата','время','день','сервис','работы','машина','госномер','клиент'];
var msgT='c';
function msgTpl(t){var m=state.cfg.msg2||{};return m[t]||MSG_DEF[t]}
function svcCfg(){return state.cfg.svc||SVC_DEF}
function svcFor(brand){var c=svcCfg(),k=String(brand||'').toLowerCase().replace(/\s+/g,''),i;if(k)for(i=0;i<c.list.length;i++)if(c.list[i].b.toLowerCase().replace(/\s+/g,'')===k)return c.list[i].n;return c.other||SVC_DEF.other}
/* приветствие по времени отправки: утро 8–12, день 12–17, вечер 17–20, иначе «Здравствуйте!» */
function greet(d){var h=(d||new Date()).getHours();return h>=8&&h<12?'Доброе утро!':h>=12&&h<17?'Добрый день!':h>=17&&h<20?'Добрый вечер!':'Здравствуйте!'}
function msgFor(b,t,now){var d=b.date?parseIso(b.date):null,bm=splitCar(b),v={'приветствие':greet(now),'клиент':(b.client||'').trim(),'работы':b.type?tName(b):'','день':d?DNF[d.getDay()]:'','дата':d?pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+d.getFullYear():'','время':b.start!=null&&b.start!==''?fm(+b.start):'','машина':[bm.brand,bm.model].filter(Boolean).join(' '),'госномер':b.plate||'','сервис':svcFor(bm.brand)};
  return msgTpl(t||msgT).replace(/\{([^}]+)\}/g,function(m,k){k=k.trim().toLowerCase();return v[k]!==undefined?v[k]:m}).replace(/[ \t]{2,}/g,' ').replace(/ ([,.!?])/g,'$1')}
function msgCur(){return collect()}
function msgOk(t){var e=document.getElementById('fMsgOk');e.textContent=t;clearTimeout(msgOk.t);msgOk.t=setTimeout(function(){e.textContent=''},3500)}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){var a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy')}catch(x){}document.body.removeChild(a);return ok}}
document.querySelector('.mseg').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;msgT=b.dataset.mt;[].forEach.call(this.children,function(x){x.classList.toggle('on',x===b)})});
document.getElementById('fMsgC').onclick=async function(){var t=msgFor(msgCur());msgOk(await copyText(t)?MSG_N[msgT]+' скопировано — вставьте в WhatsApp':'Не удалось скопировать')};
/* WhatsApp Web. Сайт сам не может управлять чужой вкладкой WhatsApp (защита браузера), поэтому:
   есть расширение «Apex — WhatsApp в одной вкладке» → чат открывается в уже открытой вкладке без перезагрузки;
   расширения нет → как раньше, через новую вкладку. */
function waOpen(phone,text){var url='https://web.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(text);
  /* в программе для ПК ссылку перехватывает сама программа и открывает чат в своей панели WhatsApp */
  var dk=false;try{dk=!!(window.apexDesktop||parent.apexDesktop)}catch(e){}
  function old(){var w=window.open(url,'zapis-whatsapp');try{if(w)w.focus()}catch(e){}msgOk((dk?'Чат открыт в панели WhatsApp':'Чат открыт во вкладке WhatsApp Web')+' — после отправки отметьте «Клиент предупреждён»')}
  if(dk){old();return}
  if(document.documentElement.dataset.apexWa!=='1'){old();return}
  var id=Date.now()+''+Math.random(),done=false;
  function on(e){if(e.source!==window||!e.data||e.data.type!=='APEX_WA_RESULT'||e.data.id!==id)return;done=true;window.removeEventListener('message',on);
    if(e.data.ok)msgOk('Чат открыт в WhatsApp — после отправки отметьте «Клиент предупреждён»');else old()}
  window.addEventListener('message',on);window.postMessage({type:'APEX_WA_OPEN',id:id,phone:phone,text:text},'*');
  setTimeout(function(){if(!done){window.removeEventListener('message',on);old()}},2000)}
document.getElementById('fMsgW').onclick=function(){if(!feat('wa'))return;var d=msgCur(),ph=digits(d.phone||'');if(ph.length<10){msgOk('Сначала укажите телефон клиента');return}
  waOpen('7'+ph.slice(-10),msgFor(d))};
var msOpen=false,msTm=null;
function applyMsBox(){var t=document.getElementById('msToggle');document.getElementById('msBox').style.display=msOpen?'':'none';if(msOpen)renderMs();fitMenu()}
document.getElementById('msToggle').onclick=function(){spOpen('ms')};
function msSample(){return {type:'to',ton:'3',date:addDays(iso(new Date()),1),start:600,brand:'Hyundai',model:'Tucson',car:'Hyundai Tucson',plate:'111AAA02',client:'Сериков Арман'}}
function renderMs(){var sv=svcCfg(),h='<div class="sub" style="margin:0 0 4px">Тексты для кнопок «Скопировать» и «WhatsApp» в карточке записи. Слова в фигурных скобках заменяются данными записи. Нажмите на слово, чтобы вставить его туда, где стоит курсор: </div>';
  h+='<div class="mchips">'+MSGK.map(function(k){return '<button type="button" data-mk="'+k+'">{'+k+'}</button>'}).join('')+'</div>';
  h+='<div class="sub" style="margin:0 0 6px">{приветствие} — «Доброе утро!» с 8 до 12, «Добрый день!» с 12 до 17, «Добрый вечер!» с 17 до 20, в остальное время «Здравствуйте!» (по времени отправки). {дата} — в виде 16.11.2026. {сервис} — по марке машины, настраивается ниже.</div>';
  ['c','r'].forEach(function(t){h+='<div class="row" style="margin-top:8px"><b>'+MSG_N[t]+'</b></div><textarea class="msgT" data-mt="'+t+'" maxlength="1000">'+esc(msgTpl(t))+'</textarea><div class="sub" style="margin:4px 0 0">Как увидит клиент (запись Hyundai):</div><div class="mprev" data-mp="'+t+'"></div>'});
  h+='<div class="row" style="margin-top:12px"><b>Название сервиса для {сервис}</b></div>';
  sv.list.forEach(function(x,i){h+='<div class="svr"><input type="text" data-svb="'+i+'" value="'+esc(x.b)+'" aria-label="Марка" placeholder="Марка"><span>→</span><input type="text" data-svn="'+i+'" value="'+esc(x.n)+'" aria-label="Название" placeholder="Сервис …" style="max-width:260px"><button type="button" class="sm" data-svx="'+i+'" aria-label="Убрать">✕</button></div>'});
  h+='<div class="svr"><span style="min-width:200px">Остальные марки</span><span>→</span><input type="text" id="svO" value="'+esc(sv.other)+'" style="max-width:260px"></div><div class="row"><button type="button" id="svAdd">+ Марка</button><button type="button" id="msgR">Вернуть стандартные тексты</button><span class="sub" style="margin:0" id="msgSt"></span></div>';
  document.getElementById('msgS').innerHTML=h;msPrev()}
function msPrev(){var now=new Date();now.setHours(10,0,0,0);[].forEach.call(document.querySelectorAll('#msgS [data-mp]'),function(p){p.textContent=msgFor(msSample(),p.dataset.mp,now)})}
function msSaved(){var s2=document.getElementById('msgSt');if(s2)s2.textContent='Сохранено'}
function msSaveSoon(){clearTimeout(msTm);var s2=document.getElementById('msgSt');if(s2)s2.textContent='';msTm=setTimeout(function(){cfgTouch('шаблоны сообщений');msSaved()},700)}
function svcEdit(f){var c=JSON.parse(JSON.stringify(svcCfg()));f(c);state.cfg.svc=c}
var lastTA=null;
document.getElementById('msgS').addEventListener('focusin',function(e){if(e.target.classList.contains('msgT'))lastTA=e.target});
document.getElementById('msgS').addEventListener('input',function(e){var t=e.target;
  if(t.classList.contains('msgT')){var m=Object.assign({},state.cfg.msg2||{});m[t.dataset.mt]=t.value.trim()===MSG_DEF[t.dataset.mt]?'':t.value;state.cfg.msg2=m;msPrev();msSaveSoon();return}
  if(t.dataset.svb!==undefined){svcEdit(function(c){c.list[+t.dataset.svb].b=t.value.trim()});msPrev();msSaveSoon();return}
  if(t.dataset.svn!==undefined){svcEdit(function(c){c.list[+t.dataset.svn].n=t.value});msPrev();msSaveSoon();return}
  if(t.id==='svO'){svcEdit(function(c){c.other=t.value});msPrev();msSaveSoon()}});
document.getElementById('msgS').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
  if(b.dataset.mk){var ta=lastTA||document.querySelector('#msgS .msgT'),s0=ta.selectionStart,e0=ta.selectionEnd,ins='{'+b.dataset.mk+'}';ta.value=ta.value.slice(0,s0)+ins+ta.value.slice(e0);ta.focus();ta.selectionStart=ta.selectionEnd=s0+ins.length;ta.dispatchEvent(new Event('input',{bubbles:true}));return}
  if(b.dataset.svx!==undefined){svcEdit(function(c){c.list.splice(+b.dataset.svx,1)});cfgTouch('шаблоны сообщений');renderMs();msSaved();return}
  if(b.id==='svAdd'){svcEdit(function(c){c.list.push({b:'',n:'Сервис '})});renderMs();var ins2=document.querySelectorAll('#msgS [data-svb]');if(ins2.length)ins2[ins2.length-1].focus();return}
  if(b.id==='msgR'){state.cfg.msg2=null;state.cfg.svc=null;cfgTouch('шаблоны сообщений — сброшены');renderMs();msSaved()}});

/* ---------- обращения клиентов (вместо таблицы «Обзвон сервис») ---------- */
var OB_WAY=['Звонок','WhatsApp','Визит','Instagram','Почта','Другое'];
var OB_WHY=['ТО','Замена масла','Диагностика','Вопрос по сервису','Запчасти','Шиномонтаж','Ремонт','Гарантия','Другое'];
var OB_TY=(function(){var r=[];TYPES.forEach(function(t){r.push(t);if(t.k==='ak')r.push({k:'zc',n:'Запчасти'})});r.push({k:'dr',n:'Другое'});return r})();
var OB_RES={book:'Записан',cons:'Проконсультирован',other:'Другое'};
var obPending=null;
function obAll(){var r=[],k,o=state.o||{};for(k in o)if(!o[k].del)r.push(o[k]);return r}
function obOpen(o){return o.st!=='done'}
/* значок на переключателе разделов: все открытые обращения — столько же, сколько в «Открытых» во вкладке */
function obCount(){if(!(KEY&&me()))return 0;return obAll().filter(obOpen).length}
function obWorkers(){var us=state.users||{},r=[],k;for(k in us){var u=us[k];if(u.del)continue;if(u.role==='owner'||featRoles('obrWork').indexOf(u.role)>=0)r.push(u)}r.sort(function(a,b){return a.name.localeCompare(b.name,'ru')});return r}
function uName(id){var u=(state.users||{})[id];return u?u.name:''}
function obSave(o){o.u=now();state.o=state.o||{};state.o[o.id]=o;commit()}
/* общие действия: ими пользуются и окно в записи, и вкладка «Обращения» */
function obCreate(f){if(!(KEY&&me()&&feat('obrAdd')&&canWrite))return {e:'Нет прав создавать обращения'};var u=me(),cl=String(f.client||'').trim().slice(0,60),pr=String(f.phone||'').trim(),pd=digits(pr);
  if(!cl&&pd.length<10)return {e:'Укажите имя клиента или телефон'};if(pr&&pd.length<10)return {e:'Телефон: нужно 10 цифр после +7'};
  var n=0;obAll().forEach(function(o){if(o.n>n)n=o.n});var o={id:'o'+uid(),n:n+1,t:now(),by:u.name,byU:UID,way:OB_WAY.indexOf(f.way)>=0?f.way:'Звонок',why:String(f.why||'').trim().slice(0,60),wk:OB_TY.some(function(t){return t.k===f.wk})?f.wk:'',year:/^\d{4}$/.test(String(f.year||''))?String(f.year):'',resp:'',client:cl,phone:pd.length>=10?'+7 '+phFmt(pd.slice(-10)):'',brand:String(f.brand||'').slice(0,30),model:String(f.model||'').trim().slice(0,40),desc:String(f.desc||'').trim().slice(0,300),st:'new',tries:[]};
  obSave(o);return {id:o.id,n:o.n}}
function obCanAct(o){var u=me();return !!(o&&u&&feat('obrWork')&&canWrite&&obOpen(o)&&(o.resp===UID||!o.resp||u.role==='owner'))}
function obDo(id,k,c,lv,nr){var o=state.o&&state.o[id],u=me();if(!obCanAct(o))return 'Нет прав или обращение уже закрыто';o=JSON.parse(JSON.stringify(o));c=String(c||'').trim().slice(0,200);
  if(k==='take'){if(o.resp)return '';o.resp=UID;o.h=(o.h||[]).concat([{t:now(),n:u.name,a:'take'}]);obSave(o);return ''}
  if(k==='other'&&!c)return 'Напишите, что сделали';
  if(!o.resp)o.resp=UID;
  if(k==='wip'){o.st='wip';o.tries=(o.tries||[]).concat([{t:now(),n:u.name,k:'wip',c:c}])}
  else if(k==='later'){var v=lv||'60',at;if(nr)nr=true;if(v==='t10'){var d=new Date();d.setDate(d.getDate()+1);d.setHours(10,0,0,0);at=d.getTime()}else at=now()+(+v||60)*60000;o.st='later';o.later=at;o.tries=(o.tries||[]).concat([nr?{t:now(),n:u.name,k:'later',nr:true,at:at,c:c}:{t:now(),n:u.name,k:'later',at:at,c:c}])}
  else if(k==='cons'||k==='other'){o.st='done';o.res=k;o.ct=now();o.cb=UID;o.cbn=u.name;o.note=c}
  else return 'Неизвестное действие';
  obSave(o);return ''}
/* правка уже созданного обращения: разработчик — любое; остальные — открытое, которое сами создали или ведут (или свободное, если отрабатывают обращения) */
function obCanEdit(o){var u=me();if(!(o&&u&&canWrite&&!o.del&&feat('obrEdit')))return false;if(u.role==='owner')return true;return obOpen(o)&&(o.byU===UID||o.resp===UID||(feat('obrWork')&&!o.resp))}
var OB_EF=['way','client','phone','brand','model','year','why','desc'];
function obEdit(id,f){var o=state.o&&state.o[id],u=me();if(!obCanEdit(o))return 'Нет прав менять это обращение';o=JSON.parse(JSON.stringify(o));
  var nc=obNoCli(),np=nc,n={way:OB_WAY.indexOf(f.way)>=0?f.way:o.way,client:nc?o.client:String(f.client||'').trim().slice(0,60),brand:String(f.brand||'').slice(0,30),model:String(f.model||'').trim().slice(0,40),year:/^\d{4}$/.test(String(f.year||''))?String(f.year):'',desc:String(f.desc||'').trim().slice(0,300)};
  if(np)n.phone=o.phone;else{var pr=String(f.phone||'').trim(),pd=digits(pr);if(pr&&pd.length<10)return 'Телефон: нужно 10 цифр после +7';n.phone=pd.length>=10?'+7 '+phFmt(pd.slice(-10)):''}
  var ty=OB_TY.filter(function(t){return t.k===f.wk})[0];if(ty){n.wk=ty.k;n.why=ty.n}else if(f.wk===''&&o.wk){n.wk='';n.why=''}else{n.wk=o.wk||'';n.why=o.why||''}
  if(!n.client&&!n.phone)return 'Укажите имя клиента или телефон';
  var ch={};OB_EF.forEach(function(k){var x=o[k]==null?'':String(o[k]),y=n[k]==null?'':String(n[k]);if(x!==y)ch[k]=[x,y]});
  if(!Object.keys(ch).length)return '';
  for(var k in n)o[k]=n[k];o.h=(o.h||[]).concat([{t:now(),n:u.name,a:'e',ch:ch}]);obSave(o);return ''}
function obDel(id){var u=me(),o=state.o&&state.o[id];if(!u||u.role!=='owner'||!canWrite)return 'Удалять может только разработчик';if(!o)return '';if(!o.del)jr('odel',bkTxtO(o));o=JSON.parse(JSON.stringify(o));o.del=true;obSave(o);return ''}
function obShell(k){try{if(window.parent!==window&&parent.showTab&&parent.document.getElementById('fo')){parent.showTab(k);return true}}catch(e){}return false}
/* «Записать» из обращения: переходим в таблицу записи, внизу — плашка с клиентом; карточка открывается, когда выберут время */
function obBook(id){var o=state.o&&state.o[id];if(!obCanAct(o)||!can('edit'))return 'Нет прав записывать';  obPending=o.id;obBanUpd();obShell('zapis');return ''}
function obFill(o){var bm={brand:o.brand==='Другое'?'':o.brand,model:o.model};
  sv('fClient',o.client||'');if(o.phone)setPhone(o.phone);sv('fBrand',bm.brand||'');sv('fModel',bm.model||'');fillModels();var tyOk=TYPES.some(function(x){return x.k===o.wk});if(tyOk){setType(o.wk);tonClose()}if(o.year)sv('fYear',o.year);sv('fDesc',tyOk?(o.desc||''):[o.why,o.desc].filter(Boolean).join(': '));if(o.way==='WhatsApp'||o.way==='Instagram')setSrc('online');else if(o.way==='Визит')setSrc('visit');else setSrc('call')}
function obBanUpd(){var el=document.getElementById('obBan'),o=obPending&&state.o&&state.o[obPending];if(o&&(o.del||o.st==='done'||!(KEY&&me()))){obPending=null;o=null}
  if(!o){el.hidden=true;return}var car=[o.brand,o.model,o.year].filter(Boolean).join(' ');
  document.getElementById('obBanT').innerHTML='<b>Запись по обращению № '+(o.n||'')+'</b>'+esc([noCli()?'':o.client,noCli()?'':o.phone,car,o.why].filter(Boolean).map(function(x){return ' · '+x}).join(''))+'<span class="obh"> — дважды нажмите на свободное время, данные клиента подставятся сами</span>';el.hidden=false}
apexOn(obBanUpd);
var _openForm=openForm;openForm=function(b,pre,force){if(_openForm(b,pre,force)===false)return;if(!b&&obPending&&state.o&&state.o[obPending]&&state.o[obPending].st!=='done'&&canWrite&&can('edit'))obFill(state.o[obPending])};
function obSig(){var o=state.o||{},k,n=0,m=0;for(k in o){n++;if(o[k].u>m)m=o[k].u}var u=me();return [n,m,u?u.id+u.role:'',feat('obrAdd'),feat('obrWork'),feat('obrView'),feat('obrRep'),feat('obrEdit'),feat('tabO'),canWrite,can('edit'),noCli(),Object.keys(state.users||{}).length].join('|')}
document.getElementById('obBanX').onclick=function(){obPending=null;obBanUpd()};
/* ---------- перенести клиентов ---------- */
function pkWhy(b){var p=state.cfg.posts[postIdx(b.post)];if(!p)return 'пост удалён';var a=postAvail(p,b.date);
  if(a.free)return '';if(!a.open)return a.why;if(b.start+b.len>a.end)return a.short?'Сокращённый день: мастер до '+fm(a.end):'После '+fm(a.end)+' никто не дежурит';return ''}
function pkList(){var t=iso(new Date()),r=[],k,b,w;if(!G.ok)return r;for(k in state.b){b=state.b[k];if(!live(b)||b.date<t||st(b)!=='zap')continue;w=pkWhy(b);if(w)r.push({b:b,why:w})}
  r.sort(function(x,y){return x.b.date<y.b.date?-1:x.b.date>y.b.date?1:x.b.start-y.b.start||postIdx(x.b.post)-postIdx(y.b.post)});return r}
var pkOpen=null,pkS=[];
function pkFree(b,date,post,start){var c=Object.assign({},b,{date:date,post:post,start:start});return !check(c,b.id)}
function pkSuggest(b){var r=[],seen={},P=state.cfg.posts,kind=(P[postIdx(b.post)]||{}).kind,S=slots(),i,j,d,t=iso(new Date()),nowM=new Date().getHours()*60+new Date().getMinutes();
  function add(date,post,start){var q=date+'|'+post+'|'+start;if(seen[q]||r.length>=3)return;if(date===t&&start<nowM)return;if(date===b.date&&post===b.post&&start===b.start)return;if(pkFree(b,date,post,start)){seen[q]=1;r.push({date:date,post:post,start:start})}}
  var same=P.filter(function(p){return p.kind===kind&&p.id!==b.post}),other=P.filter(function(p){return p.kind!==kind&&p.id!==b.post});
  same.forEach(function(p){add(b.date,p.id,b.start)});
  var near=S.slice().sort(function(x,y){return Math.abs(x-b.start)-Math.abs(y-b.start)});
  for(i=0;i<near.length&&r.length<3;i++)same.forEach(function(p){add(b.date,p.id,near[i])});
  for(d=1;d<=14&&r.length<3;d++){var dt=addDays(b.date,d);add(dt,b.post,b.start);for(j=0;j<near.length&&r.length<3;j++)add(dt,b.post,near[j]);same.forEach(function(p){add(dt,p.id,b.start)})}
  other.forEach(function(p){add(b.date,p.id,b.start)});
  return r}
function openPK(){pkOpen=null;renderPK();var d=document.getElementById('pkDlg');if(!d.open)d.showModal()}
function renderPK(){var L=pkList(),h='<div class="mh"><div style="flex:1;font-weight:700;font-size:16px">Перенести клиентов · '+L.length+'</div><button type="button" id="pkX" aria-label="Закрыть">✕</button></div>';
  h+='<div class="sub" style="margin:4px 0 6px">Записи с сегодняшнего дня, у которых мастер поста не на смене, а подменить некому.</div>';
  if(!L.length)h+='<div class="sub" style="margin:14px 0">Всё в порядке: переносить никого не нужно.</div>';
  var last='';L.forEach(function(o){var b=o.b,bm=splitCar(b),dd=parseIso(b.date);
    if(b.date!==last){last=b.date;h+='<div class="pday">'+DN[dd.getDay()]+', '+dd.getDate()+' '+MN[dd.getMonth()]+'</div>'}
    var ph=digits(b.phone||'');
    h+='<div class="mi cl" data-pid="'+b.id+'"><div><div class="t">'+fm(b.start)+'–'+fm(b.start+b.len)+'</div><div class="m">'+esc(postName(b.post))+'</div></div><div><div>'+esc([tName(b),[bm.brand,bm.model].filter(Boolean).join(' '),b.plate].filter(Boolean).join(' · '))+'</div><div class="m">'+esc([b.client,b.phone].filter(Boolean).join(' · ')||'—')+'</div><div class="why">'+esc(o.why)+'</div></div><div class="pact"><button type="button" data-pmv="'+b.id+'">Перенести</button>'+(ph.length>=10?'<a href="tel:+7'+ph.slice(-10)+'" aria-label="Позвонить" title="Позвонить">📞</a>':'')+'</div>';
    if(pkOpen===b.id){h+='<div class="sugg">'+(pkS.length?'<div class="sub">Свободные варианты:</div>'+pkS.map(function(x,i){var x2=parseIso(x.date);return '<button type="button" class="pri" data-pgo="'+i+'">'+esc(postName(x.post))+' · '+x2.getDate()+' '+MN[x2.getMonth()].slice(0,3)+' · '+fm(x.start)+'</button>'}).join(''):'<div class="sub">Свободного времени в ближайшие две недели не нашлось.</div>')+'<button type="button" data-pman="'+b.id+'">Выбрать вручную</button></div>'}
    h+='</div>'});
  document.getElementById('pkBody').innerHTML=h}
function pkMove(b,x){if(!(canWrite&&KEY&&can('edit')))return;var u=me(),d=Object.assign({},b,{date:x.date,post:x.post,start:x.start});delete d.wn;delete d.wnb;
  var ch=hDiff(b,d);d.u=now();d.ub=u.name;d.ui=UID;d.h=(b.h||[]).concat([{t:d.u,u:UID,n:u.name,a:'e',ch:ch}]).slice(-60);state.b[b.id]=d;pkOpen=null;commit()}
document.getElementById('pkBody').addEventListener('click',function(e){var t=e.target.closest('button,a,.mi');if(!t)return;var dlg=document.getElementById('pkDlg');
  if(t.tagName==='A')return;
  if(t.id==='pkX'){dlg.close();return}
  if(t.dataset.pmv){var b=state.b[t.dataset.pmv];if(pkOpen===b.id){pkOpen=null}else{pkOpen=b.id;pkS=pkSuggest(b)}renderPK();return}
  if(t.dataset.pgo!==undefined){var b2=state.b[pkOpen],x=pkS[+t.dataset.pgo];if(b2&&x&&pkFree(b2,x.date,x.post,x.start))pkMove(b2,x);renderPK();return}
  if(t.dataset.pman){var b3=state.b[t.dataset.pman];dlg.close();if(b3){goto(b3.date,true);openForm(b3)}return}
  if(t.dataset.pid&&!e.target.closest('.sugg')){var b4=state.b[t.dataset.pid];if(b4){dlg.close();openForm(b4)}}});
document.getElementById('pkDlg').addEventListener('click',function(e){if(e.target===this)this.close()});
/* ---------- день мастера ---------- */
var mdEmp=null,mdDate=null,MDL=['В','Р','Д','ОБ','ОТ','К','Б','БС'];
function mdWorks(v,w,day){return v===1||v===2||(v===3&&gBase(w,day)!==0)}
function mdShift(w,day){var v=gVal(w,day),M=MD(),cd=cDay(day);
  if(cd&&cd.t==='closed')return{c:'x',t:'Сервис закрыт'+(cd.n?': '+cd.n:''),v:0,on:false};
  if(!mdWorks(v,w,day))return{c:v===0?'':'x',t:v===0?'Выходной':(GL[v]||'не на смене').replace(/^./,function(x){return x.toUpperCase()}),v:v,on:false};
  var end=v===2?M.duty:M.day;if(cd&&cd.t==='short'&&cd.end)end=Math.min(end,cd.end);
  return{c:v===2?'d':'w',t:(v===2?'Дежурство ':v===3?'Обучение на месте ':'Рабочий день ')+fm(M.open)+'–'+fm(end)+(cd&&cd.t==='short'?' (сокращённый день)':''),v:v,on:true,end:end}}
function mdPosts(id){return state.cfg.posts.filter(function(p){return (p.emp||[]).indexOf(id)>=0})}
function mdList(id,date){var ps=mdPosts(id).map(function(p){return p.id});return dayList(date).filter(function(b){return ps.indexOf(b.post)>=0})}
function openMD(id,date){if(!feat('mday'))return;var w=G.w.filter(function(x){return x.id===id})[0];if(!w)return;mdEmp=id;mdDate=date||iso(new Date());renderMD();var d=document.getElementById('mdDlg');if(!d.open)d.showModal()}
function renderMD(){
  var w=G.w.filter(function(x){return x.id===mdEmp})[0];if(!w)return;var D=mdDate,day=dnum(D),dd=parseIso(D),u=me(),mech=u&&u.role==='mech',canPrint=feat('print');
  var ps=mdPosts(w.id),sh=mdShift(w,day),list=mdList(w.id,D),M=MD();
  var mates=[];ps.forEach(function(p){(p.emp||[]).forEach(function(oid){if(oid===w.id)return;var o=G.w.filter(function(x){return x.id===oid})[0];if(o)mates.push({n:o.name,s:mdShift(o,day)})})});
  var mateOn=mates.some(function(m){return m.s.on});
  var ini=w.name.split(/\s+/).map(function(x){return x.charAt(0)}).join('').slice(0,2).toUpperCase();
  var h='<div class="mh"><div class="av">'+esc(ini)+'</div><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px">'+esc(w.name)+'</div><div class="sub" style="margin:0">'+(w.dept==='el'?'Электрик':'Механик')+(ps.length?' · '+esc(ps.map(function(p){return p.name}).join(', ')):' · пост не назначен')+'</div></div><button type="button" id="mdX" aria-label="Закрыть">✕</button></div>';
  h+='<div class="nav"><button type="button" id="mdP" aria-label="Предыдущий день">‹</button><b>'+DN[dd.getDay()]+', '+dd.getDate()+' '+MN[dd.getMonth()]+' '+dd.getFullYear()+'</b><button type="button" id="mdN" aria-label="Следующий день">›</button><span class="shf '+sh.c+'">'+esc(sh.t)+'</span></div>';
  var br=CF().brk;h+='<div class="sub" style="margin:0 0 4px">'+(mates.length?'Напарник на посту: '+mates.map(function(m){return esc(m.n)+' — '+esc(m.s.t.toLowerCase())}).join(', ')+' · ':'')+(br.length?'Обед '+fm(br[0])+'–'+fm(br[br.length-1]+30):'')+'</div>';
  if(list.length&&!sh.on)h+='<div class="note'+(mateOn?'':' bad')+'">'+(mateOn?'Мастер не на смене — клиентов поста в этот день ведёт напарник.':'Мастер не на смене, а напарника нет — этих клиентов нужно перенести.')+'</div>';
  var busy=0,warnN=0;list.forEach(function(b){if(st(b)!=='nos')busy+=b.len;if(st(b)==='zap'&&!b.wn)warnN++});
  var wh=sh.on?Math.max(0,sh.end-M.open-(br.length?br.length*30:0)):0;
  h+='<div class="sum"><span>Клиентов: '+list.length+'</span>'+(sh.on?'<span>Занято '+(busy?fdur(busy):'0 ч')+' из '+fdur(wh)+'</span>':'')+(warnN?'<span>Не предупреждены: '+warnN+'</span>':'')+'</div>';
  if(!list.length)h+='<div class="sub" style="margin:10px 0">На этот день клиентов нет.</div>';
  var edit=canWrite&&KEY&&can('edit');
  list.forEach(function(b){var bm=splitCar(b),car=[bm.brand,bm.model,b.year].filter(Boolean).join(' '),s=st(b);
    h+='<div class="mi'+(mech?'':' cl')+'" data-bid="'+b.id+'"><div><div class="t">'+fm(b.start)+'–'+fm(b.start+b.len)+'</div><div class="m">'+esc(tName(b))+'</div></div><div>'+(mech?'':'<div>'+esc([b.client,b.phone].filter(Boolean).join(' · ')||'—')+'</div>')+'<div class="m">'+esc([car,b.plate,b.km?fkm(b.km):''].filter(Boolean).join(' · ')||'—')+'</div>'+(b.desc?'<div class="m" style="font-style:italic">'+esc(b.desc)+'</div>':'')+'</div><span class="stt '+s+'">'+SN[s]+(b.wn?' ✓':'')+'</span></div>'});
  h+='<div class="sub" style="margin:12px 0 0">Неделя вперёд: смена и число клиентов</div><div class="wk">';
  for(var i=0;i<7;i++){var di=addDays(D,i),dn=dnum(di),s2=mdShift(w,dn),n2=mdList(w.id,di).filter(function(b){return st(b)!=='nos'}).length,cov=s2.on||mates.length&&ps.some(function(p){return (p.emp||[]).some(function(oid){if(oid===w.id)return false;var o=G.w.filter(function(x){return x.id===oid})[0];return o&&mdShift(o,dn).on})}),x=parseIso(di);
    h+='<button type="button" data-mdd="'+di+'" class="'+(i===0?'on ':'')+(n2&&!cov?'bad':'')+'"><b>'+DN[x.getDay()]+' '+x.getDate()+'</b><br>'+MDL[s2.v]+(n2?' · '+n2:'')+'</button>'}
  h+='</div><div class="row" style="justify-content:flex-end;margin-top:12px;gap:8px;display:flex;flex-wrap:wrap">'+(canPrint?'<button type="button" id="mdPr">Распечатать день</button>':'')+'<button type="button" id="mdGo">Открыть в записи</button></div>';
  document.getElementById('mdBody').innerHTML=h}
document.getElementById('mdBody').addEventListener('click',function(e){var t=e.target.closest('button,.mi');if(!t)return;var dlg=document.getElementById('mdDlg');
  if(t.id==='mdX'){dlg.close();return}
  if(t.id==='mdP'||t.id==='mdN'){mdDate=addDays(mdDate,t.id==='mdP'?-1:1);renderMD();return}
  if(t.dataset.mdd){mdDate=t.dataset.mdd;renderMD();return}
  if(t.id==='mdGo'){dlg.close();goto(mdDate,true);return}
  if(t.id==='mdPr'){printMD();return}
  if(t.dataset.bid&&t.classList.contains('cl')){var b=state.b[t.dataset.bid];if(b){dlg.close();openForm(b)}}});
document.getElementById('mdDlg').addEventListener('click',function(e){if(e.target===this)this.close()});
function printMD(){var w=G.w.filter(function(x){return x.id===mdEmp})[0];if(!w)return;var D=mdDate,dd=parseIso(D),sh=mdShift(w,dnum(D)),ps=mdPosts(w.id),list=mdList(w.id,D);
  var h='<h1>'+esc(w.name)+(ps.length?' · '+esc(ps.map(function(p){return p.name}).join(', ')):'')+'</h1><div>'+DNF[dd.getDay()]+', '+dd.getDate()+' '+MN[dd.getMonth()]+' '+dd.getFullYear()+' · '+esc(sh.t)+'</div>';
  h+='<table><tr><th>Время</th><th>Вид работ</th><th>Машина</th><th>Комментарий</th><th class="chk">Сделано</th></tr>'+(list.length?list.map(function(b){var bm=splitCar(b);return '<tr><td>'+fm(b.start)+'–'+fm(b.start+b.len)+'</td><td>'+esc(tName(b))+'</td><td>'+esc([bm.brand,bm.model,b.year].filter(Boolean).join(' '))+'<br>'+esc(b.plate||'')+(b.km?' · '+fkm(b.km):'')+'</td><td>'+esc(b.desc||'')+'</td><td></td></tr>'}).join(''):'<tr><td colspan="5">Клиентов нет</td></tr>')+'</table>';
  var pa=document.getElementById('printArea');pa.innerHTML=h;document.getElementById('mdDlg').close();setTimeout(function(){window.print()},50)}
/* ---------- история изменений карточки ---------- */
var HF=[['date','Дата'],['start','Время приезда'],['post','Пост'],['len','Длительность'],['type','Вид работ'],['ton','Номер ТО'],['src','Откуда клиент'],['client','Клиент'],['phone','Телефон'],['brand','Марка'],['model','Модель'],['year','Год выпуска'],['plate','Госномер'],['km','Пробег'],['desc','Комментарий'],['status','Статус'],['wn','Клиент предупреждён']];
/* ---------- одновременные правки одной записи ----------
   Каждая правка пишет в историю записи (h), какие поля изменила (ch). Две версии записи, у каждой из которых есть правки,
   которых нет у другой, правили одновременно (на разных устройствах, пока они не обменялись данными).
   Разные поля объединяются: из более ранней правки берутся поля, которые более поздняя не трогала (в истории — «объединил(а)»).
   Одно и то же поле: остаётся значение более поздней правки, а сотрудник на этом устройстве видит предупреждение. */
var CFQ=[],fBase=null;
var HFX={wn:['wn','wnb'],brand:['brand','car'],model:['model','car']};
function fCopy(dst,src,k){(HFX[k]||[k]).forEach(function(f){if(src[f]==null)delete dst[f];else dst[f]=src[f]})}
function hName(k){var f=HF.filter(function(x){return x[0]===k})[0];return f?f[1]:k}
function hKey(e){return e.t+'|'+e.u+'|'+e.a}
function cfMerge(L,R){var out=[],k;for(k in R.b){var x=L.b[k],y=R.b[k];if(!x||!y||x.u===y.u||(x.del&&y.del))continue;
    var hx={},hy={};(x.h||[]).forEach(function(e){hx[hKey(e)]=1});(y.h||[]).forEach(function(e){hy[hKey(e)]=1});
    var mine=(x.h||[]).filter(function(e){return !hy[hKey(e)]}),theirs=(y.h||[]).filter(function(e){return !hx[hKey(e)]}),who=y.ub||(theirs.length?theirs[theirs.length-1].n:'')||'другой сотрудник';
    /* удалённая запись хранит время последней правки, которую видел удаливший (ht): более поздние правки он не видел */
    if(y.del&&!x.del){if(y.ht!=null&&(x.h||[]).some(function(e){return e.t>y.ht}))out.push({k:(y.u||0)>(x.u||0)?'del':'kept',b:x,n:who});continue}
    if(x.del&&!y.del){if((y.u||0)>(x.u||0)&&x.ui===UID)out.push({k:'undel',b:y,n:who});continue}
    if(!mine.length||!theirs.length)continue;
    var yW=(y.u||0)>(x.u||0),w=yW?y:x,l=yW?x:y;
    if(mine.concat(theirs).some(function(e){return (e.a!=='e'&&e.a!=='m')||!e.ch})){out.push({k:'lost',b:w,n:who,mine:!yW});continue}
    var fm={},ft={},f;mine.forEach(function(e){for(f in e.ch)fm[f]=1});theirs.forEach(function(e){for(f in e.ch)ft[f]=1});
    var wf=yW?ft:fm,lf=yW?fm:ft,r=JSON.parse(JSON.stringify(w)),d=hDiff(x,y),ov=[],took={};
    for(f in lf){if(wf[f]){if(d[f])ov.push(f)}else if(d[f]){fCopy(r,l,f);took[f]=[hVal0(w,f),hVal0(l,f)]}}
    if(took.brand||took.model)r.car=[r.brand,r.model].filter(Boolean).join(' ');
    var tm=Math.max(now(),(x.u||0)+1,(y.u||0)+1),u=me();r.u=tm;r.ub=u.name;r.ui=UID;
    r.h=mergeH(x.h,y.h).concat([{t:tm,u:UID,n:u.name,a:'m',ch:took}]).slice(-60);L.b[k]=r;
    if(ov.length)out.push({k:'ov',b:r,n:who,f:ov,mine:!yW,x:x,y:y})}
  return out}
function hVal0(b,k){return k==='status'?st(b):(b[k]==null?'':b[k])}
function cfLine(c){var t='«'+bkTxtB(c.b)+'»';
  if(c.k==='del')return t+': запись удалил(а) '+c.n+', пока ваши правки к ней ещё не были отправлены. Ваши правки не сохранились.';
  if(c.k==='kept')return t+': '+c.n+' удалил(а) запись, не видя ваших правок, но ваша правка позже — запись осталась. Если она не нужна, удалите её.';
  if(c.k==='undel')return t+': вы удалили запись, но '+c.n+' тем временем её изменил(а) — запись осталась. Если она не нужна, удалите её ещё раз.';
  if(c.k==='lost')return t+': запись одновременно изменили вы и '+c.n+'. Сохранена версия, изменённая позже, — '+(c.mine?'ваша; изменения '+c.n+' не сохранились.':c.n+'; ваши изменения не сохранились.');
  return t+': вы и '+c.n+' одновременно изменили '+c.f.map(function(f){return '«'+hName(f)+'» (у вас — '+hVal(f,hVal0(c.x,f))+'; '+c.n+' — '+hVal(f,hVal0(c.y,f))+')'}).join(', ')+'. Сохранено '+(c.mine?'ваше значение':'значение, которое ввёл(а) '+c.n)+', — эта правка позже. Остальные изменения объединены.'}
/* предупреждение показываем, когда сотрудник ничего не вводит и окна не открыты */
function cfShow(){if(!CFQ.length||!appVisible()||(window.apexBusy&&apexBusy())){if(CFQ.length)setTimeout(cfShow,3000);return}
  var q=CFQ;CFQ=[];pwDialog(q.length>1?'Одновременные правки записей':'Одновременная правка записи',{info:true,body:q.map(cfLine).join('\n\n'),okT:'Понятно'})}
/* открытая в форме запись изменилась на другом устройстве — пишем об этом прямо в форме */
function cfFormNote(){var el=document.getElementById('fCf');if(!el)return;var c=dlg.open&&edId&&fBase&&state.b[edId];
  if(!c||c.u===fBase.u){el.hidden=true;return}
  var who=c.ub||'другой сотрудник',ch=c.del?null:hDiff(fBase,c),ks=ch?Object.keys(ch):[];
  el.textContent=c.del?'Эту запись только что удалил(а) '+who+'. Если сохранить, запись вернётся с вашими правками.'
    :'Эту запись только что изменил(а) '+who+(ks.length?': '+ks.map(hName).join(', '):'')+'. При сохранении ваши правки объединятся с этими изменениями'+(ks.length?'; если вы меняли то же самое — приложение спросит, чьё оставить.':'.');
  el.hidden=false}
/* сохранение формы, когда запись изменили или удалили, пока она была открыта */
async function cfForm(d,cur0){var who=cur0.ub||'другой сотрудник',r;
  if(document.getElementById('fWarn').checked){d.wn=fBase.wn||now();d.wnb=fBase.wn?(fBase.wnb||''):me().name}
  if(cur0.del){r=await pwDialog('Запись удалил(а) '+who,{info:true,ask:true,esc:'esc',body:'Пока вы правили запись, её удалили. Сохранить вашу версию? Запись вернётся.',okT:'Сохранить мою',noT:'Не сохранять'});
    if(r==='esc')return;if(!r){fBase=null;fClose();return}
    state.b[edId]=JSON.parse(JSON.stringify(fBase));fBase=null;fCommit(d,true);return}
  var th=hDiff(fBase,cur0),my=hDiff(fBase,d),ov=Object.keys(th).filter(function(k){return my[k]&&String(th[k][1])!==String(my[k][1])}),k;
  for(k in th)if(!my[k])fCopy(d,cur0,k);
  if(ov.length){r=await pwDialog(who+' тоже изменил(а) эту запись',{info:true,ask:true,esc:'esc',okT:'Оставить мои',noT:'Оставить: '+who,
      body:'Пока вы правили запись, '+who+' изменил(а) то же самое:\n'+ov.map(function(k){return '• '+hName(k)+': у вас — '+hVal(k,my[k][1])+'; '+who+' — '+hVal(k,th[k][1])}).join('\n')+'\n\nОстальные изменения объединятся. Какие значения оставить?'});
    if(r==='esc')return;if(!r)ov.forEach(function(k){fCopy(d,cur0,k)})}
  d.car=[d.brand,d.model].filter(Boolean).join(' ');
  var err=check(d,edId);if(err){document.getElementById('fErr').textContent=err+' (после объединения с правками '+who+')';fBase=JSON.parse(JSON.stringify(cur0));return}
  fBase=null;fCommit(d,true)}
function hDiff(a,b){var r={};HF.forEach(function(f){var k=f[0],x=a[k]==null?'':a[k],y=b[k]==null?'':b[k];if(k==='status'){x=st(a);y=st(b)}if(k==='wn'){x=a.wn?1:'';y=b.wn?1:''}if(String(x)!==String(y))r[k]=[x,y]});return r}
function hDur(m){m=+m||0;var h=Math.floor(m/60),mm=m%60;return (h?h+' ч':'')+(h&&mm?' ':'')+(mm?mm+' мин':'')||'—'}
function hVal(k,v){if(k==='wn')return v?'да':'нет';if(v===''||v==null)return '—';
  if(k==='date')return fshort(v);if(k==='start')return fm(+v);if(k==='post')return postName(v);if(k==='len')return hDur(v);
  if(k==='type'){var t=TYPES.filter(function(x){return x.k===v})[0];return t?t.n:v}if(k==='ton')return 'ТО-'+v;
  if((k==='client'||k==='phone')&&noCli())return '•••';if(k==='src')return SRC[v]||v;if(k==='status')return SN[v]||v;if(k==='phone'){var pd=digits(v);return pd.length>=10?'+7 '+phFmt(pd.slice(-10)):String(v)}if(k==='km')return fkm(v);
  if(k==='desc'&&String(v).length>60)return String(v).slice(0,60)+'…';return String(v)}
function hWhen(t){var d=new Date(t);return d.getDate()+' '+MN[d.getMonth()].slice(0,3)+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'')+', '+fm(d.getHours()*60+d.getMinutes())}
function hLine(e){var w='<span class="hw">'+hWhen(e.t)+' · '+esc(e.n||'—')+'</span> — ';
  if(e.a==='c')return w+'создал(а) запись';
  if(e.a==='m'&&!Object.keys(e.ch||{}).length)return w+'объединил(а) одновременные правки';
  if(e.a==='r')return w+'вернул(а) запись из резервной копии'+(e.d?' за '+esc(fshort(e.d)):'');
  var ch=e.ch||{},mv=['date','start','post'].filter(function(k){return ch[k]}),rest=Object.keys(ch).filter(function(k){return mv.indexOf(k)<0}),o=[];
  if(mv.length)o.push('<span class="hc">перенос: '+esc(mv.map(function(k){return hVal(k,ch[k][0])}).join(', '))+' → '+esc(mv.map(function(k){return hVal(k,ch[k][1])}).join(', '))+'</span>');
  rest.forEach(function(k){var f=HF.filter(function(x){return x[0]===k})[0];o.push('<span class="hc">'+esc(f?f[1]:k)+': <s>'+esc(hVal(k,ch[k][0]))+'</s> → '+esc(hVal(k,ch[k][1]))+'</span>')});
  return w+(e.a==='m'?'объединил(а) одновременные правки, взято у другого сотрудника:':o.length?'изменил(а):':'изменил(а) запись')+o.join('')}
function renderHist(b){var box=document.getElementById('fHist'),l=document.getElementById('fHistL'),sm=document.getElementById('fHistS');
  if(!b){box.hidden=true;return}box.hidden=false;box.open=false;
  var h=b.h||[];
  if(!h.length){sm.textContent='История изменений';l.innerHTML='<li>Запись создана до того, как появилась история изменений'+(b.by?' (записал(а): '+esc(b.by)+')':'')+'. Новые правки будут видны здесь.</li>';return}
  var n=h.filter(function(e){return e.a!=='c'}).length;
  sm.textContent='История изменений'+(n?' · правок: '+n:' · без правок');
  l.innerHTML=h.slice().reverse().map(function(e){return '<li>'+hLine(e)+'</li>'}).join('')}
document.getElementById('frm').addEventListener('submit',function(e){e.preventDefault()});

function cfgTouch(w){if(w!==false)jr('cfg',w||'настройки',30*60000);state.cfg.cu=now();commit()}
function futureOn(pid){var t=iso(new Date()),k,b;for(k in state.b){b=state.b[k];if(occupies(b)&&b.post===pid&&b.date>=t)return true}return false}
/* кнопка «показать пароль» у полей пароля */
var EYE='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    EYEX='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
/* поля паролей (кроме входа) — обычные текстовые с маской: так браузер не предлагает сохранённые пароли */
function pwEye(root){[].forEach.call((root||document).querySelectorAll('input[type=password],input.pwx'),function(inp){if(inp.parentNode.classList.contains('pww'))return;
  var w=document.createElement('span');w.className='pww';inp.parentNode.insertBefore(w,inp);w.appendChild(inp);if(inp.style.maxWidth){w.style.maxWidth=inp.style.maxWidth;inp.style.maxWidth=''}if(inp.style.display==='none'){w.style.display='none';inp.style.display=''}
  var b=document.createElement('button');b.type='button';b.className='eye';b.tabIndex=-1;b.innerHTML=EYE;b.setAttribute('aria-label','Показать пароль');b.title='Показать пароль';w.appendChild(b);
  b.addEventListener('mousedown',function(e){e.preventDefault()});
  b.addEventListener('click',function(){var sh;if(inp.classList.contains('pwx')){sh=!inp.classList.contains('pwshow');inp.classList.toggle('pwshow',sh)}else{sh=inp.type==='password';inp.type=sh?'text':'password'}b.innerHTML=sh?EYEX:EYE;b.setAttribute('aria-label',sh?'Скрыть пароль':'Показать пароль');b.title=sh?'Скрыть пароль':'Показать пароль';inp.focus()})})}
pwEye(document.getElementById('pwM'));
function pwDisp(el,v){var w=el.parentNode&&el.parentNode.classList.contains('pww')?el.parentNode:el;if(w!==el)el.style.display='';w.style.display=v}
function pwHide(el){if(el.classList.contains('pwx')&&el.classList.contains('pwshow')&&el.parentNode.classList.contains('pww')){el.classList.remove('pwshow');var b0=el.parentNode.querySelector('.eye');if(b0){b0.innerHTML=EYE;b0.title='Показать пароль'}return}if(el.type==='text'&&!el.classList.contains('pwx')&&el.parentNode.classList.contains('pww')){el.type='password';var b=el.parentNode.querySelector('.eye');if(b){b.innerHTML=EYE;b.title='Показать пароль'}}}
