/* Запись на сервис — требования к паролю; пользователи; устройства и токены; окна разделов меню; смена ключа данных; доступ к функциям; свой пароль; чип пользователя.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */
/* ---------- требования к новому паролю и индикатор надёжности ----------
   Не короче 7 символов; не один и тот же символ много раз; не из списка самых распространённых паролей,
   не ряд клавиатуры или алфавита («1234567», «qwertyui», «йцукенг», «abcdefg») и не дата («01011990»). */
var PW_MIN=7,PW_COMMON=('password password1 password12 password123 passw0rd p@ssw0rd p@ssword qwerty123 qwerty1234 qwerty12 qwe12345 qweasdzxc qazwsxedc '+
  '1q2w3e4r 1q2w3e4r5t 1q2w3e4r5t6y q1w2e3r4 q1w2e3r4t5 1qaz2wsx zaq12wsx 1qazxsw2 zaq1xsw2 qwer1234 1234qwer asdf1234 1234asdf abc12345 abcd1234 '+
  'a1b2c3d4 iloveyou princess sunshine football baseball welcome welcome1 letmein1 admin123 administrator monkey123 dragon123 master123 superman '+
  'trustno1 starwars 123123123 1231234 12341234 123454321 1234554321 11223344 112233445566 147258369 159753456 789456123 741852963 123qwe123 '+
  'пароль123 пароль1234 парольпароль привет123 любовь123 автосервис apex1234 apexauto').split(' '),
  PW_ROWS=['01234567890','qwertyuiop','asdfghjkl','zxcvbnm','qazwsxedcrfvtgbyhnujmikolp','abcdefghijklmnopqrstuvwxyz','йцукенгшщзхъ','фывапролджэ','ячсмитьбю','абвгдеёжзийклмнопрстуфхцчшщъыьэюя'];
/* разработчик, директор и руководитель сервиса управляют пользователями и настройками — им пароль длиннее.
   Требование к новым паролям; действующие продолжают работать */
var PW_STRONG=['owner','dir','head'],PW_MIN_STRONG=12;
function pwMin(role){return PW_STRONG.indexOf(role)>=0?PW_MIN_STRONG:PW_MIN}
function pwWeak(v,role){v=String(v||'');var l=v.toLowerCase(),mn=pwMin(role);
  if(v.length<mn)return mn>PW_MIN?'Для роли «'+(ROLES[role]||{}).n+'» пароль должен быть не короче '+mn+' символов':'Пароль должен быть не короче '+mn+' символов';
  if(/^(.)\1+$/.test(v))return 'Пароль из одного повторяющегося символа слишком простой';
  if(/^(.{1,3})\1+$/.test(v))return 'Пароль из повторяющегося кусочка («'+v.match(/^(.{1,3})\1+$/)[1]+'…») слишком простой';
  if(PW_COMMON.indexOf(l)>=0)return 'Этот пароль слишком распространённый — его подбирают первым';
  if(PW_ROWS.some(function(r){return r.indexOf(l)>=0||r.split('').reverse().join('').indexOf(l)>=0}))return 'Ряд клавиш или букв подряд подбирают первым — придумайте другой пароль';
  if(/^(0[1-9]|[12]\d|3[01])[.\-\/]?(0[1-9]|1[0-2])[.\-\/]?(19|20)\d\d$/.test(v)||/^(19|20)\d\d[.\-\/]?(0[1-9]|1[0-2])[.\-\/]?(0[1-9]|[12]\d|3[01])$/.test(v))return 'Дату (например, день рождения) легко угадать — придумайте другой пароль';
  return ''}
/* 0 — не подходит, 1 слабый, 2 средний, 3 хороший, 4 надёжный */
function pwScore(v,role){if(pwWeak(v,role))return 0;var c=[/[a-zа-яё]/,/[A-ZА-ЯЁ]/,/\d/,/[^a-zа-яёA-ZА-ЯЁ\d]/].filter(function(r){return r.test(v)}).length,L=v.length;
  return Math.max(1,Math.min(4,(L>=10)+(L>=14)+(c>=2)+(c>=3)+(c>=4)))}
var PW_LVL=[['не подходит','var(--danger)'],['слабый','var(--danger)'],['средний','var(--warn)'],['хороший','var(--ok)'],['надёжный','var(--ok)']];
/* индикатор под полем нового пароля */
function pwMeter(inp,roleFn){if(!inp)return;var w=inp.parentNode&&inp.parentNode.classList.contains('pww')?inp.parentNode:inp,m=w.nextElementSibling;
  if(!m||!m.classList.contains('pwmeter')){m=document.createElement('div');m.className='pwmeter';m.innerHTML='<div class="bar"><i></i></div><span></span>';w.parentNode.insertBefore(m,w.nextSibling)}
  function upd(){var v=inp.value,r=roleFn?roleFn():'',k=pwScore(v,r),e=pwWeak(v,r);m.style.display=v?'':'none';var i=m.querySelector('i');i.style.width=(k?k*25:8)+'%';i.style.background=PW_LVL[k][1];
    m.querySelector('span').textContent='Надёжность: '+PW_LVL[k][0]+(e?' — '+e.charAt(0).toLowerCase()+e.slice(1):k<3?' — добавьте длины, цифр, заглавных букв или знаков':'')}
  inp.addEventListener('input',upd);m._upd=upd;upd();return m}
