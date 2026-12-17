/* Запись на сервис — роли и права; данные, их слияние и архив; шифрование; ключ данных на устройстве; GitHub и синхронизация; график смен; экран пароля.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */

var DN=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'],DNF=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
var MN=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
var TYPES=[{k:'to',n:'ТО'},{k:'rm',n:'Ремонт'},{k:'dg',n:'Диагностика'},{k:'gr',n:'Гарантия'},{k:'ak',n:'Акция'},{k:'eq',n:'Дополнительное оборудование'},{k:'sh',n:'Шиномонтаж'},{k:'ml',n:'Замена масла'}];
var TN={};TYPES.forEach(function(t){TN[t.k]=t.n});
/* обычная длительность работ, минуты: подставляется в новую запись при выборе вида работ (для ТО — по номеру).
   Протянули мышью по клеткам или выбрали длительность в поле — остаётся выбранная. Нет в списке (Диагностика, ТО без номера) — не меняем. */
var DUR={ml:60,ak:30,rm:120,gr:120,sh:90,eq:240,to:[30,60,60,60,90,120,60,60,60,90,120]};
function durOf(t,ton){if(t==='to')return ton===''||ton==null?0:DUR.to[+ton]||0;return DUR[t]||0}
var SRC={call:'Звонок',visit:'Визит',online:'Онлайн'},SRCI={"call": "<svg class=\"si\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2\"/></svg>", "visit": "<svg class=\"si\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 21h18\"/><path d=\"M3 7v1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1h-18l2 -4h14l2 4\"/><path d=\"M5 21v-10.15\"/><path d=\"M19 21v-10.15\"/><path d=\"M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4\"/></svg>", "online": "<svg class=\"si\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0\"/><path d=\"M3.6 9h16.8\"/><path d=\"M3.6 15h16.8\"/><path d=\"M11.5 3a17 17 0 0 0 0 18\"/><path d=\"M12.5 3a17 17 0 0 1 0 18\"/></svg>"};
var TS={to:'ТО',rm:'Ремонт',dg:'Диагностика',gr:'Гарантия',eq:'Доп. оборуд.',sh:'Шиномонтаж',ml:'Замена масла',ak:'Акция'};
var STS=[{k:'zap',n:'Записан'},{k:'done',n:'Готов'},{k:'nos',n:'Не приехал'}];
var SN={};STS.forEach(function(s){SN[s.k]=s.n});
/* ---------- роли и права ----------
   edit — создавать и менять записи (и ставить статусы), del — удалять записи,
   set — настройки (посты, часы) и «Сотрудники и график» в графике, graf — менять график смен, users — пользователи и пароли */
var ROLES={adm:{n:'Администратор сервиса',p:'edit del'},sc:{n:'Сервисный консультант',p:'edit del'},war:{n:'Гарантийный инженер',p:'edit'},mc:{n:'Мастер цеха',p:'edit del graf'},head:{n:'Руководитель сервиса',p:'edit del set graf'},dir:{n:'Директор',p:'edit del set graf'},mech:{n:'Механики',p:''},atz:{n:'Администратор торгового зала',p:''},ozch:{n:'Отдел запчастей',p:''},spk:{n:'СПК',p:''},owner:{n:'Разработчик (управляет пользователями)',p:'edit del stats set graf users'}};
var ROLE_ORDER=['adm','sc','war','mc','head','dir','ozch','spk','atz','mech','owner'];
var UID=null;
/* Функции, открытые пока только части ролей. Чтобы открыть функцию другим, добавьте их роли в список:
   adm, sc, war, mc, head, dir, mech, owner */