function pwMeterOff(inp){var w=inp.parentNode&&inp.parentNode.classList.contains('pww')?inp.parentNode:inp,m=w.nextElementSibling;if(m&&m.classList.contains('pwmeter'))m.remove()}
function pwDialog(title,o){o=o||{};return new Promise(function(res){
  var m=document.getElementById('pwM'),i0=document.getElementById('pwI0'),i1=document.getElementById('pwI'),i2=document.getElementById('pwI2'),er=document.getElementById('pwE'),ok=document.getElementById('pwOk'),no=document.getElementById('pwNo');
  document.getElementById('pwT').textContent=title;var pb=document.getElementById('pwB');pb.textContent=o.body||'';pb.hidden=!o.body;if(o.okT)ok.textContent=o.okT;if(o.noT)no.textContent=o.noT;i0.value='';i1.value='';i2.value='';er.textContent='';
  i0.placeholder=o.old?'Текущий пароль':'Старый пароль';pwDisp(i0,o.old?'':'none');pwDisp(i2,o.two?'':'none');pwDisp(i1,o.info?'none':'');[i0,i1,i2].forEach(pwHide);i1.placeholder=o.ph||(o.old?'Новый пароль (пусто — убрать пароль)':'Пароль');no.style.display=o.info&&!o.ask?'none':'';
  if(o.meter)pwMeter(i1,o.role?function(){return o.role}:null);else pwMeterOff(i1);
  m.hidden=false;setTimeout(function(){(o.info?ok:o.old?i0:i1).focus()},30);
  function done(v){m.hidden=true;pwMeterOff(i1);no.style.display='';ok.textContent='OK';no.textContent='Отмена';pb.hidden=true;pwDisp(i1,'');ok.onclick=no.onclick=m.onkeydown=null;res(v)}
  async function submit(){var v=i1.value;er.textContent='';if(o.info){done(true);return}
    if(o.old&&!i0.value){er.textContent='Введите старый пароль';return}
    if(o.two&&v!==i2.value){er.textContent='Пароли не совпадают';return}
    ok.disabled=true;try{var e=o.check?await o.check(v,i0.value):'';if(e){er.textContent=e;ok.disabled=false;return}}catch(x){er.textContent='Не получилось проверить пароль';ok.disabled=false;return}
    ok.disabled=false;done(v)}
  ok.onclick=submit;no.onclick=function(){done(null)};
  m.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();submit()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(o.esc!==undefined?o.esc:null)}};
})}
/* ---------- пользователи (только разработчик) ---------- */
/* ---------- устройства и токены ----------
   Каждое устройство с токеном записывает себя в данные (зашифрованно): имя пользователя (по нему же назван токен в GitHub),
   кто на нём последний входил, до какого числа действует токен и когда устройство последний раз синхронизировалось.
   Владелец видит список в «Пользователях», по строке на пользователя (счётчик — сколько у него устройств).
   Сам токен устройство кладёт в данные ещё и зашифрованным на открытые ключи владельцев (tk): прочитать его может
   только владелец своим паролем — чтобы кнопкой «Удалить токен» отозвать его в GitHub (POST /credentials/revoke).
   «Удалить токен» помечает устройства пользователя kill; их номера лежат в файле открыто (rv), и устройство, увидев
   свой номер, стирает у себя токен и ключ данных и тоже просит GitHub отозвать токен.
   Срок токена браузер у GitHub узнать не может (GitHub не отдаёт его страницам) — его вводят вместе с токеном. */
var DEV_ID=(function(){var i='';try{i=localStorage.getItem('apex-dev-id')||'';if(!i){i='d'+uid();localStorage.setItem('apex-dev-id',i)}}catch(e){}return i})();
function devKind(){return devName().replace(/ · \d+px$/,'')}
/* название и срок, введённые на этом устройстве, ждут записи в данные (apex-dev); потом их меняют только в данных */
function devPending(){try{return JSON.parse(localStorage.getItem('apex-dev')||'null')}catch(e){return null}}
function devSetPending(o){try{localStorage.setItem('apex-dev',JSON.stringify(o))}catch(e){}}
function devMine(){return (state.dv||{})[DEV_ID]}
/* токен — зашифрованно на открытый ключ каждого владельца; f — отпечаток токена (по нему видно, что токен тот же) */
var TKF={};
async function tokFp(t){if(!t)return '';if(!TKF[t])TKF[t]=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(t))).slice(0,9));return TKF[t]}
function ownerPubs(){var r={},us=state.users||{},k;for(k in us)if(!us[k].del&&us[k].role==='owner'&&us[k].pub)r[k]=us[k].pub;return r}
function tkFresh(w,o){var a=Object.keys(w||{}),b=Object.keys(o);return a.length===b.length&&b.every(function(k){return w[k]&&w[k].x===o[k].x.slice(0,10)})}
async function tokSeal(t,o){var w={},k;for(k in o){var e=await crypto.subtle.generateKey(EC,true,['deriveBits']),kk=await kwKey(e.privateKey,await pubImp(o[k]),'apex-tok-v1'),ej=await crypto.subtle.exportKey('jwk',e.publicKey),c=await aesEnc(kk,enc.encode(t));
  w[k]={x:o[k].x.slice(0,10),eph:{x:ej.x,y:ej.y},iv:c.iv,ct:c.ct}}return w}
async function myPriv(pw){var u=me();if(!u||!u.pk)return null;try{return await crypto.subtle.importKey('pkcs8',await aesDec(await deriveKey(pw,SALT,entryOf(UID,u)),u.piv,u.pk),EC,false,['deriveBits'])}catch(e){return null}}
async function tokOpen(priv,tk){var m=tk&&tk.w&&tk.w[UID];if(!m)return '';try{return dec.decode(await aesDec(await kwKey(priv,await pubImp(m.eph),'apex-tok-v1'),m.iv,m.ct))}catch(e){return ''}}
/* отозвать токены в GitHub. Запрос без авторизации (так требует GitHub), не больше 60 в час с одного адреса;
   ok — GitHub принял (202), bad — не признал токен (422), err — нет связи. Владельцу токена GitHub пришлёт письмо. */
async function ghRevoke(list){try{var r=await fetch('https://api.github.com/credentials/revoke',{method:'POST',headers:{Accept:'application/vnd.github+json','Content-Type':'application/json'},body:JSON.stringify({credentials:list}),cache:'no-store',credentials:'omit'});return r.status===202?'ok':r.status===422?'bad':'err'}catch(e){return 'err'}}
var devBusy=false;
async function devTick(){if(devBusy||!DEV_ID||!KEY||!me()||!canWrite||!remoteReady||tokBad||!token)return;
  /* имя в списке — имя вошедшего сотрудника (по нему же называют токен в GitHub); auto — имя не вводили вручную, следует за входом */
  var dv=state.dv=state.dv||{};if(dv[DEV_ID]&&dv[DEV_ID].kill)return;
  var d=dv[DEV_ID]&&!dv[DEV_ID].del?dv[DEV_ID]:null,P=devPending(),auto=P&&P.n?P.n===me().name:!d||d.auto||d.n===d.k,n=auto?me().name:(P&&P.n)||d.n,exp=P&&P.exp!==undefined?P.exp:(d&&d.exp)||'';
  devBusy=true;
  try{var t=token,fp=await tokFp(t),o=ownerPubs(),ok=d&&d.tk&&d.tk.f===fp&&tkFresh(d.tk.w,o);
    if(d&&!P&&ok&&d.who===UID&&d.k===devKind()&&d.n===n&&now()-(d.seen||0)<6*36e5)return;
    var w=ok?d.tk.w:await tokSeal(t,o);
    dv=state.dv=state.dv||{};if((dv[DEV_ID]&&dv[DEV_ID].kill)||t!==token||!KEY||!me())return;
    dv[DEV_ID]={n:String(n).slice(0,60),auto:auto,exp:devExpOk(exp)?exp:'',who:UID,wn:me().name,k:devKind(),seen:now(),u:now(),tk:{f:fp,w:w}};
    try{localStorage.removeItem('apex-dev')}catch(e){}commit()}
  catch(e){}finally{devBusy=false}}
/* владелец удалил токен этого устройства: стираем токен и ключ, просим GitHub отозвать токен, новое имя устройства */
var KILLED='Владелец отключил это устройство: токен GitHub и ключ данных с него удалены. Если это ошибка — попросите владельца выдать новый токен и введите его ниже.';
function rvCheck(f){if(!DEV_ID||!f||!Array.isArray(f.rv)||f.rv.indexOf(DEV_ID)<0)return false;devKill();return true}
function devKill(){var t=token;
  token='';tokBad=false;repoOk=false;canWrite=false;clearTimeout(syncTimer);syncTimer=null;dirty=false;
  if(t)ghRevoke([t]);
  apexTokenDel();dropKey();state=emptyState();REV++;remoteFile=null;remoteSha=null;remoteReady=false;conn='need';stMsg='';
  try{localStorage.removeItem('apex-dev');DEV_ID='d'+uid();localStorage.setItem('apex-dev-id',DEV_ID)}catch(e){}
  showLock(KILLED);setSt()}
setInterval(devTick,30000);
/* сколько дней осталось токену (по дате «до», включительно): null — срок не указан */
/* дата срока: полная и правдоподобная (браузер считает «0002» годом, пока год вводят по цифре) */
function devExpOk(v){return /^\d{4}-\d\d-\d\d$/.test(v||'')&&+v.slice(0,4)>=2020&&+v.slice(0,4)<=2100}
function devDays(exp){if(!devExpOk(exp))return null;var e=new Date(exp+'T23:59:59').getTime();return Math.floor((e-now())/864e5)}
function devExpTxt(exp){var d=devDays(exp);if(d===null)return 'срок не указан';var t=exp.slice(8,10)+'.'+exp.slice(5,7)+'.'+exp.slice(0,4);return d<0?'истёк '+t:d<=14?'до '+t+' · осталось '+(d+1)+' дн.':'до '+t}
function devList(){var dv=state.dv||{};return Object.keys(dv).filter(function(k){return !dv[k].del}).map(function(k){return Object.assign({id:k},dv[k])}).sort(function(a,b){return (b.seen||0)-(a.seen||0)})}
/* по строке на пользователя: устройства с одним именем (один токен на нескольких устройствах) — вместе */
function devKey(x){return String(x.n||'').trim().toLowerCase()}
function devGroups(){var g={},r=[];devList().forEach(function(x){var k=devKey(x);if(!g[k]){g[k]={k:k,n:x.n,L:[]};r.push(g[k])}g[k].L.push(x)});
  r.forEach(function(G){var e=G.L.map(function(x){return x.exp}).filter(devExpOk).sort();G.exp=e[0]||'';G.me=G.L.some(function(x){return x.id===DEV_ID})});return r}