var FEAT={cnt:['owner'],wa:['owner'],tpl:['owner'],load:['owner'],mday:['owner'],print:['owner'],move:['owner'],obrAdd:['owner'],obrWork:['owner'],obrView:['owner'],obrRep:['owner'],zrep:['owner'],card:['owner'],rem:['owner'],ntf:['owner'],fb:['owner'],exp:ROLE_ORDER.slice(),tabG:ROLE_ORDER.filter(function(r){return r!=='atz'}),tabZ:ROLE_ORDER.filter(function(r){return r!=='atz'})};
/* какие вкладки видит роль: «Обращения» по умолчанию — у тех, кому открыта хоть одна функция обращений */
var TAB_L=[['tabG','График смен',''],['tabO','Обращения',''],['tabZ','Запись на сервис','']];
/* эти функции — тоже вкладки: в «Доступе к функциям» стоят в разделе «Вкладки», после «Записи на сервис» */
var TAB_F=['wa','rem','card'];
var FEAT_L=[['cnt','Счётчики в шапке','«Сегодня», «Завтра», «Послезавтра»',''],['fb','Отзывы и ошибки','видеть, что пишут сотрудники через «Сообщить о проблеме или идее», и ошибки приложения; менять их статус',''],['wa','WhatsApp','вкладка WhatsApp в программе для ПК и отправка сообщений клиентам из записи','edit'],['tpl','Шаблоны сообщений','правка текстов','set'],['load','Отчёт загрузки цеха','',''],['mday','День мастера','',''],['print','Распечатать день','в окне «День мастера»','mday'],['move','Перенести клиентов','красная кнопка и список','edit'],['obrAdd','Создавать обращения','кнопка «+ Обращение»',''],['obrWork','Отрабатывать обращения','перезванивать, записывать, закрывать; можно назначить ответственным',''],['obrEdit','Изменять обращения','кнопка «Изменить»: свои и те, что ведёт сотрудник; разработчик — любые, в том числе закрытые',''],['obrView','Видеть все обращения','мониторинг: открытые и закрытые всех сотрудников',''],['obrRep','Отчёт по обращениям','кнопка «Отчёт» во вкладке «Обращения»',''],['zrep','Отчёт по записям','в меню, раздел «Запись на сервис»',''],['exp','Скачать график','файл Excel, в меню, раздел «График смен»',''],['card','Карточка клиента','вкладка: вся история клиента по телефону, имени или госномеру',''],['rem','Напоминания','вкладка со списком клиентов на завтра, которых ещё не предупредили о записи','edit'],['ntf','Уведомления Windows','новые обращения; без ответа — напоминания через 30 мин и 1 ч, через 1,5 ч — «просрочено». Только в программе для ПК','']];
function featRoles(k){var a=state.cfg.acc&&state.cfg.acc.feat&&state.cfg.acc.feat[k];if(a)return a;if(k==='obrEdit'){var e=[];['obrAdd','obrWork'].forEach(function(x){featRoles(x).forEach(function(y){if(e.indexOf(y)<0)e.push(y)})});return e}if(k==='tabO'){var r=[];['obrAdd','obrWork','obrView'].forEach(function(x){featRoles(x).forEach(function(y){if(r.indexOf(y)<0)r.push(y)})});return r}return FEAT[k]||[]}
function featNeed(k,r){var n=(FEAT_L.filter(function(x){return x[0]===k})[0]||[])[3];if(!n)return true;if(n==='mday')return featRoles('mday').indexOf(r)>=0;return roleBase(r).indexOf(n)>=0}
/* разработчик может сам выключить у себя функцию или вкладку (список acc.off); «Запись» у разработчика всегда открыта — там вход и настройки */
function ownOff(k){var a=state.cfg.acc&&state.cfg.acc.off;return k!=='tabZ'&&!!a&&a.indexOf(k)>=0}
function feat(k){var u=me();if(!u)return false;if(u.role==='owner')return !ownOff(k);return featRoles(k).indexOf(u.role)>=0&&featNeed(k,u.role)}
function me(){var u=UID&&state.users&&state.users[UID];return u&&!u.del?u:null}
/* основные права роли: из «Доступа к функциям» (настраивает разработчик), иначе — как задано в ROLES */
var BASE_P=[['edit','Создавать и менять записи','и ставить статусы'],['del','Удалять записи',''],['graf','Менять график смен','режимы корректировки'],['set','Сотрудники, посты, режим работы','и шаблоны сообщений']];
function roleBase(r){var a=state.cfg.acc&&state.cfg.acc.base&&state.cfg.acc.base[r];if(a)return a;return ((ROLES[r]||{}).p||'').split(' ').filter(function(x){return x&&x!=='stats'})}
function can(p){var u=me();if(!u||!ROLES[u.role])return false;if(u.role==='owner')return true;if(p==='users')return false;return roleBase(u.role).indexOf(p)>=0}
/* для вкладки «График смен»: кто вошёл и что ему можно */
window.authState=function(){if(KEY&&me())return 'in';var lb=document.getElementById('lockBox');if(lb&&lb.style.display!=='none'&&lb.querySelector('#pw1,#pwNew,#ghLock'))return 'out';return 'wait'};
window.zApi={
  ok:function(){return !!(KEY&&me())},
  /* «Сообщить о проблеме или идее» из любой вкладки */
  fb:{ok:function(){return !!(KEY&&me())},canSend:function(){return !!(KEY&&me()&&canWrite)},add:function(k,tab,txt){return fbAdd(k,tab,txt)},newCount:function(){return KEY&&me()?fbNew():0}},
  can:function(p){return canWrite&&!!KEY&&can(p)},
  posts:function(){return JSON.parse(JSON.stringify(state.cfg.posts))},
  cap:function(){return state.cfg.cap},
  kinds:function(){return KINDS},
  setEmpPost:function(eid,pid){if(!this.can('set'))return 'Нет прав';var ch=false;state.cfg.posts.forEach(function(p){var b=(p.emp||[]).length;p.emp=(p.emp||[]).filter(function(x){return x!==eid});if(p.id===pid)p.emp.push(eid);if(p.emp.length!==b||p.id===pid)ch=true});if(ch)cfgTouch('посты и сотрудники');return ''},
  rename:function(i,n){if(!this.can('set'))return 'Нет прав';var p=state.cfg.posts[i];if(!p)return '';p.name=String(n||'').trim().slice(0,20)||'Пост';cfgTouch('посты и сотрудники');return ''},
  kind:function(i,k){if(!this.can('set'))return 'Нет прав';var p=state.cfg.posts[i];if(!p||!KINDS[k])return '';p.kind=k;cfgTouch('посты и сотрудники');return ''},
  add:function(k){if(!this.can('set'))return 'Нет прав';var c=state.cfg;c.posts.push({id:'p'+uid(),name:'Пост '+(c.posts.length+1),kind:KINDS[k]?k:'me',emp:[]});cfgTouch('посты и сотрудники');return ''},
  up:function(i){if(!this.can('set'))return 'Нет прав';var c=state.cfg;if(i<1||i>=c.posts.length)return '';var x=c.posts[i];c.posts[i]=c.posts[i-1];c.posts[i-1]=x;cfgTouch('посты и сотрудники');return ''},
  del:function(i){if(!this.can('set'))return 'Нет прав';var c=state.cfg,p=c.posts[i];if(!p)return '';if(futureOn(p.id))return 'На «'+p.name+'» есть записи на сегодня или позже. Сначала перенесите их на другие посты.';if(c.posts.length<=1)return 'Должен остаться хотя бы один пост';c.posts.splice(i,1);cfgTouch('посты и сотрудники');return ''},
  open:function(k,a){if(k==='card'){ccOpen(a||'');return}if(k==='rem'){try{parent.tabGo('rem')}catch(e){}return}menuOpen=true;applyMenu();collapseMenuSections();if(k==='fb'){openFb();return}var b=document.getElementById({u:'uToggle',g:'gToggle',ms:'msToggle',ld:'ldToggle',zr:'zrToggle'}[k]||'gToggle');if(b&&(k==='g'||getComputedStyle(b).display!=='none'))b.click()},
  masterDay:function(id,d){openMD(id,d)},
  logout:function(){doLogout()},
  myPw:function(){openMyPw()},
  ob:{
    ok:function(){return !!(KEY&&me())},
    sig:function(){return KEY&&me()?obSig()+'|a'+arcSig():''},
    /* подгрузить архив (отчёт или прокрутка к дням, которые уже в архиве) и дата, раньше которой всё в архиве */
    arcWant:function(){arcWant()},arcTo:function(){return (state.arc&&state.arc.to)||''},
    me:function(){var u=me();return u?{id:u.id,name:u.name,role:u.role,roleName:(ROLES[u.role]||{}).n||'',owner:u.role==='owner'}:null},
    f:function(){return {card:feat('card')&&!noCli(),rep:feat('obrRep'),tab:feat('tabO'),add:feat('obrAdd')&&canWrite,work:feat('obrWork'),view:feat('obrView'),write:canWrite,book:can('edit')&&canWrite,nocli:obNoCli(),noph:obNoCli()}},
    count:function(){return obCount()},
    list:function(){var nc=obNoCli(),np=nc,A=[],k,y,oo;for(y in ARC.d){oo=ARC.d[y].o;for(k in oo)if(!(state.o&&state.o[k])&&!oo[k].del)A.push(oo[k])}return obAll().concat(A).map(function(o){var x=JSON.parse(JSON.stringify(o));if(nc)x.client='';if(np)x.phone='';x.respName=o.resp?uName(o.resp)||'—':'';x.cbName=uName(o.cb)||o.cbn||'';x.canAct=obCanAct(o);x.canEdit=!o.arc&&obCanEdit(o);x.bkLive=!!(o.bk&&state.b[o.bk]&&live(state.b[o.bk]));return x})},
    workers:function(){return obWorkers().map(function(u){return {id:u.id,name:u.name}})},
    /* статистика записей по источнику (раньше — пункт «Статистика» в меню записи), теперь — блок в отчёте по обращениям */
    bookSrc:function(a,b){var c={call:0,visit:0,online:0,none:0},t=0,k,x,B=histB();for(k in B){x=B[k];if(!live(x)||x.date<a||x.date>b)continue;t++;c[SRC[x.src]?x.src:'none']++}c.tot=t;return c},
    srcMeta:function(){return {name:{call:'Звонок',visit:'Визит',online:'Онлайн',none:'Не указан'},color:SRCC,icon:SRCI}},
    lists:function(){return {way:OB_WAY,why:OB_WHY,res:OB_RES,brands:BRANDS,types:TYPES,obTypes:OB_TY}},
    del:function(id){return obDel(id)},
    create:function(f){return obCreate(f||{})},
    act:function(id,k,c,lv,nr){return obDo(id,k,c,lv,nr)},
    edit:function(id,f){return obEdit(id,f||{})},
    book:function(id){return obBook(id)},
    openBk:function(id){var bk=state.b[id];if(!bk){var ab=arcB(id);if(ab&&phoneKey(ab.phone))ccOpen(phoneKey(ab.phone));return}if(!live(bk))return;obShell('zapis');goto(bk.date,true);openForm(bk)},
    logout:function(){doLogout()},
    myPw:function(){openMyPw()}
  }
};
window.permFor=function(){var u=me();if(!u||!KEY)return {};return{name:u.name,role:u.role,roleName:(ROLES[u.role]||{}).n||'',graf:can('graf'),set:can('set'),mday:feat('mday'),ob:feat('tabO'),tg:feat('tabG'),tz:feat('tabZ'),tpl:feat('tpl'),load:feat('load'),rep:feat('obrRep'),zrep:feat('zrep'),exp:feat('exp'),wa:feat('wa'),card:feat('card')&&!noCli(),rem:feat('rem'),ntf:feat('ntf'),fb:feat('fb')}};
function st(b){var s=b.status;return s==='out'?'done':(SN[s]?s:(s==='can'?'nos':'zap'))}
var KINDS={me:'механик',el:'электрик'};
function pad(n){return n<10?'0'+n:''+n}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function parseIso(s){var p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function addDays(s,n){var d=parseIso(s);d.setDate(d.getDate()+n);return iso(d)}
function fm(m){return Math.floor(m/60)+':'+pad(m%60)}
function fdur(m){var h=Math.floor(m/60),r=m%60;return (h?h+' ч':'')+(h&&r?' ':'')+(r?r+' мин':'')}
function fdate(s){var d=parseIso(s);return d.getDate()+' '+MN[d.getMonth()]+' '+d.getFullYear()+', '+DNF[d.getDay()]}
function fshort(s){var d=parseIso(s);return DN[d.getDay()]+' '+d.getDate()+' '+MN[d.getMonth()].slice(0,3)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function digits(s){return String(s||'').replace(/\D/g,'')}
function carY(b){return [b.car,b.year].filter(Boolean).join(' ')}
/* марки и модели для подсказок (можно вписать и свою) */
var BRANDS={'Hyundai':['Accent','Bayon','Creta','Custin','Elantra','Getz','Grandeur','i20','i30','ix35','Mufasa','Palisade','Santa Fe','Solaris','Sonata','Starex','Staria','Tucson','Veloster'],
 'BYD':['Song Plus','Yuan Up','Seal 6','Chazor','Atto 8','Sealion 7','Han','Leopard 3','Leopard 5','Destroyer 05','Leopard 7','Leopard 8','Denza N9','Tang','Qin L','Qin Plus','Dolphin','Seagull','Seal','Seal 5','Frigate 07','Yangwang U7','Yangwang U8','Yangwang U9'],
 'MG':['MG5','ZS','HS','RX9','MG6'],
 'Geely Galaxy':['Cityray','EX5 em-i','EX5','Preface','EX2','Monjaro EM-i'],
 'Geely':['Atlas','Coolray','Emgrand','Monjaro','Okavango'],
 'Toyota':['Camry','Corolla','RAV4','Land Cruiser 200','Land Cruiser 250','Land Cruiser 300','Land Cruiser Prado','Highlander','Fortuner','Hilux','Avensis','Alphard','Tundra','Sequoia','Supra','FJ Cruiser','Vitz','Picnic','Yaris','Prius','C-HR'],
 'Lexus':['RX','LX','GX','NX','ES','RZ','LM','IS','LS','RC','UX'],
 'Haval':['Jolion','H6','Dargo','M6','F7','F7x','H9'],
 'Tank':['300','400','500','700'],
 'Jetour':['Dashing','X70','X70 Plus','X90 Plus','T1','T2','X50'],
 'Chery':['Tiggo 2 Pro','Tiggo 4','Tiggo 7','Tiggo 7 PHEV','Tiggo 8','Tiggo 8 PHEV','Tiggo 9','C 8','Arrizo 6','Arrizo 8'],
 'Changan':['UNI-V','UNI-S','UNI-K','CS 35','CS 55','CS 75','CS 95','Alsvin','EADO Plus','Hunter Plus'],
 'JAC':['J 7','J 7 Plus','S 3 Pro','JS 4','JS 6','JS 8','T 6','T 8 Pro','T 9','RF 8'],
 'Chevrolet':['Cobalt','Onix','Tracker','Captiva','Aveo','Cruze','Malibu','Spark','Monza'],
 'Lada':['Vesta','Granta','Niva','Niva Travel','Largus','Priora','Kalina']};
function brandKey(t){t=String(t||'').trim().toLowerCase().replace(/\s+/g,' ');for(var k in BRANDS)if(k.toLowerCase()===t||k.toLowerCase().replace(/\s/g,'')===t.replace(/\s/g,''))return k;return ''}
/* разложить старое поле «Автомобиль» на марку и модель */
function splitCar(b){if(b.brand!==undefined||b.model!==undefined)return{brand:b.brand||'',model:b.model||''};var c=String(b.car||'').trim(),lc=c.toLowerCase(),k;
  for(k in BRANDS){var kl=k.toLowerCase();if(lc===kl||lc.indexOf(kl+' ')===0)return{brand:k,model:c.slice(k.length).trim()}}
  if(lc.indexOf('geely ')===0)return{brand:'Geely Galaxy',model:c.slice(6).trim()};
  return{brand:'',model:c}}
function tName(b,short){return b.type==='to'&&b.ton!==undefined&&b.ton!==''?'ТО-'+b.ton:(short?(TS[b.type]||TN[b.type]):TN[b.type])}
function fkm(k){return k?String(k).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' км':''}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function now(){return apexNow()}

/* ---------- данные ---------- */
function defCfg(){return{posts:[{id:'p1',name:'Пост 1',kind:'me',emp:[3,6]},{id:'p2',name:'Пост 2',kind:'me',emp:[4,7]},{id:'p3',name:'Пост 3',kind:'me',emp:[5,8]},{id:'p4',name:'Пост 4',kind:'el',emp:[9,10]}],open:540,close:1140,step:30,cap:3,brk:[780,810],msg2:null,svc:null,acc:null,cu:0}}
function emptyState(){return{v:1,cfg:defCfg(),b:{},users:{},o:{},fb:{}}}
var state=emptyState();
function normCfg(c){var d=defCfg(),k;c=c||{};for(k in d)if(c[k]===undefined)c[k]=d[k];delete c.dur;
  c.posts.forEach(function(p){if(!p.emp){var dp=d.posts.filter(function(x){return x.id===p.id})[0];p.emp=dp?dp.emp.slice():[]}});return c}
function slots(){var c=CF(),r=[],m;for(m=c.open;m<c.close;m+=c.step)r.push(m);return r}
function live(b){return b&&!b.del}
function occupies(b){return live(b)}
function postIdx(id){for(var i=0;i<state.cfg.posts.length;i++)if(state.cfg.posts[i].id===id)return i;return -1}
function postName(id){var i=postIdx(id);return i<0?'Пост удалён':state.cfg.posts[i].name}
/* дни раньше границы архива берём из архива (только просмотр); пока файл архива грузится, день пустой, потом лента перерисуется */
function dayList(date){var r=[],k,b,src=state.b;if(arcDay(date)){arcWant();src=(ARC.d[date.slice(0,4)]||{}).b||{}}for(k in src){b=src[k];if(live(b)&&b.date===date)r.push(b)}r.sort(function(a,b){return a.start-b.start||postIdx(a.post)-postIdx(b.post)});return r}

/* Проверка записи перед сохранением: часы работы, пост без наложений, не больше cap приёмов на полчаса */
function isBrk(m){var b=CF().brk||[];return b.indexOf(m)>=0}
function check(bk,ignoreId){
  var c=CF(),k,b,n=0;
  if(!bk.date)return 'Укажите дату';
  if(arcDay(bk.date))return 'Записи раньше '+arcDate()+' уже в архиве: их можно смотреть, но не создавать и не менять. Выберите дату позже.';
  if(!bk.type)return 'Выберите вид работ';
  if(isBrk(bk.start))return 'С '+fm(CF().brk[0])+' до '+fm(CF().brk[CF().brk.length-1]+30)+' обед, запись на это время закрыта. Выберите другое время приезда.';
  if(postIdx(bk.post)<0)return 'Выберите пост';
  if(!(bk.len>0))return 'Выберите, сколько времени займут работы';
  if(bk.start<c.open||bk.start+bk.len>c.close)return 'Работы выходят за часы работы сервиса ('+fm(c.open)+'–'+fm(c.close)+'). Уменьшите длительность или выберите время раньше.';
  var av=postAvail(postIdx(bk.post)>=0?state.cfg.posts[postIdx(bk.post)]:null,bk.date);
  if(!av.free){
    if(!av.open)return 'Мастер поста не на смене в этот день ('+av.why+'). Выберите другой пост или день.';
    if(bk.start+bk.len>av.end){var dp=dutyPosts(bk.date);return (av.short?'Сокращённый день: мастер работает до '+fm(av.end)+'. ':'')+'После '+fm(MD().day)+' записывать можно только на пост дежурного мастера.'+(dp.length?' В этот день дежурит: '+dp.join(', ')+'.':' В этот день дежурных мастеров нет.')+' Уменьшите длительность или выберите время раньше.'}
  }
  for(k in state.b){b=state.b[k];
    if(k===ignoreId||!occupies(b)||b.date!==bk.date)continue;
    if(b.post===bk.post&&b.start<bk.start+bk.len&&bk.start<b.start+b.len)
      return postName(bk.post)+' занят с '+fm(b.start)+' до '+fm(b.start+b.len)+(b.plate?' ('+b.plate+')':'')+'. Выберите другое время или пост.';
    if(b.start===bk.start)n++;
  }
  if(n>=c.cap)return 'На '+fm(bk.start)+' уже записано '+n+' клиента — сервисные консультанты не успеют всех принять. Выберите другое время приезда.';
  return '';
}
function recvCount(date,start,ignoreId){var n=0,k,b;for(k in state.b){b=state.b[k];if(k!==ignoreId&&occupies(b)&&b.date===date&&b.start===start)n++}return n}
function conflicts(date){var l=dayList(date).filter(occupies),cf={},i,j,a,b;
  for(i=0;i<l.length;i++)for(j=i+1;j<l.length;j++){a=l[i];b=l[j];if(a.post===b.post&&a.start<b.start+b.len&&b.start<a.start+a.len){cf[a.id]=1;cf[b.id]=1}}
  return cf}

/* Слияние двух версий: по каждой записи побеждает более свежая правка, удаления хранятся метками */
function mergeH(x,y){if(!x||!x.length)return y;if(!y||!y.length)return x;var m={},r=[];x.concat(y).forEach(function(e){var q=e.t+'|'+e.u+'|'+e.a;if(!m[q]){m[q]=1;r.push(e)}});r.sort(function(p,q){return p.t-q.t});return r.slice(-60)}
/* обращение изменили на двух устройствах одновременно: берём более свежее, но звонки (tries) и историю (h) сохраняем с обеих сторон */
function mergeL(x,y){if(!y||!y.length)return x;if(!x||!x.length)return y;var m={},r=x.slice(),n=x.length;x.forEach(function(e){m[e.t+'|'+e.n+'|'+(e.k||e.a||'')]=1});
  y.forEach(function(e){var q=e.t+'|'+e.n+'|'+(e.k||e.a||'');if(!m[q]){m[q]=1;r.push(e)}});if(r.length===n)return x;r.sort(function(p,q){return p.t-q.t});return r}
function mergeO(w,l){if(!l||w===l||w.del||l.del)return w;var t=mergeL(w.tries,l.tries),h=mergeL(w.h,l.h);return t===w.tries&&h===w.h?w:Object.assign({},w,{tries:t,h:h})}
function merge(a,b){
  var r={v:1,cfg:(b.cfg&&(b.cfg.cu||0)>(a.cfg.cu||0))?b.cfg:a.cfg,b:{},users:{}},k,x,y;
  for(k in a.b)r.b[k]=a.b[k];
  for(k in b.b){x=r.b[k];y=b.b[k];if(!x||(y.u||0)>(x.u||0)){r.b[k]=y;x&&!x.del&&!y.del&&(x.h||y.h)&&(r.b[k]=Object.assign({},y,{h:mergeH(y.h,x.h)}))}else if(!x.del&&!y.del&&(x.h||y.h))r.b[k]=Object.assign({},x,{h:mergeH(x.h,y.h)})}
  var oa=a.o||{},ob=b.o||{};r.o={};for(k in oa)r.o[k]=oa[k];for(k in ob){x=r.o[k];y=ob[k];r.o[k]=!x?y:(y.u||0)>(x.u||0)?mergeO(y,x):mergeO(x,y)}
  var ua=a.users||{},ub=b.users||{};
  for(k in ua)r.users[k]=ua[k];
  for(k in ub)if(!r.users[k]||(ub[k].u||0)>(r.users[k].u||0))r.users[k]=ub[k];
  var da=a.dv||{},db=b.dv||{};r.dv={};for(k in da)r.dv[k]=da[k];for(k in db){x=r.dv[k];y=db[k];if(!x||(y.kill&&!x.kill)||(!x.kill&&(y.u||0)>(x.u||0)))r.dv[k]=y}
  var fa=a.fb||{},fbb=b.fb||{};r.fb={};for(k in fa)r.fb[k]=fa[k];for(k in fbb)if(!r.fb[k]||(fbb[k].u||0)>(r.fb[k].u||0))r.fb[k]=fbb[k];
  r.arc=arcMax(a.arc,b.arc);if(r.arc)arcDrop(r,r.arc.to);
  if(a.keys||b.keys)r.keys=Object.assign({},a.keys||{},b.keys||{});
  if(a.jr||b.jr){var ja=a.jr||{},jb=b.jr||{};r.jr={};for(k in ja)r.jr[k]=ja[k];for(k in jb)if(!r.jr[k]||(jb[k].t||0)>(r.jr[k].t||0))r.jr[k]=jb[k]}
  r.cfg=normCfg(r.cfg);return r;
}
function canon(s){var ks=Object.keys(s.b).sort(),o={},i,us=s.users||{},uk=Object.keys(us).sort(),uo={};for(i=0;i<ks.length;i++)o[ks[i]]=s.b[ks[i]];for(i=0;i<uk.length;i++)uo[uk[i]]=us[uk[i]];var os=s.o||{},ok=Object.keys(os).sort(),oo={};for(i=0;i<ok.length;i++)oo[ok[i]]=os[ok[i]];var fs=s.fb||{},fo={};Object.keys(fs).sort().forEach(function(k){fo[k]=fs[k]});var dv=s.dv||{},dvo={};Object.keys(dv).sort().forEach(function(k){dvo[k]=dv[k]});var jo=null;if(s.jr){jo={};Object.keys(s.jr).sort().forEach(function(k){jo[k]=s.jr[k]})}return JSON.stringify({cfg:s.cfg,b:o,users:uo,o:oo,arc:s.arc||null,fb:fo,keys:s.keys||null,dv:dvo,jr:jo})}
/* время правки из будущего (часы какого-то устройства спешили) — ставим текущее, иначе такую запись уже не исправить.
   Только когда точное время известно: по часам самого устройства «будущее» может оказаться настоящим. Возвращает, сколько исправлено. */
var FUT=10*60000;
function fixFuture(s){if(!CLK.known||!s)return 0;var lim=now()+FUT,t=now(),n=0,k,i,x;
  function fx(o,f){if(o&&(o[f]||0)>lim){o[f]=t;n++}}
  ['b','o','users','fb','dv'].forEach(function(g){var m=s[g]||{};for(k in m){x=m[k];fx(x,'u');fx(x,'seen');if(x&&x.h)for(i=0;i<x.h.length;i++)fx(x.h[i],'t');if(x&&x.tries)for(i=0;i<x.tries.length;i++)fx(x.tries[i],'t')}});
  for(k in (s.jr||{})){fx(s.jr[k],'t');fx(s.jr[k],'t0')}
  fx(s.cfg,'cu');return n}
function purge(s){var lim=now()-90*864e5,k;
  /* отзывы: закрытые старше 90 дней и ошибки старше 60 дней убираем */
  for(k in (s.fb||{})){var f=s.fb[k];if(f.del||((f.st==='done'||f.st==='no')&&(f.u||0)<lim)||(f.k==='err'&&(f.last||f.t)<now()-60*864e5))delete s.fb[k]}for(k in s.b)if(s.b[k].del&&(s.b[k].u||0)<lim)delete s.b[k];for(k in (s.o||{}))if(s.o[k].del&&(s.o[k].u||0)<lim)delete s.o[k];/* отключённые устройства («Удалить токен») помним год: устройство, пролежавшее выключенным дольше 90 дней, при выходе на связь всё равно увидит отметку */
  for(k in (s.dv||{}))if(s.dv[k].del&&(s.dv[k].u||0)<(s.dv[k].kill?now()-365*864e5:lim))delete s.dv[k];
  jrPurge(s)}
/* ================= архив =================
   Записи (по дате визита) и закрытые обращения старше ARC_M месяцев раз в день переносятся из zapis.json в archive/zapis-ГГГГ.json
   (зашифрованы тем же ключом). Так основной файл не растёт: он целиком скачивается, шифруется и сохраняется при каждой правке,
   а в истории репозитория данных каждое сохранение — его полная копия. Поэтому срок короткий: в файле остаются 3–4 последних месяца и будущее.
   Архив только для просмотра: его подгружают лента (дни до границы), карточка клиента, поиск и отчёты, когда он нужен.
   state.arc = {to:'ГГГГ-ММ-ДД' — всё раньше этой даты уже в архиве, y:[годы, у которых есть файл]} */
var ARC={d:{},ld:{},busy:false,day:''};
function arcPath(y){return 'archive/zapis-'+y+'.json'}
var ARC_M=3;
function arcCut(){var d=new Date();return iso(new Date(d.getFullYear(),d.getMonth()-ARC_M,1))}
function arcDate(){var d=parseIso(arcKnown());return d.getDate()+' '+MN[d.getMonth()]+' '+d.getFullYear()}
/* запись из подгруженного архива */
function arcB(id){for(var y in ARC.d){var b=ARC.d[y].b[id];if(b)return b}return null}
/* день уже в архиве */
function arcDay(date){var t=arcKnown();return !!(t&&date&&date<t)}
function arcMax(a,b){if(!a&&!b)return undefined;a=a||{};b=b||{};var y={};(a.y||[]).concat(b.y||[]).forEach(function(x){y[x]=1});
  return{to:(a.to||'')>(b.to||'')?a.to||'':b.to||'',y:Object.keys(y).sort()}}
function arcOldB(b,to){return !!(to&&b&&b.date&&b.date<to)}
function arcOldO(o,to){return !!(to&&o&&!o.del&&o.st==='done'&&o.t&&iso(new Date(o.t))<to)}
function arcDrop(st,to){if(!to)return;var k;for(k in st.b)if(arcOldB(st.b[k],to))delete st.b[k];for(k in (st.o||{}))if(arcOldO(st.o[k],to))delete st.o[k]}
/* граница, известная этому устройству (на случай, если старая версия приложения на другом ПК вернёт уже перенесённые записи) */
function arcKnown(){var a=(state.arc&&state.arc.to)||'',l='';try{l=localStorage.getItem('zap-arc')||''}catch(e){}return a>l?a:l}
function arcFix(){var t=arcKnown();if(!t)return;if(!state.arc||(state.arc.to||'')<t){state.arc=arcMax(state.arc,{to:t,y:[]});dirty=true}arcDrop(state,t);try{localStorage.setItem('zap-arc',t)}catch(e){}}
/* подгрузка архива для просмотра; когда пришёл — перерисовываем */
function arcWant(){var ys=(state.arc&&state.arc.y)||[];if(!KEY||!ys.length)return;var miss=ys.filter(function(y){return !ARC.d[y]&&!(ARC.ld[y]&&Date.now()-ARC.ld[y]<60000)});if(!miss.length)return;
  miss.forEach(function(y){ARC.ld[y]=Date.now();ghFile(arcPath(y)).then(function(f){return f.exists?decryptObj(f.data,KEY):{b:{},o:{}}}).then(function(d){d.b=d.b||{};d.o=d.o||{};var k;for(k in d.b)d.b[k].arc=1;for(k in d.o)d.o[k].arc=1;ARC.d[y]=d;ARC.ld[y]=0;REV++;try{rerender()}catch(e){}}).catch(function(){})})}
/* все записи для просмотра: текущие + подгруженный архив */
function histB(){arcWant();var r={},k,y,bb;for(y in ARC.d){bb=ARC.d[y].b;for(k in bb)if(live(bb[k]))r[k]=bb[k]}for(k in state.b)r[k]=state.b[k];return r}
function histO(){var r={},k,y,oo;for(y in ARC.d){oo=ARC.d[y].o;for(k in oo)r[k]=oo[k]}for(k in (state.o||{}))r[k]=state.o[k];return r}
function arcSig(){var n=0,y;for(y in ARC.d)n+=Object.keys(ARC.d[y].o).length+Object.keys(ARC.d[y].b).length;return n}
async function arcRun(){
  var td=iso(new Date());if(ARC.busy||ARC.day===td||!(token&&canWrite&&KEY&&me()&&can('edit'))||!remoteReady||syncing||dirty||PLAIN)return;
  ARC.day=td;var cut=arcCut();if(arcKnown()>=cut)return;
  var by={},k,y,n=0;function put(y,t,id,x){(by[y]=by[y]||{b:{},o:{}})[t][id]=x;n++}
  for(k in state.b){var b=state.b[k];if(live(b)&&arcOldB(b,cut))put(b.date.slice(0,4),'b',k,b)}
  for(k in (state.o||{})){var o=state.o[k];if(arcOldO(o,cut))put(iso(new Date(o.t)).slice(0,4),'o',k,o)}
  if(!n)return;
  ARC.busy=true;
  try{
    for(y in by){var f=await ghFile(arcPath(y)),cur=f.exists?await decryptObj(f.data,KEY):{v:1,b:{},o:{}};cur.b=cur.b||{};cur.o=cur.o||{};
      ['b','o'].forEach(function(t){for(var id in by[y][t]){var x=JSON.parse(JSON.stringify(by[y][t][id]));delete x.arc;if(!cur[t][id]||(x.u||0)>=(cur[t][id].u||0))cur[t][id]=x}});
      var enc=await encryptObj({v:1,b:cur.b,o:cur.o},KEY,SALT);
      await ghPutRaw(arcPath(y),b64e(JSON.stringify(enc)),'Архив записей '+y,f.exists?f.sha:null);
      var d={b:{},o:{}};for(k in cur.b){d.b[k]=Object.assign({},cur.b[k],{arc:1})}for(k in cur.o){d.o[k]=Object.assign({},cur.o[k],{arc:1})}ARC.d[y]=d}
    /* всё легло в архив — только теперь убираем из основного файла */
    state.arc=arcMax(state.arc,{to:cut,y:Object.keys(by)});arcDrop(state,cut);try{localStorage.setItem('zap-arc',cut)}catch(e){}
    REV++;dirty=true;cacheLocal();schedSync();rerender();
  }catch(e){ARC.day=''}
  ARC.busy=false}
setTimeout(arcRun,40000);setInterval(arcRun,60*60000);

/* ---------- шифрование: PBKDF2 + AES-GCM, сжатие gzip ---------- */
var enc=new TextEncoder(),dec=new TextDecoder();
/* PLAIN=true — шифрование снято: zapis.json хранится открытым текстом. Чтобы вернуть шифрование, поставить false */
var PLAIN=false;
/* ITER — прежняя защита пароля (общая соль на всех), ITER2 — новая: 600 000 циклов (рекомендация OWASP) и своя соль у каждого
   сотрудника (общая соль + его номер), поэтому подбирать пароли сразу всем нельзя. У сотрудника с новой защитой в записи kd:2;
   прежних переводит на новую само приложение при первом же вводе пароля (см. kdUp). */
var ITER=250000,ITER2=600000;
function b64(u8){var s='',i,ch=0x8000;for(i=0;i<u8.length;i+=ch)s+=String.fromCharCode.apply(null,u8.subarray(i,i+ch));return btoa(s)}
function unb64(s){var bin=atob(s),u=new Uint8Array(bin.length),i;for(i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
async function deriveKey(pw,salt,e){
  var v2=!!(e&&e.kd===2),s=unb64(salt);if(v2){var t=enc.encode(':'+e.id),u=new Uint8Array(s.length+t.length);u.set(s);u.set(t,s.length);s=u}
  var base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:v2?ITER2:ITER,hash:'SHA-256'},base,{name:'AES-GCM',length:256},true,['encrypt','decrypt']);
}
async function gz(str){
  if(typeof CompressionStream==='undefined')return{z:0,b:enc.encode(str)};
  var s=new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  return{z:1,b:new Uint8Array(await new Response(s).arrayBuffer())};
}
async function gunz(u8){var s=new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));return await new Response(s).text()}
/* kid — номер ключа данных, которым зашифрован файл (по умолчанию — текущий KID) */
async function encryptObj(obj,key,salt,kid){
  if(PLAIN)return{v:1,plain:1,data:JSON.parse(JSON.stringify(obj))};
  var p=await gz(JSON.stringify(obj)),iv=crypto.getRandomValues(new Uint8Array(12));
  var ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,p.b));
  var us=obj.users||{},ul=[],k,e;for(k in us)if(!us[k].del&&(e=entryOf(k,us[k])))ul.push(e);
  var f={v:2,alg:'PBKDF2-SHA256/AES-GCM-256',it:ITER,z:p.z,salt:salt,u:ul,iv:b64(iv),ct:b64(ct)};kid=kid===undefined?KID:kid;if(kid)f.kid=kid;
  /* rv — устройства, у которых владелец удалил токен: открыто, чтобы устройство увидело это и без ключа данных */
  var dv=obj.dv||{},rv=Object.keys(dv).filter(function(k){return dv[k].kill});if(rv.length)f.rv=rv;return f;
}
async function decryptObj(f,key){
  if(f&&f.plain)return JSON.parse(JSON.stringify(f.data));
  key=await keyFor(f,key);
  var pt=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(f.iv)},key,unb64(f.ct)));
  return JSON.parse(f.z?await gunz(pt):dec.decode(pt));
}
/* Ключ данных KEY — случайный, им зашифрованы записи, график и архив. Номер ключа KID пишется в каждый файл (kid).
   Как ключ получает сотрудник (новая защита): у каждого своя пара ключей ECDH P-256. Закрытый ключ лежит в файле,
   зашифрованный его паролем (PBKDF2 с общей солью SALT): pk/piv. Ключ данных лежит в файле, зашифрованный на его
   открытый ключ: eph/kiv/kw. Поэтому разработчик может сменить ключ данных и выдать новый всем, кроме удалённых, не зная их паролей.
   Старый способ: ключ данных, зашифрованный паролем напрямую (iv/w) — у тех, кто ещё не входил с новой защитой.
   Прежние ключи хранятся внутри зашифрованных данных (state.keys) — чтобы читать файлы, ещё не перешифрованные новым. */