function devWord(n){var a=n%10,b=n%100;return n+' '+(a===1&&b!==11?'устройство':a>=2&&a<=4&&(b<12||b>14)?'устройства':'устройств')}
function devWhen(t){return new Date(t||0).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
/* предупреждение для общей страницы (index.html): токен этого устройства скоро истечёт; владельцу — и о других пользователях */
window.tokNotice=function(){if(!KEY||!me())return '';var m=devMine(),d=m&&!m.del?devDays(m.exp):null,t=[];
  if(d!==null&&d<=14)t.push('Токен GitHub на этом устройстве '+(d<0?'истёк':'действует ещё '+(d+1)+' дн.')+'. '+(can('users')?'Выпустите новый в GitHub и введите его':'Попросите владельца выпустить новый и введите его')+' в меню → «Синхронизация GitHub».');
  if(can('users')){var o=devGroups().filter(function(G){var k=devDays(G.exp);return !(G.me&&G.L.length===1)&&k!==null&&k<=14});
    if(o.length)t.push('Скоро перестанут работать токены: '+o.map(function(G){return G.n+' ('+devExpTxt(G.exp)+')'}).join(', ')+'. Список — в «Пользователях».')}
  var bn=bkNotice();if(bn)t.push(bn);
  return t.join(' ')};
function devHtml(){var L=devGroups();if(!L.length)return '';
  return '<details class="acc" id="dvD"'+(dvOpen?' open':'')+'><summary>Устройства и токены · '+L.length+'</summary><div class="sub" style="margin:4px 0 6px">Сотрудник ушёл или потерял телефон — нажмите «Удалить токен»: его устройства сразу отключатся от данных, а сам токен приложение отзовёт в GitHub (нужен ваш пароль). Токен, который приложению неизвестен, удалите в GitHub: Settings → Developer settings → <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Fine-grained tokens</a>.</div>'+
    L.map(function(G){var d=devDays(G.exp),bad=d!==null&&d<=14,us=state.users||{},last=G.L[0],
      wn=[];G.L.forEach(function(x){var u=us[x.who],t=(x.wn||'?')+(u&&!u.del?'':' (удалён)');if(wn.indexOf(t)<0)wn.push(t)});
      var tip=G.L.map(function(x){return '<span>'+esc(x.k||'устройство')+(x.id===DEV_ID?' — это устройство':'')+'<small>входил '+esc(x.wn||'?')+' · был '+devWhen(x.seen)+'</small></span>'}).join('');
      return '<div class="row dvr"><span class="un">'+esc(G.n)+' <span class="dvc" tabindex="0" aria-label="'+esc(G.L.map(function(x){return x.k||'устройство'}).join(', '))+'">'+devWord(G.L.length)+'<span class="tip" role="tooltip">'+tip+'</span></span>'+(G.me?'<small>в том числе это устройство</small>':'')+'<small>входил '+esc(wn.join(', '))+' · был '+devWhen(last.seen)+'</small></span>'+
        '<label class="'+(bad?'bad':'')+'" style="white-space:nowrap">токен '+esc(devExpTxt(G.exp))+' <input type="date" data-dx="'+esc(G.k)+'" value="'+esc(G.exp)+'" title="До какого числа действует токен (видно в GitHub)"></label>'+
        '<button data-dd="'+esc(G.k)+'" class="arm">Удалить токен</button></div>'}).join('')+'<div class="err" id="dvErr"'+(dvOk?' style="color:var(--ok)"':'')+'>'+esc(dvMsg)+'</div></details>'}
function dvErr(t,ok){var e=document.getElementById('dvErr');if(e){e.style.color=ok?'var(--ok)':'';e.textContent=t}}
var uOpen=false,uDelArm=null,uMsg='',dvMsg='',dvOk=false;
function applyUBox(){var t=document.getElementById('uToggle');document.getElementById('uBox').style.display=uOpen?'':'none';if(uOpen)renderUsers();fitMenu()}
/* раздел «Пользователи» закрыли (или всё меню) — его вкладки сворачиваем: при следующем открытии все свёрнуты */
function closeU(){if(SP==='u')return;usrOpen=accOpen=dvOpen=false;if(uOpen){uOpen=false;applyUBox()}}
function roleSel(id,v){return '<select '+id+'>'+ROLE_ORDER.map(function(k){return '<option value="'+k+'"'+(k===v?' selected':'')+'>'+ROLES[k].n+'</option>'}).join('')+'</select>'}
function owners(){var n=0,k;for(k in state.users)if(!state.users[k].del&&state.users[k].role==='owner')n++;return n}
function renderUsers(){
  var ae=document.activeElement;if(ae&&ae.dataset&&ae.dataset.dx!==undefined&&document.getElementById('usr').contains(ae)){usrLater=true;return}
  var us=state.users||{},ids=Object.keys(us).filter(function(k){return !us[k].del}).sort(function(a,b){return ROLE_ORDER.indexOf(us[a].role)-ROLE_ORDER.indexOf(us[b].role)||us[a].name.localeCompare(us[b].name,'ru')});
  var h='<details class="acc" id="usrD" style="margin-top:0;border-top:0;padding-top:0"'+(usrOpen?' open':'')+'><summary>Пользователи · '+ids.length+'</summary><div class="sub" style="margin:4px 0 6px">У каждого свой пароль: по нему видно, кто записал клиента и кто менял карточку. Механикам можно завести одного общего пользователя.</div><div class="ul">';
  ids.forEach(function(k){var u=us[k],self=k===UID;
    var kb=u.pk?(u.kw?'':'<small class="err">нет доступа — задайте новый пароль</small>'):u.w?'<small title="Перейдёт на новую защиту при следующем вводе пароля">старая защита</small>':'<small class="err">нет доступа — задайте новый пароль</small>';
    h+='<div class="row"><span class="un">'+esc(u.name)+(self?'<small>это вы</small>':'')+kb+'</span>'+roleSel('data-ur="'+k+'"'+(self?' disabled':''),u.role)+'<button data-up="'+k+'">Новый пароль</button>'+(self?'':'<button data-ud="'+k+'" class="'+(uDelArm===k?'arm':'')+'">'+(uDelArm===k?'Точно удалить?':'Удалить')+'</button>')+'</div>'});
  h+='</div><div class="row" style="margin-top:8px"><b>Добавить</b></div><div class="row"><input type="text" id="nuName" maxlength="40" placeholder="Имя, например Петров С." style="max-width:220px">'+roleSel('id="nuRole"','sc')+'<input type="text" class="pwx" spellcheck="false" autocapitalize="off" data-lpignore="true" data-1p-ignore id="nuPw" placeholder="Пароль, не короче 7 символов" autocomplete="off" style="max-width:240px"><button id="nuGo" class="pri">Добавить</button></div><div class="err" id="uErr">'+esc(uMsg)+'</div>';
  h+='<div class="sub" style="margin:4px 0 0">Сообщите человеку пароль лично — сменить его он сможет сам через «Сменить мой пароль». Удалённый пользователь больше не войдёт, а на его устройствах произойдёт выход.</div>';
  h+='<div class="row" style="margin-top:10px"><button id="rotGo">Сменить ключ данных</button></div><div class="sub" style="margin:4px 0 0">Новый ключ получат все пользователи из списка, кроме тех, у кого «старая защита» (им потом нужно задать новый пароль). Удалённые сотрудники не смогут прочитать новые данные, даже если сохранили старый ключ или токен. После удаления пользователя предлагается автоматически. На остальных устройствах нужно будет войти заново.</div></details>';
  h+=accHtml();
  h+=devHtml();
  document.getElementById('usr').innerHTML=h;uMsg='';dvMsg='';dvOk=false;pwEye(document.getElementById('usr'));pwMeter(document.getElementById('nuPw'),function(){return fv('nuRole')});
}
function uErr(t,ok){var e=document.getElementById('uErr');if(e){e.style.color=ok?'var(--ok)':'';e.textContent=t}}
async function setUserPw(id,pw){var w;try{w=await userKeys(pw,SALT,KEY,id)}catch(e){return 'Не получилось: '+(e&&e.message||'ошибка')}var u=state.users[id];Object.assign(u,w.f);delete u.iv;delete u.w;u.u=now();return ''}
/* срок токена в списке устройств: сохраняем, когда из поля ушли (или нажали Enter); пока вводят — список не перерисовываем */
var usrLater=false;
document.getElementById('usr').addEventListener('focusout',function(e){var t=e.target;if(t.dataset.dx===undefined||!can('users'))return;
  var G=devGroups().filter(function(g){return g.k===t.dataset.dx})[0],v=t.value;
  if(G&&v!==G.exp){if(v&&!devExpOk(v)){dvErr('Проверьте дату: год — четыре цифры, например '+new Date().getFullYear()+'.');t.value=G.exp;return}
    G.L.forEach(function(x){var id=x.id;delete x.id;state.dv[id]=Object.assign({},x,{exp:v,u:now()})});commit();dvMsg='Срок токена «'+G.n+'» сохранён';dvOk=true}
  setTimeout(function(){var a=document.activeElement;if(!(a&&a.dataset&&a.dataset.dx!==undefined)){usrLater=false;renderUsers()}},0)});
document.getElementById('usr').addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.dataset.dx!==undefined)e.target.blur()});
document.getElementById('uToggle').onclick=function(){spOpen('u')};
/* ---------- «Пользователи» и «Шаблоны сообщений клиенту» открываются отдельным окном поверх страницы (как отчёты) ----------
   Сам раздел (uBox / msBox) на время переносится в окно и возвращается на место в меню при закрытии. */