var KEY=null,SALT=null,KID='',RING={};
var EC={name:'ECDH',namedCurve:'P-256'};
async function aesKey(raw){return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},true,['encrypt','decrypt'])}
async function aesEnc(k,u8){var iv=crypto.getRandomValues(new Uint8Array(12));return{iv:b64(iv),ct:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},k,u8)))}}
async function aesDec(k,iv,ct){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},k,unb64(ct)))}
function pubImp(j){return crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:j.x,y:j.y,ext:true},EC,true,[])}
async function kwKey(priv,pub,info){var bits=await crypto.subtle.deriveBits({name:'ECDH',public:pub},priv,256),h=await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:enc.encode(info||'apex-kw-v3')},h,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
/* выдать ключ данных dk на открытый ключ сотрудника */
async function grantKey(pubJ,dk){var e=await crypto.subtle.generateKey(EC,true,['deriveBits']),k=await kwKey(e.privateKey,await pubImp(pubJ)),ej=await crypto.subtle.exportKey('jwk',e.publicKey);
  var w=await aesEnc(k,await dkRaw(dk));return{eph:{x:ej.x,y:ej.y},kiv:w.iv,kw:w.ct}}
/* новый пароль сотрудника: новая пара ключей, закрытый — под пароль, ключ данных — на открытый */
async function userKeys(pw,salt,dk,id){var K=await deriveKey(pw,salt,{kd:2,id:id}),p=await crypto.subtle.generateKey(EC,true,['deriveBits']),pj=await crypto.subtle.exportKey('jwk',p.publicKey);
  var pk=await aesEnc(K,new Uint8Array(await crypto.subtle.exportKey('pkcs8',p.privateKey))),g=await grantKey({x:pj.x,y:pj.y},dk);
  return{K:K,f:Object.assign({pub:{x:pj.x,y:pj.y},piv:pk.iv,pk:pk.ct,kd:2},g)}}
/* пароль → ключ для записи сотрудника e (с учётом его защиты); одинаковые не считаем дважды */
function pwKeys(pw,salt){var c={};return function(e){var k=e&&e.kd===2?'2:'+e.id:'1';return c[k]||(c[k]=deriveKey(pw,salt,e))}}
/* перевести себя на новую защиту пароля: закрытый ключ перешифровывается паролем по-новому, остальное не меняется */
async function kdUp(pw){var u=me();if(!u||!u.pk||u.kd===2||!canWrite||tokBad)return;
  try{var raw=await aesDec(await deriveKey(pw,SALT),u.piv,u.pk),c=await aesEnc(await deriveKey(pw,SALT,{kd:2,id:UID}),raw);
    Object.assign(u,{piv:c.iv,pk:c.ct,kd:2,u:now()});commit()}catch(e){}}
/* n — имя: нужно для списка на экране входа (до входа остальные данные не прочитать) */
function entryOf(id,u){return u.pk?Object.assign({id:id,n:u.name,piv:u.piv,pk:u.pk,eph:u.eph,kiv:u.kiv,kw:u.kw},u.kd===2?{kd:2}:{}):u.w?{id:id,n:u.name,iv:u.iv,w:u.w}:null}
/* открыть запись сотрудника паролем: open — пароль подошёл, key — ключ данных (если он сотруднику выдан), legacy — старый способ */
async function openEntry(K,e){
  if(!e)return null;
  if(e.pk){var raw;try{raw=await aesDec(K,e.piv,e.pk)}catch(x){return null}
    if(!e.kw)return{open:true};
    try{var priv=await crypto.subtle.importKey('pkcs8',raw,EC,false,['deriveBits']),k=await kwKey(priv,await pubImp(e.eph));return{open:true,key:await aesKey(await aesDec(k,e.kiv,e.kw))}}catch(x){return{open:true}}}
  if(e.w){try{return{open:true,legacy:true,key:await aesKey(await aesDec(K,e.iv,e.w))}}catch(x){return null}}
  return null}