var SP='',SPH=null,SPT={u:['uBox','Пользователи'],ms:['msBox','Шаблоны сообщений клиенту']};
function spOk(k){return !!(canWrite&&KEY&&(k==='u'?can('users'):feat('tpl')&&can('set')))}
function spOpen(k){if(!SPT[k]||!spOk(k))return;if(SP)spClose();menuOpen=false;applyMenu();
  var b=document.getElementById(SPT[k][0]);SPH=document.createComment('sp');b.parentNode.insertBefore(SPH,b);document.getElementById('spB').appendChild(b);
  SP=k;document.getElementById('spTi').textContent=SPT[k][1];document.getElementById('spRep').hidden=false;
  if(k==='u'){uDelArm=null;uOpen=true;applyUBox()}else{msOpen=true;applyMsBox()}
  document.getElementById('spRep').scrollTop=0;document.getElementById('spX').focus()}
function spClose(){if(!SP)return;var k=SP;SP='';
  if(k==='u')closeU();else{msOpen=false;applyMsBox()}
  var b=document.getElementById(SPT[k][0]);if(SPH&&SPH.parentNode){SPH.parentNode.insertBefore(b,SPH);SPH.remove()}SPH=null;
  document.getElementById('spRep').hidden=true}
document.getElementById('spX').onclick=spClose;
document.addEventListener('keydown',function(e){if(SP&&e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.getElementById('pwM').hidden)spClose()});
document.getElementById('usr').addEventListener('change',function(e){var t=e.target;
  /* роль нового пользователя сменили — пересчитать требования к паролю */
  if(t.id==='nuRole'){var np=document.getElementById('nuPw');if(np){np.placeholder='Пароль, не короче '+pwMin(t.value)+' символов';var w=np.parentNode&&np.parentNode.classList.contains('pww')?np.parentNode:np,mm=w.nextElementSibling;if(mm&&mm._upd)mm._upd()}return}
  if(t.dataset.dx!==undefined)return;
  if(t.dataset.ur===undefined||!can('users'))return;var u=state.users[t.dataset.ur];if(!u)return;
  if(u.role==='owner'&&t.value!=='owner'&&owners()<=1){uErr('Должен остаться хотя бы один разработчик');t.value='owner';return}
  jr('urole',u.name+': '+((ROLES[u.role]||{}).n||u.role)+' → '+((ROLES[t.value]||{}).n||t.value));u.role=t.value;u.u=now();commit();uMsg='Роль «'+u.name+'» изменена'+(pwMin(u.role)>PW_MIN?'. Новый пароль для этой роли — не короче '+pwMin(u.role)+' символов (нынешний продолжает работать)':'');renderUsers();var e2=document.getElementById('uErr');if(e2)e2.style.color='var(--ok)'});
document.getElementById('usr').addEventListener('click',async function(e){var t=e.target.closest('button');if(!t||!can('users'))return;
  if(t.id==='nuGo'){var name=fv('nuName').trim(),role=fv('nuRole'),pw=fv('nuPw');
    if(!name){uErr('Укажите имя');return}
    if(Object.keys(state.users).some(function(k){var u=state.users[k];return !u.del&&u.name.toLowerCase()===name.toLowerCase()})){uErr('Пользователь с таким именем уже есть');return}
    var wk=pwWeak(pw,role);if(wk){uErr(wk);return}
    if(!(await needRaw()))return;t.disabled=true;uErr('Добавляю…',true);
    var id=uid();state.users[id]={id:id,name:name,role:role,u:now()};
    var er=await setUserPw(id,pw);if(er){delete state.users[id];uErr(er);t.disabled=false;return}
    jr('uadd',name+' · '+ROLES[role].n);commit();var _m='Добавлен: '+name+' · '+ROLES[role].n;renderUsers();uErr(_m,true);return}
  if(t.dataset.up){var u=state.users[t.dataset.up];if(!u||!(await needRaw()))return;
    var p=await pwDialog('Новый пароль: '+u.name,{two:true,meter:true,role:u.role,ph:'Новый пароль, не короче '+pwMin(u.role)+' символов',check:async function(v){var wk=pwWeak(v,u.role);if(wk)return wk;return await setUserPw(u.id,v)}});
    if(p!==null){jr('upw',u.name);commit();var _m='Пароль для «'+u.name+'» изменён';renderUsers();uErr(_m,true)}return}
  if(t.dataset.ud){var id2=t.dataset.ud,u2=state.users[id2];if(!u2||id2===UID)return;
    if(u2.role==='owner'&&owners()<=1){uErr('Должен остаться хотя бы один разработчик');return}
    if(uDelArm!==id2){uDelArm=id2;renderUsers();return}
    jr('udel',u2.name+' · '+((ROLES[u2.role]||{}).n||''));state.users[id2]={id:id2,del:true,u:now(),name:u2.name};uDelArm=null;commit();var _m='Удалён: '+u2.name;renderUsers();uErr(_m,true);
    var dvs=devGroups().filter(function(G){return G.L.some(function(x){return x.who===id2})}).map(function(G){return '«'+G.n+'»'});
    rotateFlow('Удалён: '+u2.name+'. '+(dvs.length?'Удалите и его токен: «Удалить токен» у '+dvs.join(', ')+' в «Устройства и токены». ':''));return}
  if(t.dataset.dd){devDrop(t.dataset.dd);return}
  if(t.id==='rotGo'){rotateFlow('');return}
});
/* «Удалить токен»: устройства пользователя (и все, где введён тот же токен) отключаются, токен отзывается в GitHub */
async function devDrop(key){var G=devGroups().filter(function(g){return g.k===key})[0];if(!G||!canWrite||!KEY)return;
  var fps=G.L.map(function(x){return x.tk&&x.tk.f}).filter(Boolean),
    also=devList().filter(function(x){return devKey(x)!==key&&x.tk&&fps.indexOf(x.tk.f)>=0}),all=G.L.concat(also),
    sealed=all.filter(function(x){return x.tk&&x.tk.w&&x.tk.w[UID]}),blind=all.filter(function(x){return !(x.tk&&x.tk.w&&x.tk.w[UID])}),
    self=all.some(function(x){return x.id===DEV_ID}),priv=null;
  var q='Удалить токен «'+G.n+'»? '+devWord(G.L.length)+' сразу отключатся от данных'+(self?' — в том числе это, на котором вы сейчас':'')+'.'+
    (also.length?' Тот же токен введён и у: '+also.map(function(x){return x.n}).filter(function(n,i,a){return a.indexOf(n)===i}).join(', ')+' — они тоже отключатся.':'');
  if(sealed.length&&me().pk){
    if((await pwDialog(q+' Введите свой пароль — приложение откроет токен и отзовёт его в GitHub.',{ph:'Ваш пароль',check:async function(v){priv=await myPriv(v);return priv?'':'Пароль неверный'}}))===null)return}
  else if(!(await pwDialog(q+' Сам токен приложению неизвестен (устройства с прошлой версии приложения) — после этого удалите его в GitHub вручную.',{info:true})))return;
  var toks=[],i,v;if(priv)for(i=0;i<sealed.length;i++){v=await tokOpen(priv,sealed[i].tk);if(v&&toks.indexOf(v)<0)toks.push(v)}
  jr('tok','«'+G.n+'» — '+devWord(all.length)+(toks.length?', отозван в GitHub':''));
  all.forEach(function(x){state.dv[x.id]={del:true,kill:true,n:x.n,who:x.who,u:now()}});
  commit();dvErr('Отключаю устройства…',true);
  /* сначала записываем отметку в данные (своим токеном — он может быть среди удаляемых), потом отзываем */
  for(var w=0;(dirty||syncing||syncTimer)&&w<100;w++)await new Promise(function(r){setTimeout(r,150)});
  var saved=!dirty,res=toks.length?await ghRevoke(toks):'',unk=blind.some(function(x){return !(x.tk&&sealed.some(function(y){return y.tk.f===x.tk.f}))});
  var m=(saved?'Устройства «'+G.n+'» отключены.':'Отметка записана на этом устройстве и уйдёт в GitHub при следующей связи — тогда устройства «'+G.n+'» отключатся.')+' '+
    (res==='ok'?'GitHub отзывает токен (на почту аккаунта придёт письмо об этом).':res==='bad'?'GitHub не узнал токен — возможно, он уже удалён. Проверьте список токенов в GitHub.':res==='err'?'Связаться с GitHub для отзыва не получилось — удалите токен «'+G.n+'» в GitHub вручную (устройства, выйдя на связь, тоже попробуют его отозвать).':'Удалите токен «'+G.n+'» в GitHub вручную.')+
    (res==='ok'&&unk?' Токен с устройств прошлой версии приложению неизвестен — проверьте GitHub.':'');
  if(self){devKill();return}dvMsg=m;dvOk=res==='ok'&&saved&&!unk;renderUsers()}
/* ---------- смена ключа данных (только разработчик) ----------
   Новый ключ выдаётся на открытые ключи пользователей с новой защитой; удалённые и пользователи со старой защитой его не получают.
   Сначала записывается zapis.json (с прежними ключами внутри, state.keys), потом перешифровываются график и архив. */
async function rotateFlow(pre){
  if(!can('users')||!canWrite||!KEY)return;
  var old=Object.keys(state.users).map(function(k){return state.users[k]}).filter(function(u){return !u.del&&u.id!==UID&&!u.pk});
  if(old.length&&!(await pwDialog('Не получат новый ключ (старая защита): '+old.map(function(u){return u.name}).join(', ')+'. Им нужно будет задать новый пароль.',{info:true})))return;
  var pw=await pwDialog(pre+'Сменить ключ данных? Введите свой пароль',{ph:'Ваш пароль',check:async function(v){return await unlockRaw(v)?'':'Пароль неверный'}});
  if(pw===null){uMsg=pre+'Ключ данных не менялся.';renderUsers();return}
  uErr('Меняю ключ данных…',true);
  try{if(!me().pk){var e0=await setUserPw(UID,pw);if(e0)throw new Error(e0)}
    var r=await rotateKey();jr('rot',r.lost.length?'новый ключ не получили: '+r.lost.join(', '):'');commit();
    uMsg=pre+'Ключ данных сменён.'+(r.lost.length?' Нет доступа, пока не зададите новый пароль: '+r.lost.join(', ')+'.':'')+(r.left?' График или архив перешифруются позже — данные при этом читаются.':'');
    renderUsers();var e2=document.getElementById('uErr');if(e2)e2.style.color=r.lost.length?'':'var(--ok)'}
  catch(e){uErr('Не получилось сменить ключ: '+(e&&e.message||e&&e.code||'ошибка')+'. Данные не пострадали, попробуйте ещё раз.')}}
async function rotateKey(){
  clearTimeout(syncTimer);syncTimer=null;
  for(var w=0;syncing&&w<150;w++)await new Promise(function(r){setTimeout(r,200)});
  if(syncing)throw new Error('идёт сохранение');
  syncing=true;conn='saving';setSt();
  try{
    var oldRaw=KEYX,oldKid=KID||'k0',nk,nkid,s,lost,tries=0;
    for(;;){
      var g=await ghGet();if(!g.exists)throw new Error('нет файла с данными');
      remoteSha=g.sha;remoteFile=g.data;if(!(await absorb(g.data)))throw new Error('вход сброшен');
      nk=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);nkid=uid();
      s=JSON.parse(JSON.stringify(state));lost=[];
      s.keys=s.keys||{};if(!oldRaw)throw new Error('нужен ваш пароль');s.keys[oldKid]=b64(oldRaw);
      for(var k in s.users){var u=s.users[k];if(u.del)continue;delete u.iv;delete u.w;
        if(u.pub)Object.assign(u,await grantKey(u.pub,nk));else{delete u.eph;delete u.kiv;delete u.kw;lost.push(u.name)}u.u=now()}
      purge(s);
      try{var f=await encryptObj(s,nk,SALT,nkid);remoteSha=await ghPut(f,remoteSha);remoteFile=f;break}
      catch(e){if(e&&e.code==='conflict'&&tries++<3)continue;throw e}
    }
    state=s;await storeKey(nk,SALT,UID,nkid);dirty=false;REV++;cacheLocal();
    syncing=false;conn='ok';stMsg='';setSt();rerender();
    return{lost:lost,left:await reEncrypt()};
  }catch(e){syncing=false;if(e&&e.code)handleErr(e);setSt();throw e}}
/* перешифровать текущим ключом файлы, где остался прежний: график и архив. Не вышло — не страшно: прежние ключи
   лежат в state.keys и файлы читаются; разработчик повторит это при следующем открытии приложения */