async function unwrapWith(pk,list,skip){for(var i=0;i<(list||[]).length;i++){var e=list[i];if(!e||e.id===skip)continue;var r=await openEntry(await pk(e),e);if(r&&r.key)return{id:e.id,key:r.key,legacy:!!r.legacy}}return null}
function wrapList(){var r=[],k,us=state.users||{},e;for(k in us)if(!us[k].del&&(e=entryOf(k,us[k])))r.push(e);return r}
/* каким ключом открыть файл: текущим или одним из прежних */
async function keyFor(f,key){var kid=(f&&f.kid)||'';if(kid===(KID||''))return key;var r=state&&state.keys&&state.keys[kid||'k0'];if(!r)return key;if(!RING[kid])RING[kid]=await aesKey(unb64(r));return RING[kid]}
/* ---------- ключ данных на устройстве ----------
   Хранится в IndexedDB как неизвлекаемый ключ WebCrypto: страница может им шифровать и расшифровывать,
   но прочитать сами байты ключа нельзя ни скрипту, ни через хранилище браузера (раньше ключ лежал строкой в localStorage).
   Байты ключа (KEYX) есть только в памяти — после ввода пароля в этом сеансе. Нужны, чтобы выдать ключ новому
   паролю или сменить ключ; если вход сохранён с прошлого раза, для этого один раз спрашиваем свой пароль.
   В программе для ПК (новые версии) ключ вместо этого лежит в защищённом хранилище Windows: его файл не открыть
   на другом компьютере или под другим пользователем Windows. KSTORE — где ключ сейчас: 'win', 'idb' или ''. */
var KEYX=null,IDBP=null,KSTORE='';
function DKS(){try{var d=parent.apexDesktop||window.apexDesktop;return d&&d.keyStore||null}catch(e){return null}}
async function dkGet(){var d=DKS();if(!d)return null;try{var r=await d.get();return r&&r.ok?r.v:null}catch(e){return null}}
async function dkSet(v){var d=DKS();if(!d)return false;try{var r=await d.set(v);return !!(r&&r.ok)}catch(e){return false}}
/* сохранить ключ на устройстве (нужны байты KEYX): в Windows, если программа умеет, иначе в IndexedDB */
async function keepKey(){
  if(await dkSet(JSON.stringify({k:b64(KEYX),salt:SALT,uid:UID,kid:KID}))){KSTORE='win';try{await idbDo('readwrite',function(st){return st.delete('zap')})}catch(e){}return}
  try{await idbDo('readwrite',function(st){return st.put({k:KEY,salt:SALT,uid:UID,kid:KID},'zap')});KSTORE='idb'}catch(e){KSTORE=''}}
function idb(){return IDBP||(IDBP=new Promise(function(res,rej){var q=indexedDB.open('apex-keys',1);q.onupgradeneeded=function(){q.result.createObjectStore('k')};q.onsuccess=function(){res(q.result)};q.onerror=function(){IDBP=null;rej(q.error)}}))}
function idbDo(mode,fn){return idb().then(function(db){return new Promise(function(res,rej){var t=db.transaction('k',mode),r=fn(t.objectStore('k'));t.oncomplete=function(){res(r&&r.result)};t.onerror=t.onabort=function(){rej(t.error)}})})}
function lockedKey(raw){return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt'])}
async function dkRaw(dk){if(dk===KEY){if(!KEYX)throw new Error('нужен ваш пароль');return KEYX}return new Uint8Array(await crypto.subtle.exportKey('raw',dk))}
async function loadKey(){KEY=null;SALT=null;UID=null;KID='';KEYX=null;KSTORE='';
  try{var w=await dkGet();if(w){var d=JSON.parse(w);if(d&&d.k&&d.salt&&d.uid){KEY=await lockedKey(unb64(d.k));SALT=d.salt;UID=d.uid;KID=d.kid||'';KSTORE='win'}}}catch(e){KEY=null}
  if(!KEY)try{var o=await idbDo('readonly',function(st){return st.get('zap')});if(o&&o.k&&o.salt&&o.uid){KEY=o.k;SALT=o.salt;UID=o.uid;KID=o.kid||'';KSTORE='idb'}}catch(e){}
  /* переезд со старого хранения: строка в localStorage → неизвлекаемый ключ в IndexedDB, строку удаляем */
  try{var l=JSON.parse(localStorage.getItem('zap-key')||'null');
    if(l&&!KEY&&l.k&&l.salt&&l.uid){var raw=unb64(l.k);KEY=await lockedKey(raw);SALT=l.salt;UID=l.uid;KID=l.kid||'';KEYX=raw;await keepKey()}
    if(l)localStorage.removeItem('zap-key')}catch(e){}}
async function storeKey(k,salt,id,kid){lockMsg='';RING={};KEYX=new Uint8Array(await crypto.subtle.exportKey('raw',k));KEY=await lockedKey(KEYX);SALT=salt;UID=id;KID=kid||'';
  try{localStorage.removeItem('zap-key')}catch(e){}
  await keepKey()}
/* свой пароль подошёл — в памяти появляются байты ключа (для выдачи доступа и смены ключа) */
async function unlockRaw(pw){var me0=me(),e0=me0&&entryOf(UID,me0),r=await openEntry(await deriveKey(pw,SALT,e0),e0);if(!r||!r.open)return false;if(r.key&&!KEYX&&KEY){var t=await aesEnc(KEY,new Uint8Array([1]));try{await aesDec(r.key,t.iv,t.ct);KEYX=new Uint8Array(await crypto.subtle.exportKey('raw',r.key))}catch(x){}}
  /* программа для ПК умеет хранилище Windows, а ключ пока в IndexedDB — переносим, раз байты ключа теперь есть */
  if(KEYX&&KSTORE==='idb'&&DKS())await keepKey();await kdUp(pw);return true}
async function needRaw(){if(KEYX)return true;return (await pwDialog('Подтвердите свой пароль — без него на этом устройстве нельзя выдать доступ',{ph:'Ваш пароль',check:async function(v){return await unlockRaw(v)?'':'Пароль неверный'}}))!==null}
function dropKey(){KEY=null;SALT=null;UID=null;KID='';KEYX=null;KSTORE='';RING={};try{var d=DKS();if(d)d.del()}catch(e){}try{localStorage.removeItem('zap-key');localStorage.removeItem('zap-cache')}catch(e){}idbDo('readwrite',function(st){return st.delete('zap')}).catch(function(){})}
async function cacheLocal(){if(!KEY)return;try{localStorage.setItem('zap-cache',JSON.stringify(await encryptObj(state,KEY,SALT)))}catch(e){}}
async function loadCache(){if(!KEY)return false;try{var f=JSON.parse(localStorage.getItem('zap-cache')||'null');if(f&&!f.plain&&f.v===2&&f.salt===SALT&&(f.kid||'')===KID&&UID){var s=await decryptObj(f,KEY);if(s&&s.b){s.cfg=normCfg(s.cfg);s.users=s.users||{};if(!s.users[UID]||s.users[UID].del)return false;state=s;arcDrop(state,arcKnown());REV++;return true}}}catch(e){}return false}

/* ---------- GitHub ---------- */
/* данные — в приватном репозитории DATA_REPO (common.js); адрес не меняется с устройства */
var GH={owner:DATA_REPO.owner,repo:DATA_REPO.repo,path:'zapis.json'};
var token='';try{token=localStorage.getItem('shift-gh-token')||''}catch(e){}
var canWrite=!!token,remoteSha=null,remoteFile=null,remoteReady=false,dirty=false,syncing=false,syncAgain=false,syncTimer=null,retryTimer=null;
var conn='connecting',stMsg='';
var ST={connecting:'Загрузка с GitHub…',ok:'GitHub · синхронизировано',saving:'Сохранение…',ro:'Только просмотр · для записи нужен токен',err:'Ошибка сохранения, повторяю…',slow:'Нет связи с GitHub, показаны сохранённые на устройстве данные',bad:'GitHub отклонил токен · проверьте токен и его права',rate:'GitHub ограничил число запросов · попробуйте позже',need:'Нет токена GitHub · данные не загружены',noacc:'Токен не даёт доступа к данным',locked:''};
var STC={ok:'g',ro:'n',saving:'w',connecting:'w',err:'r',slow:'w',bad:'r',rate:'w',need:'r',noacc:'r'};
window.apexDirty=function(){return dirty||syncing||!!syncTimer};
function setSt(){apexPing();document.body.classList.toggle('ro',!(canWrite&&KEY&&can('edit')));applyPerm();var t=stMsg||ST[conn]||'',c=stMsg?'r':(STC[conn]||'n'),d=document.getElementById('syncDot'),e=document.getElementById('syncSt');
  d.className='dot '+c;d.title=t;d.setAttribute('aria-label',t);e.textContent=(c==='r'||(c==='w'&&conn!=='saving'&&conn!=='connecting')||!appVisible())?t:''}


var tokBad=false;

function ghHead(x){var h={Accept:'application/vnd.github+json'},k;if(token)h.Authorization='Bearer '+token;if(x)for(k in x)h[k]=x[k];return h}






async function ghPut(data,sha){
  var body={message:'Обновление записи на сервис',content:b64e(JSON.stringify(data))};
  if(sha)body.sha=sha;
  var r=await fetch(ghUrl('/contents/'+GH.path),{method:'PUT',headers:ghHead({'Content-Type':'application/json'}),body:JSON.stringify(body)});
  if(!r.ok)throw await ghWriteErr(r);
  return (await r.json()).content.sha;
}
/* ---------- график смен (data.json в том же репозитории) ---------- */
var G={w:[],ov:{},ok:false,sha:null};
var TY={'2/2':[2,2],'3/3':[3,3],'4/2':[4,2],'5/2':[5,2]};
var KZH={fixed:[[1,1],[1,2],[1,7],[3,8],[3,21],[3,22],[3,23],[5,1],[5,7],[5,9],[7,6],[8,30],[10,25],[12,16]],extra:{2026:[[5,27]]},cache:{}};
function dnum(s){var p=s.split('-');return Math.floor(Date.UTC(+p[0],+p[1]-1,+p[2])/864e5)}
function wdOf(n){return new Date(n*864e5).getUTCDay()}
function wkend(n){var x=wdOf(n);return x===0||x===6}
function kzYear(y){if(KZH.cache[y])return KZH.cache[y];
  var l=KZH.fixed.concat(KZH.extra[y]||[]).map(function(a){return dnum(y+'-'+pad(a[0])+'-'+pad(a[1]))}).sort(function(a,b){return a-b}),own={},set={};
  l.forEach(function(n){if(!wkend(n))own[n]=1});
  l.forEach(function(n){if(!wkend(n)){set[n]=1;return}var m=n+1;while(wkend(m)||own[m]||set[m])m++;set[m]=1});
  return KZH.cache[y]=set}
function nIso(n){var x=new Date(n*864e5);return x.getUTCFullYear()+'-'+pad(x.getUTCMonth()+1)+'-'+pad(x.getUTCDate())}
/* свои выходные и переносы из «Режима работы»: closed — сервис закрыт, hol — выходной у пятидневки, work — рабочий день у пятидневки, short — сокращённый день */
function cDay(n){var d=G.days&&G.days[typeof n==='number'?nIso(n):n];return d||null}
function isHol(n){var cd=cDay(n);if(cd&&(cd.t==='hol'||cd.t==='closed'))return true;if(cd&&cd.t==='work')return false;return !!kzYear(new Date(n*864e5).getUTCFullYear())[n]}
function MD(){var c=state.cfg,m=G.mode||{},b=c.brk||[780,810];return{open:m.open!=null?m.open:c.open,day:m.day!=null?m.day:1080,duty:m.duty!=null?m.duty:c.close,brk:m.brk||[b[0],b[b.length-1]+30],cap:m.cap||c.cap}}
function CF(){var c=state.cfg,m=MD(),b=[],x;for(x=m.brk[0];x<m.brk[1];x+=30)b.push(x);return{posts:c.posts,step:30,open:m.open,close:m.duty,cap:m.cap,brk:b,cu:c.cu}}
function gNorm(w){if(!w.type)w.type='4/2';if(w.type==='2/3')w.type='2/2';if(w.type==='2/2')w.duty=[];if(!w.duty)w.duty=w.type==='4/2'?[1,4]:[];if(!w.dept)w.dept='of';return w}
function gBase(w,day){var t=TY[w.type]||TY['4/2'],c=t[0]+t[1],n=((day-dnum(w.start))%c+c)%c,cd=cDay(day);if(cd&&cd.t==='closed')return 0;
  if(w.type==='5/2'&&w.cal!==false){if(cd&&cd.t==='work')return 1;var wd=wdOf(day);return wd>0&&wd<6&&!isHol(day)?1:0}
  return n<t[0]?((w.duty||[]).indexOf(n+1)>=0&&w.type!=='2/2'?2:1):0}
function gVal(w,day){var o=G.ov[w.id+'|'+day];return o!==undefined?o:gBase(w,day)}
var GL={0:'выходной',3:'обучение',4:'отпуск',5:'командировка',6:'больничный'};
/* Кто из мастеров поста на смене в этот день и до какого часа пост открыт */
function postAvail(p,date){
  var cd=G.ok&&cDay(date);if(p&&cd&&cd.t==='closed')return{free:false,open:false,why:'сервис закрыт'+(cd.n?' ('+cd.n+')':'')};
  if(!p||!G.ok||!(p.emp&&p.emp.length))return{free:true};
  var day=dnum(date),who=[],why=[],ids=[],offs=[],duty=false,found=0;
  p.emp.forEach(function(id){var w=G.w.filter(function(x){return x.id===id})[0];if(!w)return;found++;
    var v=gVal(w,day);
    if(v===1||v===2||(v===3&&gBase(w,day)!==0)){who.push(w.name);ids.push(w.id);if(v===2)duty=true}
    else{why.push(w.name+' — '+(GL[v]||'не на смене'));offs.push({id:w.id,name:w.name,st:GL[v]||'не на смене'})}});
  if(!found)return{free:true};
  if(!who.length)return{free:false,open:false,why:why.join(', '),offs:offs};
  var M=MD(),end=duty?M.duty:M.day;if(cd&&cd.t==='short'&&cd.end)end=Math.min(end,cd.end);
  return{free:false,open:true,who:who,ids:ids,end:end,duty:duty&&end>M.day,short:cd&&cd.t==='short'?cd.end:0};
}
function dutyPosts(date){var r=[];state.cfg.posts.forEach(function(p){var a=postAvail(p,date);if(!a.free&&a.open&&a.duty)r.push(p.name+' ('+a.who.join(', ')+')')});return r}
function notWorking(b,a){return a&&!a.free&&(!a.open||b.start+b.len>a.end)}
function setGraph(d,sha){var c=d&&d.cfg;if(!c||!c.w)return false;G.w=c.w.map(gNorm);G.ov=d.ov||{};G.mode=c.mode||null;G.days=c.days||{};G.ok=true;G.sha=sha||null;return true}
function loadGraphCache(){try{var o=JSON.parse(localStorage.getItem('zap-graph')||'null');if(o)setGraph(o.d,o.sha)}catch(e){}}
var gLoading=false;
function sib(id){try{if(window.parent!==window){var f=parent.document.getElementById(id);return f&&f.contentWindow}}catch(e){}return null}
/* внутри общей страницы график берём прямо из вкладки «График смен» — он всегда свежий */
var gSib='';
function sibGraph(){var g=sib('fg');try{if(g&&g.remoteReady&&g.exportData){var d=g.exportData(),sg=JSON.stringify(d.cfg.w)+JSON.stringify(d.ov)+JSON.stringify(d.cfg.mode||0)+JSON.stringify(d.cfg.days||0);if(sg!==gSib){gSib=sg;if(setGraph(d,'sib')&&KEY&&appVisible())rerender()}return true}}catch(e){}return false}
async function loadGraph(){
  if(sibGraph())return;
  if(gLoading)return;gLoading=true;
  try{
    var j=await ghFile('data.json');
    /* график зашифрован тем же ключом, что и записи */
    if(j.exists&&j.data&&j.data.ct){if(!KEY){gLoading=false;return}j.data=await decryptObj(j.data,KEY)}
    if(j.exists){
      if(j.sha!==G.sha){var d=j.data;if(setGraph(d,j.sha)){try{localStorage.setItem('zap-graph',JSON.stringify({sha:j.sha,d:d}))}catch(e){}if(KEY&&document.getElementById('app').style.display!=='none')rerender()}}}
  }catch(e){}
  gLoading=false;
}
/* GitHub перестал принимать токен, с которым устройство работало (токен удалили или истёк срок): данные на устройстве
   закрываем — стираем ключ, сохранённую копию и токен, на экран входа. Не трогаем только что введённый токен, который
   ещё ни разу не сработал (опечатка): tokNew. */
var tokNew=false,TOKLOST='GitHub больше не принимает токен этого устройства — его удалили или закончился его срок. Данные на этом устройстве закрыты. Введите новый токен ниже и войдите заново.';
function authLost(){if(!token||tokNew)return;
  token='';tokBad=false;repoOk=false;canWrite=false;clearTimeout(syncTimer);syncTimer=null;clearTimeout(retryTimer);dirty=false;
  apexTokenDel();dropKey();state=emptyState();REV++;remoteFile=null;remoteSha=null;remoteReady=false;conn='need';stMsg='';
  showLock(TOKLOST);setSt()}
function handleErr(e){var c=e&&e.code;stMsg='';if(c==='auth'){conn='bad';canWrite=false;if(token&&!tokNew)setTimeout(authLost,0)}else if(c==='notoken'){conn='need';canWrite=false}else if(c==='noaccess'){conn='noacc';canWrite=false}else if(c==='ro'){conn='ro';canWrite=false}else if(c==='rate')conn='rate';else conn=remoteReady?'err':'slow'}
async function absorb(f){
  if(rvCheck(f))return false;
  if(f.plain||!f.u){
    /* в репозитории ещё открытый файл: пока защита не включена — экран включения, иначе вливаем его записи в зашифрованные */
    if(!KEY||!UID){showLock();return false}
    var ps;try{ps=await decryptObj(f,null)}catch(e){ps=null}
    if(ps&&ps.b){ps.cfg=normCfg(ps.cfg);ps.users={};state=merge(state,ps)}
    dirty=true;cacheLocal();return true;
  }
  if(!KEY||!UID||f.salt!==SALT){dropKey();showLock();return false}
  if((f.kid||'')!==KID){dropKey();state=emptyState();showLock('Разработчик сменил ключ данных. Войдите заново своим паролем.');return false}
  var rs;
  try{rs=await decryptObj(f,KEY)}catch(e){dropKey();showLock();return false}
  rs.cfg=normCfg(rs.cfg);rs.users=rs.users||{};
  var fixed=fixFuture(rs)+fixFuture(state);
  if(me()){var cq=cfMerge(state,rs);if(cq.length){CFQ=CFQ.concat(cq);setTimeout(cfShow,300)}}
  var m=merge(state,rs);
  dirty=fixed>0||canon(m)!==canon(rs);
  state=m;arcFix();REV++;
  if(!me()){var gone=state.users[UID];dropKey();state=emptyState();showLock(gone?'Ваш пользователь удалён. Обратитесь к разработчику.':'');return false}
  cacheLocal();applyPerm();
  return true;
}
async function pull(){
  loadGraph();
  if(syncing||syncTimer)return;
  try{
    var g=await ghGet();
    tokNew=false;
    if(g.exists&&rvCheck(g.data))return;
    if(!g.exists){remoteSha=null;remoteFile=null;remoteReady=true;if(!KEY||!UID)showLock();setSt();return}
    remoteReady=true;
    if(g.sha!==remoteSha||!KEY){
      remoteSha=g.sha;remoteFile=g.data;
      if(!KEY||!UID){showLock();setSt();return}
      if(!(await absorb(g.data))){setSt();return}
      openApp();rerender();
      if(dirty)schedSync();
    }
    if(tokBad){canWrite=false;conn='bad'}else conn=canWrite?'ok':'ro';stMsg='';
  }catch(e){handleErr(e);if(!KEY&&!remoteFile){showLock();if(conn!=='bad'&&conn!=='need'&&conn!=='noacc'){clearTimeout(retryTimer);retryTimer=setTimeout(function(){pull().then(function(){if(!KEY)showLock()})},8000)}}}
  setSt();
}
function schedSync(){if(!canWrite||!KEY)return;clearTimeout(syncTimer);syncTimer=setTimeout(function(){syncTimer=null;syncNow()},800)}
async function syncNow(){
  if(!canWrite||!KEY||!dirty)return;
  if(syncing){syncAgain=true;return}
  syncing=true;conn='saving';setSt();var failed=false;
  try{
    var tries=0;
    for(;;){
      try{
        purge(state);
        var snap=canon(state),f=await encryptObj(state,KEY,SALT);
        remoteSha=await ghPut(f,remoteSha);remoteFile=f;
        if(canon(state)===snap)dirty=false;
        break;
      }catch(e){
        if(e&&e.code==='conflict'&&tries++<3){var g=await ghGet();if(g.exists){remoteSha=g.sha;remoteFile=g.data;if(!(await absorb(g.data)))throw{code:'locked'};dirty=true;rerender()}else remoteSha=null;continue}
        throw e;
      }
    }
    conn='ok';stMsg='';
  }catch(e){failed=true;if(e&&e.code!=='locked')handleErr(e)}
  syncing=false;setSt();
  if(failed){if(conn!=='bad'&&conn!=='need'&&conn!=='noacc'&&conn!=='ro'&&KEY){clearTimeout(retryTimer);retryTimer=setTimeout(syncNow,6000)}}
  else if(syncAgain||dirty){syncAgain=false;schedSync()}
}
/* REV растёт при каждом изменении данных — по нему карточка клиента понимает, что пора пересобрать список клиентов */
var REV=0;
function commit(){REV++;dirty=true;cacheLocal();schedSync();rerender()}
function applyPerm(){var B=document.body.classList,w=canWrite&&KEY;
  ['wa','tpl','load','mday','move','zrep','card','rem','fb'].forEach(function(k){B.toggle('f-'+k,feat(k))});B.toggle('f-jr',!!(me()&&me().role==='owner'));if(typeof jrOpen!=='undefined'&&jrOpen&&!B.contains('f-jr'))closeJr();B.toggle('f-card',feat('card')&&!noCli());if(typeof renderCnt==='function'&&appVisible())renderCnt();B.toggle('f-row',feat('load')||feat('zrep')||(feat('card')&&!noCli())||feat('rem')||(feat('tpl')&&w&&can('set')));
  B.toggle('no-load',!can('edit'));if(typeof ldOpen!=='undefined'&&ldOpen&&!can('edit')){ldOpen=false;applyLdBox()}
  B.toggle('no-edit',!(w&&can('edit')));B.toggle('no-del',!(w&&can('del')));B.toggle('no-set',!(w&&can('set')));B.toggle('no-users',!(w&&can('users')));
  var rn=document.getElementById('roNote');if(rn)rn.style.display=KEY&&!canWrite&&(can('edit')||can('set')||can('users'))?'':'none';
  document.body.classList.toggle('nocli',noCli());
  var u=me(),mi=document.getElementById('meInfo'),uc=document.getElementById('uChip');if(uc){uc.hidden=!u;if(u){document.getElementById('uB').innerHTML='👤<span class="un"> '+esc(u.name)+'</span> ▾';document.getElementById('uB').title=u.name;document.getElementById('uRole').textContent=u.name+' · '+((ROLES[u.role]||{}).n||'')}}if(mi)mi.innerHTML=u?'👤 <b>'+esc(u.name)+'</b> · '+esc((ROLES[u.role]||{}).n||''):'';
  if(typeof SP!=='undefined'&&SP&&!spOk(SP))spClose();
  if(typeof uOpen!=='undefined'&&uOpen&&!(w&&can('users'))){uOpen=false;applyUBox()}}

/* ---------- экран пароля ---------- */
/* причина выхода (удалён, сменился ключ) держится на экране, пока человек снова не войдёт */
var lockMsg='';
function showLock(msg){apexPing();if(typeof SP!=='undefined'&&SP)spClose();if(msg)lockMsg=msg;else msg=lockMsg;
  document.getElementById('app').style.display='none';document.getElementById('top').style.display='none';document.getElementById('menuB').style.display='none';document.getElementById('menu').style.display='none';document.getElementById('cnt').style.display='none';
  document.getElementById('days').innerHTML='';RS=null;needScroll=true;menuOpen=false;
  var b=document.getElementById('lockBox'),h,was=b.style.display!=='none';b.style.display='';
  var gb=document.getElementById('ghBox');gb.innerHTML='';gb.style.display='none';ghOpen=false;document.getElementById('gToggle').textContent='Синхронизация GitHub ▸';
  var note=msg?'<div class="err" style="margin:0 0 8px">'+esc(msg)+'</div>':'';
  if(remoteFile&&remoteFile.u&&!remoteFile.plain){
    /* вход по имени и паролю; пока в файле нет имён (его ещё не записывала новая версия) — по одному паролю, как раньше */
    var who=remoteFile.u.filter(function(e){return e&&e.n}),byName=who.length&&who.length===remoteFile.u.length,last='';try{last=localStorage.getItem('zap-who')||''}catch(e){}
    who.sort(function(a,c){return a.n.localeCompare(c.n,'ru')});
    h='<h2 style="margin-top:0">Вход</h2>'+note+'<div class="sub">'+(byName?'Выберите себя и введите личный пароль.':'Введите ваш личный пароль.')+' Пароль выдаёт тот, кто управляет пользователями. На этом устройстве его нужно ввести один раз, до выхода.</div>'+
      (byName?'<select id="pwWho" aria-label="Кто входит"><option value="">— выберите себя —</option>'+who.map(function(e){return '<option value="'+esc(e.id)+'"'+(e.id===last?' selected':'')+'>'+esc(e.n)+'</option>'}).join('')+'</select>':'')+
      '<input type="text" class="pwx" spellcheck="false" autocapitalize="off" autocomplete="off" data-lpignore="true" data-1p-ignore id="pw1" placeholder="Личный пароль"><div class="err" id="pwErr"></div><button class="pri" id="pwGo">Войти</button>';
  }else if(!remoteReady){
    var why=conn==='need'?'На этом устройстве не введён токен GitHub. Без него данные не открываются: они хранятся в закрытом хранилище.':conn==='noacc'?'Токен на этом устройстве не даёт доступа к хранилищу данных '+DATA_REPO.owner+'/'+DATA_REPO.repo+'. Нужен новый токен с доступом к нему.':conn==='bad'?'GitHub не принял токен на этом устройстве.':conn==='rate'?'GitHub временно ограничил запросы.':(conn==='slow'||conn==='err')?'Нет связи с GitHub.':'';
    h=why&&(lockMsg===KILLED||lockMsg===TOKLOST)&&conn==='need'?'<h2 style="margin-top:0">'+(lockMsg===KILLED?'Доступ отключён':'Токен больше не действует')+'</h2>'+note+'<button class="pri" id="lkRetry" style="display:none">Повторить</button><div id="ghLock" style="margin-top:12px"></div>':
      why?'<h2 style="margin-top:0">Не удалось загрузить данные</h2>'+note+'<div class="err" style="margin:0 0 8px">'+why+'</div><div class="sub">Проверьте интернет и нажмите «Повторить». Если токен вводили на этом устройстве, его можно ввести заново или удалить ниже.</div><button class="pri" id="lkRetry">Повторить</button><div id="ghLock" style="margin-top:12px"></div>':'<div class="sub" style="margin:0">Загрузка…</div>';
  }else if(canWrite){
    h='<h2 style="margin-top:0">Включаем защиту данных</h2>'+note+'<div class="sub">'+(remoteFile?'Сейчас записи клиентов хранятся в репозитории открыто. ':'Записей пока нет. ')+'Укажите своё имя и придумайте пароль: вы станете разработчиком — будете добавлять сотрудников, выдавать им роли и личные пароли. После этого записи будут зашифрованы. Если пароль разработчика потерять, восстановить его нельзя.</div><label for="pwName">Ваше имя, как будет видно в записях</label><input type="text" id="pwName" maxlength="40" placeholder="Например, Иванов А." autocomplete="name"><input type="text" class="pwx" spellcheck="false" autocapitalize="off" data-lpignore="true" data-1p-ignore id="pw1" placeholder="Пароль разработчика, не короче 12 символов" autocomplete="off"><input type="text" class="pwx" spellcheck="false" autocapitalize="off" data-lpignore="true" data-1p-ignore id="pw2" placeholder="Повторите пароль" autocomplete="off"><div class="err" id="pwErr"></div><button class="pri" id="pwNew">Включить защиту</button>';
  }else{
    h='<h2 style="margin-top:0">Защита данных ещё не включена</h2>'+note+'<div class="sub">Откройте страницу на устройстве, где введён токен GitHub, или введите токен ниже: появится шаг включения защиты.</div><div id="ghLock"></div>';
  }
  /* экран входа перерисовывается при каждой проверке связи (раз в минуту, при возврате в окно): если он не изменился —
     не трогаем, иначе сохраняем выбранное имя и набранный пароль (раньше имя перескакивало на прошлого, а пароль стирался) */
  if(was&&b._h===h)return;
  var ow=document.getElementById('pwWho'),op=document.getElementById('pw1'),oa=document.activeElement,keep=was&&b._h?{w:ow&&ow.value,p:op&&op.value,f:oa&&b.contains(oa)?oa.id:''}:null;
  b.innerHTML=h;b._h=h;pwEye(b);
  if(keep){var nw0=document.getElementById('pwWho'),np=document.getElementById('pw1');if(nw0&&keep.w&&[].some.call(nw0.options,function(o){return o.value===keep.w}))nw0.value=keep.w;if(np&&keep.p)np.value=keep.p}
  var go=document.getElementById('pwGo'),nw=document.getElementById('pwNew'),p1=document.getElementById('pw1'),pn=document.getElementById('pwName');
  if(nw&&p1)pwMeter(p1,function(){return 'owner'});
  var pwh=document.getElementById('pwWho');
  if(p1){var kf=keep&&keep.f&&document.getElementById(keep.f);(kf||pn||(pwh&&!pwh.value?pwh:p1)).focus();p1.addEventListener('keydown',function(e){if(e.key==='Enter')(go||nw).click()})}
  if(pwh)pwh.addEventListener('change',function(){if(pwh.value)p1.focus()});
  if(go)go.onclick=async function(){
    var pw=p1.value,err=document.getElementById('pwErr'),sel=document.getElementById('pwWho');
    if(sel&&!sel.value){err.textContent='Выберите себя в списке';sel.focus();return}
    if(!pw){err.textContent='Введите пароль';return}
    go.disabled=true;err.textContent='Проверяю…';
    try{var K=pwKeys(pw,remoteFile.salt),r;
      if(sel){var e1=remoteFile.u.filter(function(x){return x&&x.id===sel.value})[0],o1=e1?await openEntry(await K(e1),e1):null;
        if(o1&&o1.open&&!o1.key){err.textContent='Пароль верный, но новый ключ данных вам не выдан. Попросите разработчика задать вам новый пароль.';go.disabled=false;return}
        r=o1&&o1.key?{id:e1.id,key:o1.key,legacy:!!o1.legacy}:null;
        try{localStorage.setItem('zap-who',sel.value)}catch(x){}}
      else r=await unwrapWith(K,remoteFile.u);
      if(!r){jrBad(sel?(sel.options[sel.selectedIndex]||{}).text:'');err.textContent='Неверный пароль'+(remoteFile.kid?'. Если ключ данных недавно сменили, попросите разработчика задать вам новый пароль.':'');go.disabled=false;return}
      p1.value='';await storeKey(r.key,remoteFile.salt,r.id,remoteFile.kid);state=emptyState();
      if(!(await absorb(remoteFile)))return;
      dirty=false;openApp();rerender();jrLogin();
      /* вошёл по старой защите — сразу переводим на новую (пароль как раз есть) */
      if(r.legacy&&canWrite&&!tokBad&&me()){upAsked=true;if(!(await setUserPw(UID,pw)))commit()}else await kdUp(pw);if(tokBad){canWrite=false;conn='bad'}else conn=canWrite?'ok':'ro';setSt()}
    catch(e){err.textContent='Не получилось войти: '+(e&&e.message||'ошибка');go.disabled=false}
  };
  if(nw)nw.onclick=async function(){
    var name=(pn.value||'').trim(),a=p1.value,c=document.getElementById('pw2').value,err=document.getElementById('pwErr');
    if(!name){err.textContent='Укажите имя';pn.focus();return}
    var wk=pwWeak(a,'owner');if(wk){err.textContent=wk;return}
    if(a!==c){err.textContent='Пароли не совпадают';return}
    nw.disabled=true;err.textContent='Включаю защиту…';
    try{
      var data=emptyState();
      if(remoteFile&&remoteFile.plain){var ps=await decryptObj(remoteFile,null);if(ps&&ps.b){data=ps;data.cfg=normCfg(data.cfg)}}
      data.users={};
      var dk=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']),salt=b64(crypto.getRandomValues(new Uint8Array(16))),id=uid(),w=await userKeys(a,salt,dk,id);
      data.users[id]=Object.assign({id:id,name:name,role:'owner',u:now()},w.f);
      if(!data.cfg.cu)data.cfg.cu=now();
      await storeKey(dk,salt,id,'');state=data;dirty=true;openApp();rerender();await syncNow()}
    catch(e){err.textContent='Не получилось: '+(e&&e.message||'ошибка');nw.disabled=false}
  };
  if(document.getElementById('ghLock'))renderGh(document.getElementById('ghLock'));
  var lr=document.getElementById('lkRetry');if(lr)lr.onclick=function(){conn='connecting';setSt();showLock();pull().then(function(){if(!KEY)showLock()})};
}
function openApp(){apexPing();var was=appVisible();applyPerm();setTimeout(setSt,0);var lb=document.getElementById('lockBox');lb.style.display='none';lb.innerHTML='';lb._h='';document.getElementById('app').style.display='';document.getElementById('top').style.display='';document.getElementById('menuB').style.display='';applyMenu();if(!was)needScroll=true}