async function reEncrypt(){var paths=['data.json'].concat(((state.arc&&state.arc.y)||[]).map(arcPath)),left=0;
  for(var i=0;i<paths.length;i++){var p=paths[i];
    try{for(var t=0;;t++){var f=await ghFile(p);if(!f.exists||!f.data||!f.data.ct||(f.data.kid||'')===KID)break;
      var d=await decryptObj(f.data,KEY);
      try{await ghPutRaw(p,b64e(JSON.stringify(await encryptObj(d,KEY,SALT))),'Новый ключ данных: '+p,f.sha);break}
      catch(e){if(t<2&&e&&(e.status===409||e.status===422))continue;throw e}}}
    catch(e){left++}}
  return left}
setInterval(function(){if(KEY&&canWrite&&state.keys&&me()&&can('users'))reEncrypt()},30*60000);
setTimeout(function(){if(KEY&&canWrite&&state.keys&&me()&&can('users'))reEncrypt()},45000);
/* у пользователя старая защита, а пароль он вводил давно (вход сохранён на устройстве) — один раз просим подтвердить пароль */
var upAsked=false;
setInterval(async function(){var u=me();if(upAsked||!u||u.pk||!KEY||!canWrite||tokBad||!remoteReady||!appVisible()||!document.getElementById('pwM').hidden)return;upAsked=true;
  var p=await pwDialog('Подтвердите свой пароль — это нужно один раз для новой защиты данных',{ph:'Ваш пароль',check:async function(v){if(!(await unlockRaw(v)))return 'Пароль неверный';return await setUserPw(UID,v)}});
  if(p!==null)commit()},5000);

/* программа для ПК с хранилищем Windows, а ключ ещё в IndexedDB (вход был до обновления программы) — один раз за сеанс просим пароль, чтобы перенести */
setInterval(function(){if(appVisible())apexClock()},30*60000);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&Date.now()-CLK.at>5*60000)apexClock()});
var winAsked=false;
setInterval(async function(){var u=me();if(winAsked||!u||!u.pk||!KEY||KSTORE!=='idb'||!DKS()||!appVisible()||!document.getElementById('pwM').hidden)return;winAsked=true;
  await pwDialog('Подтвердите свой пароль — ключ данных на этом компьютере будет защищён Windows. Это нужно один раз.',{ph:'Ваш пароль',check:async function(v){return await unlockRaw(v)?'':'Пароль неверный'}})},7000);

/* ---------- доступ к функциям (только разработчик) ---------- */
var usrOpen=false,accOpen=false,dvOpen=false,ACC_R=['adm','sc','war','mc','head','dir','ozch','spk','atz','mech'];
var ACC_S={owner:'Вла&shy;делец',adm:'Адм. сервиса',sc:'Консуль&shy;тант',war:'Гарант. инженер',mc:'Мастер цеха',head:'Руково&shy;дитель',dir:'Дирек&shy;тор',ozch:'ОЗЧ',spk:'СПК',atz:'АТЗ',mech:'Меха&shy;ники'};
function accGet(){var a=state.cfg.acc?JSON.parse(JSON.stringify(state.cfg.acc)):{};a.base=a.base||{};a.feat=a.feat||{};a.off=a.off||[];ACC_R.forEach(function(r){if(!a.base[r])a.base[r]=roleBase(r).slice()});FEAT_L.concat(TAB_L).forEach(function(f){if(!a.feat[f[0]])a.feat[f[0]]=featRoles(f[0]).filter(function(r){return r!=='owner'})});return a}
function accHtml(){var a=accGet(),hd='<tr><th class="f">'+'%s'+'</th>'+ACC_R.map(function(r){return '<th>'+ACC_S[r]+'</th>'}).join('')+'</tr>';
  var h='<details class="acc" id="accD"'+(accOpen?' open':'')+'><summary>Доступ к функциям</summary><div class="sub" style="margin:4px 0 0">Отметьте, что можно каждой роли. Разработчик может выключить у себя вкладки и новые функции; основные права и вкладка «Запись» у разработчика всегда открыты. Сохраняется сразу и действует на всех устройствах.</div>';
  var hdO='<tr><th class="f">%s</th><th>'+ACC_S.owner+'</th>'+ACC_R.map(function(r){return '<th>'+ACC_S[r]+'</th>'}).join('')+'</tr>';
  function oc(k,lbl){return k==='tabZ'?'<td><input type="checkbox" checked disabled title="У разработчика всегда открыта: здесь вход и настройки" aria-label="Разработчик: '+esc(lbl)+'"></td>':'<td><input type="checkbox" data-ao="'+k+'"'+(a.off.indexOf(k)<0?' checked':'')+' aria-label="Разработчик: '+esc(lbl)+'"></td>'}
  h+='<h4>Вкладки</h4><div class="tw"><table>'+hdO.replace('%s','Вкладка');
  TAB_L.forEach(function(f){h+='<tr><td class="f">'+f[1]+'</td>'+oc(f[0],f[1])+ACC_R.map(function(r){return '<td><input type="checkbox" data-af="'+f[0]+'" data-r="'+r+'"'+(a.feat[f[0]].indexOf(r)>=0?' checked':'')+' aria-label="'+esc(ROLES[r].n+': вкладка '+f[1])+'"></td>'}).join('')+'</tr>'});
  TAB_F.forEach(function(k){var f=FEAT_L.filter(function(x){return x[0]===k})[0];if(f)frow(f)});
  h+='</table></div><div class="sub" style="margin:4px 0 0">Что делать во вкладке «Обращения», задаётся ниже в «Новых функциях». Вход в программу всегда на экране записи, после входа сотрудник попадает в открытую ему вкладку.</div>';
  h+='<h4>Основные права</h4><div class="tw"><table>'+hdO.replace('%s','Право');
  BASE_P.forEach(function(p){h+='<tr><td class="f">'+p[1]+(p[2]?'<small>'+p[2]+'</small>':'')+'</td><td><input type="checkbox" checked disabled title="У разработчика основные права всегда открыты" aria-label="Разработчик: '+esc(p[1])+'"></td>'+ACC_R.map(function(r){return '<td><input type="checkbox" data-ab="'+p[0]+'" data-r="'+r+'"'+(a.base[r].indexOf(p[0])>=0?' checked':'')+' aria-label="'+esc(ROLES[r].n+': '+p[1])+'"></td>'}).join('')+'</tr>'});
  h+='</table></div><div class="sub" style="margin:4px 0 0">Осторожно: без права «Создавать и менять записи» роль не сможет записывать клиентов. Менять записи и график на устройстве можно только с введённым токеном GitHub.</div>';
  h+='<h4>Новые функции</h4><div class="tw"><table>'+hdO.replace('%s','Функция');
  function frow(f){h+='<tr><td class="f">'+f[1]+(f[2]?'<small>'+f[2]+'</small>':'')+'</td>'+oc(f[0],f[1])+ACC_R.map(function(r){var need=f[3],ok=!need||(need==='mday'?a.feat.mday.indexOf(r)>=0:a.base[r].indexOf(need)>=0);
    return ok?'<td><input type="checkbox" data-af="'+f[0]+'" data-r="'+r+'"'+(a.feat[f[0]].indexOf(r)>=0?' checked':'')+' aria-label="'+esc(ROLES[r].n+': '+f[1])+'"></td>':'<td class="na" title="'+(need==='edit'?'Нужно право менять записи':need==='set'?'Нужно право на настройки':need==='graf'?'Нужно право менять график':'Сначала откройте «День мастера»')+'">—</td>'}).join('')+'</tr>'}
  FEAT_L.forEach(function(f){if(TAB_F.indexOf(f[0])<0)frow(f)});
  h+='</table></div><div class="row" style="margin-top:8px"><button type="button" id="accAll">Открыть все функции всем</button><button type="button" id="accNone">Закрыть все функции</button><button type="button" id="accDef">Вернуть как было</button></div></details>';
  return h}
function accTxt(r,k,on){var f=FEAT_L.concat(TAB_L,BASE_P).filter(function(x){return x[0]===k})[0];return ((ROLES[r]||{}).n||r)+': «'+(f?f[1]:k)+'» — '+(on?'включено':'выключено')}
function accSave(a,x){state.cfg.acc=a;jr('acc',x||'изменён');cfgTouch(false);applyPerm();setSt();rerender();renderUsers()}
document.getElementById('usr').addEventListener('toggle',function(e){if(e.target.id==='accD')accOpen=e.target.open;if(e.target.id==='dvD')dvOpen=e.target.open;if(e.target.id==='usrD')usrOpen=e.target.open},true);
document.getElementById('usr').addEventListener('change',function(e){var t=e.target;if(!can('users'))return;
  if(t.dataset.ab){var a=accGet(),l=a.base[t.dataset.r],p=t.dataset.ab;a.base[t.dataset.r]=t.checked?l.concat(l.indexOf(p)<0?[p]:[]):l.filter(function(x){return x!==p});accSave(a,accTxt(t.dataset.r,p,t.checked));return}
  if(t.dataset.ao){var a3=accGet(),k3=t.dataset.ao;a3.off=t.checked?a3.off.filter(function(x){return x!==k3}):a3.off.concat(a3.off.indexOf(k3)<0?[k3]:[]);accSave(a3,accTxt('owner',k3,t.checked));return}
  if(t.dataset.af){var a2=accGet(),l2=a2.feat[t.dataset.af],r=t.dataset.r;a2.feat[t.dataset.af]=t.checked?l2.concat(l2.indexOf(r)<0?[r]:[]):l2.filter(function(x){return x!==r});accSave(a2,accTxt(r,t.dataset.af,t.checked))}},true);
document.getElementById('usr').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!can('users'))return;
  if(b.id==='accAll'){var a=accGet();FEAT_L.forEach(function(f){a.feat[f[0]]=ACC_R.slice()});a.off=a.off.filter(function(k){return TAB_L.some(function(t){return t[0]===k})});accSave(a,'все функции открыты всем')}
  else if(b.id==='accNone'){var a2=accGet();FEAT_L.forEach(function(f){a2.feat[f[0]]=[]});accSave(a2,'все функции закрыты')}
  else if(b.id==='accDef'){state.cfg.acc=null;jr('acc','всё как было по умолчанию');cfgTouch(false);applyPerm();setSt();rerender();renderUsers()}},true);
/* закрывать «Пользователей», когда открывают другой раздел меню */
document.getElementById('gToggle').addEventListener('click',closeU,true);
/* ---------- свой пароль и выход ---------- */
async function openMyPw(){var u=me();if(!u||!KEY)return;
  if(!canWrite){alertMsg('Сменить пароль можно на устройстве, где введён токен GitHub: новый пароль сохраняется в репозитории.');return}
  var p=await pwDialog('Сменить мой пароль',{old:true,two:true,meter:true,role:u.role,ph:'Новый пароль, не короче '+pwMin(u.role)+' символов',check:async function(v,o){
    if(!(await unlockRaw(o)))return 'Текущий пароль неверный';
    var wk=pwWeak(v,u.role);if(wk)return wk;
    return await setUserPw(u.id,v)}});
  if(p!==null){jr('mypw','');commit();alertMsg('Пароль изменён. На других устройствах вы останетесь в системе; при следующем входе — новый пароль.')}}
document.getElementById('myPw').onclick=openMyPw;
function doLogout(){menuOpen=false;applyMenu();uMenuSet(false);dropKey();state=emptyState();ARC.d={};ARC.ld={};CC={k:'',m:null};showLock()}
document.getElementById('outB').onclick=doLogout;
/* ---------- чип пользователя в шапке ---------- */
function uMenuSet(o){var m=document.getElementById('uMenu');if(!m)return;m.hidden=!o;document.getElementById('uB').setAttribute('aria-expanded',o?'true':'false')}
document.getElementById('uB').onclick=function(e){e.stopPropagation();uMenuSet(document.getElementById('uMenu').hidden)};
document.getElementById('uPw').onclick=function(){uMenuSet(false);openMyPw()};
document.getElementById('uOut').onclick=doLogout;
document.addEventListener('pointerdown',function(e){if(!e.target.closest('.uchip'))uMenuSet(false)},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape')uMenuSet(false)});
/* «Сотрудники и посты» и «Режим работы» живут во вкладке графика */
function goGraf(sec){var g=sib('fg');menuOpen=false;applyMenu();try{if(g&&parent.showTab){parent.showTab('grafik');if(g.openSec)g.openSec(sec);return}}catch(e){}location.href='index.html#grafik'}
document.getElementById('goStaff').onclick=function(){goGraf('s')};
document.getElementById('goMode').onclick=function(){goGraf('m')};
function alertMsg(t){pwDialog(t,{info:true})}

