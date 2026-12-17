/* Запись на сервис — таблица дня; поиск; форма записи.
   Часть общего кода страницы zapis.html: файлы подключаются по порядку и работают как один скрипт (общие функции и переменные). */
/* ---------- таблица дня ---------- */
var cur=iso(new Date()),RS=null,RE=null,needScroll=true,nar=false,RH=36;
/* высота строки подбирается так, чтобы день целиком помещался на экране (от 30 до 44 пикселей) */
function calcRH(){var h=document.getElementById('hdr'),mn=document.getElementById('menu'),qr=document.getElementById('qRes'),hh=h?h.offsetHeight-mn.offsetHeight-qr.offsetHeight:120,g=document.querySelector('#days .gh'),gh=g?g.offsetHeight:72,d=document.querySelector('#days .dh'),dh=d?d.offsetHeight+16:44,n=slots().length||20;
  return Math.max(28,Math.min(44,Math.floor((innerHeight-hh-dh-gh-10)/n)))}
function rerender(){apexPing();render();cfFormNote();if(fSide)fPickMark();if(lrOpen)renderLoad();if(zrOpen)renderZr();if(fbOpen)renderFb();if(jrOpen)renderJr();doSearch();fbCnt()}
function appVisible(){return document.getElementById('app').style.display!=='none'}
function secOf(d){return document.querySelector('#days .day[data-d="'+d+'"]')}
function headRng(){var dd=parseIso(cur);document.getElementById('rng').textContent=DN[dd.getDay()]+', '+dd.getDate()+' '+MN[dd.getMonth()].slice(0,3)+' '+dd.getFullYear()+(cur===iso(new Date())?' · сегодня':'');document.getElementById('dPick').value=cur}
function topBottom(){return document.getElementById('hdr').getBoundingClientRect().bottom}
/* день, который сейчас вверху экрана, под закреплённой панелью */
function anchor(){var y=topBottom()+40,ss=document.querySelectorAll('#days .day'),a=null,i;for(i=0;i<ss.length;i++){if(ss[i].getBoundingClientRect().top<=y)a=ss[i];else break}return a||ss[0]||null}
/* таблица одного дня */
function dayHtml(D){
  var c=CF(),S=slots(),P=c.posts,l=dayList(D),AD=arcDay(D),cf=conflicts(D),h='',Q=query(),dd=parseIso(D);
  var tw=nar?44:76,cw=nar?62:118;
  h+='<div class="gh tm" style="grid-row:1;grid-column:1">Время</div>';
  var AV=P.map(function(p){return postAvail(p,D)});
  P.forEach(function(p,j){var a=AV[j],w='';
    if(!a.free)w=a.open?'<span class="who">'+a.ids.map(function(id,q){return '<a class="mdl" data-emp="'+id+'" data-d="'+D+'" title="День мастера">'+esc(a.who[q])+'</a>'}).join(', ')+' · '+(a.duty?'дежурит до ':'до ')+fm(a.end)+'</span>':'<span class="who out">'+(a.offs?a.offs.map(function(o){return '<a class="mdl" data-emp="'+o.id+'" data-d="'+D+'" title="День мастера">'+esc(o.name)+'</a> — '+esc(o.st)}).join(', '):esc(a.why))+'</span>';
    h+='<div class="gh" style="grid-row:1;grid-column:'+(j+2)+'">'+esc(p.name)+'<small>'+(KINDS[p.kind]||'')+'</small>'+w+'</div>'});
  S.forEach(function(m,r){
    var n=recvCount(D,m),full=n>=c.cap;
    var brk=isBrk(m);
    h+='<div class="tc'+(m%60===0?' hr':'')+'" data-m="'+m+'" data-r="'+r+'" style="grid-row:'+(r+2)+';grid-column:1"><span>'+fm(m)+'</span>'+(brk?'<span class="rc lb" title="Обед: запись на это время закрыта">обед</span>':'<span class="rc'+(full?' full':'')+'" title="Приезжает клиентов / можно принять">'+n+'/'+c.cap+'</span>')+'</div>';
    P.forEach(function(p,j){var a=AV[j],off=AD||!a.free&&(!a.open||m>=a.end);h+='<button class="sl'+(off?' off':(full?' full':''))+(brk?' brk':'')+'" style="grid-row:'+(r+2)+';grid-column:'+(j+2)+'" data-p="'+p.id+'" data-t="'+m+'" data-r="'+r+'" aria-label="'+esc(p.name)+', '+fm(m)+'"></button>'});
  });
  var nOcc=0,nOff=0,nNw=0,tot=0;
  l.forEach(function(b){
    var j=postIdx(b.post);if(j<0)return;nOcc++;if(st(b)==='nos')nOff++;else tot+=b.len;
    var nw=notWorking(b,AV[j]);if(nw)nNw++;
    var r0=Math.max(0,Math.floor((b.start-c.open)/c.step)),r1=Math.min(S.length,Math.ceil((b.start+b.len-c.open)/c.step));if(r1<=r0)r1=r0+1;
    var span=r1-r0,sw=st(b)!=='zap'?'<span class="stw">'+SN[st(b)].toUpperCase()+'</span>':'',lines='<span class="ln">'+(nar?sw:'')+'<b>'+fm(b.start)+'–'+fm(b.start+b.len)+'</b> '+tName(b,true)+(b.src&&!nar?'<span class="srt" title="Откуда клиент: '+SRC[b.src]+'">'+SRCI[b.src]+'</span>':'')+(b.wn?'<span class="wni" title="Клиент предупреждён"><svg viewBox=\"0 0 24 24\" width=\"12\" height=\"12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12.5l4.5 4.5L19 7.5\"/></svg></span>':'')+(nar?'':sw)+'</span>';
    var car=[carY(b),b.plate].filter(Boolean).join(' · '),who=noCli()?'':[b.client,b.phone].filter(Boolean).join(' · ');
    if(span===1){var l2=[car,b.desc].filter(Boolean).join(' · ');if(l2)lines+='<span class="ln">'+esc(l2)+'</span>'}
    else{
    if(car)lines+='<span class="ln">'+esc(car)+'</span>';
    if(who)lines+='<span class="ln">'+esc(who)+'</span>';
    if(b.desc&&(span>=3||!(car&&who)))lines+='<span class="cm">'+esc(b.desc)+'</span>';}
    h+='<button class="bk '+(span===1?'one ':'')+b.type+' st-'+st(b)+(cf[b.id]?' cf':'')+(nw?' nw':'')+(Q?(match(b,Q)?' hit':' dim'):'')+'" style="grid-row:'+(r0+2)+' / span '+span+';grid-column:'+(j+2)+'" data-id="'+b.id+'" aria-label="'+esc(TN[b.type]+', '+fm(b.start)+'–'+fm(b.start+b.len)+(car?', '+car:'')+(who?', '+who:'')+(b.desc?', '+b.desc:''))+'">'+lines+'</button>';
  });
  var cdy=G.ok&&cDay(D),cdn=cdy?(cdy.t==='closed'?'Сервис закрыт':cdy.t==='short'?'Сокращённый день до '+fm(cdy.end):cdy.t==='hol'?'Выходной (перенос)':'Рабочий день (перенос)')+(cdy.n?': '+cdy.n:'')+' · ':'';
  var cap=P.length*(c.close-c.open),wd=dd.getDay(),info=(AD?'Архив, только просмотр · ':'')+cdn+'Записей: '+nOcc+(nOff?' · не приехали: '+nOff:'')+' · загрузка постов: '+(cap?Math.round(tot/cap*100):0)+'%';
  var warn=(Object.keys(cf).length?' · есть наложения, проверьте записи с красной рамкой':'')+(nNw?' · у '+nNw+' записей мастер не на смене, перенесите клиентов':'')+(G.ok?'':' · график смен не загружен, посты не проверяются');
  return '<section class="day'+(D<iso(new Date())?' past':'')+'" data-d="'+D+'"><div class="dh'+(D===iso(new Date())?' td':'')+(wd===0||wd===6?' we':'')+'"><b>'+DNF[wd].charAt(0).toUpperCase()+DNF[wd].slice(1)+', '+dd.getDate()+' '+MN[dd.getMonth()]+(dd.getFullYear()!==new Date().getFullYear()?' '+dd.getFullYear():'')+(D===iso(new Date())?' · сегодня':'')+'</b><span class="sub">'+info+'<span class="bad">'+warn+'</span></span></div>'
    +'<div class="wrap"><div class="grid'+(RH<32?' tight':'')+'" style="grid-template-columns:'+tw+'px repeat('+P.length+',minmax('+cw+'px,1fr));grid-template-rows:auto repeat('+S.length+','+RH+'px);min-width:'+(tw+P.length*cw)+'px">'+h+'</div></div>'+'</section>';
}
/* перерисовать все дни ленты, не сдвигая то, что сейчас на экране */
function renderCnt(){var el=document.getElementById('cnt'),t=iso(new Date()),L=nar||innerWidth<1800?['Сег.','Завт.','Послез.']:['Сегодня','Завтра','Послезавтра'],h='',i,d,n,k,b;
  if(feat('cnt'))for(i=0;i<3;i++){d=addDays(t,i);n=0;for(k in state.b){b=state.b[k];if(live(b)&&b.date===d&&st(b)!=='nos')n++}h+='<button type="button" class="'+(n?'':'z')+'" data-go="'+d+'" title="Записано на '+fdate(d)+'">'+L[i]+'<b>'+n+'</b></button>'}
  if(KEY&&me()){var oc=obCount();if(feat('obrAdd')&&canWrite&&me().role!=='owner')h+='<button type="button" class="obn" data-obn="1" title="Новое обращение клиента">+ Обращение</button>';}
  var pn=canWrite&&KEY&&can('edit')&&feat('move')?pkList().length:0;if(pn)h+='<button type="button" class="pkb" data-pk="1" title="Записи, у которых мастер не на смене — их нужно перенести">⚠ Перенести: <b>'+pn+'</b></button>';
  el.innerHTML=h;el.style.display=appVisible()&&h?'':'none';document.getElementById('hdr').classList.toggle('has-cnt',!!(appVisible()&&h));if(document.getElementById('pkDlg').open)renderPK()}
document.getElementById('cnt').addEventListener('click',function(e){var t=e.target.closest('button');if(!t)return;if(t.dataset.pk){openPK();return}if(t.dataset.obn){if(obShell('obr')){try{var fw=parent.document.getElementById('fo').contentWindow;if(fw.obNew)fw.obNew()}catch(x){}}return}goto(t.dataset.go,true)});
/* линия текущего времени в сегодняшнем дне, обновляется раз в минуту */
function updNow(){
  [].forEach.call(document.querySelectorAll('#days .nowl'),function(x){x.remove()});
  [].forEach.call(document.querySelectorAll('#days .tc.now'),function(x){x.classList.remove('now')});
  var sec=secOf(iso(new Date()));if(!sec)return;
  var c=CF(),d=new Date(),m=d.getHours()*60+d.getMinutes();if(m<c.open||m>=c.close)return;
  var r=Math.floor((m-c.open)/c.step),fr=((m-c.open)%c.step)/c.step,g=sec.querySelector('.grid'),tc=sec.querySelector('.tc[data-m="'+(c.open+r*c.step)+'"]');
  if(tc)tc.classList.add('now');
  var ln=document.createElement('div');ln.className='nowl';ln.style.gridRow=String(r+2);ln.style.gridColumn='2 / -1';ln.style.marginTop=Math.round(fr*RH)+'px';ln.title='Сейчас '+fm(m);
  g.appendChild(ln);
}
setInterval(function(){if(appVisible())updNow()},60000);
function render(){
  nar=innerWidth<600;if(appVisible())RH=nar?34:calcRH();
  if(!RS){RS=addDays(cur,-2);RE=addDays(cur,12)}
  var box=document.getElementById('days'),a=box.children.length&&appVisible()?anchor():null,ad=a&&a.dataset.d,off=a?a.getBoundingClientRect().top:0,h='',d;
  if(Date.now()-rzLock<600&&vA&&secOf(vA.d)){ad=vA.d;off=vA.o}
  for(d=RS;d<=RE;d=addDays(d,1))h+=dayHtml(d);
  box.innerHTML=h;
  if(ad&&secOf(ad))scrollBy(0,secOf(ad).getBoundingClientRect().top-off);
  headRng();renderCnt();updNow();
  if(needScroll&&appVisible()){needScroll=false;if(SAVED){var sv=SAVED;SAVED=null;cur=sv.d;goto(cur);var ss0=secOf(sv.d);if(ss0&&sv.o)scrollBy(0,-sv.o)}else goto(cur)}
}
function goto(date,smooth){
  if(!RS||date<RS||date>RE){RS=addDays(date,-2);RE=addDays(date,12);cur=date;document.getElementById('days').innerHTML='';needScroll=false;render()}
  var sec=secOf(date);cur=date;headRng();if(!sec)return;
  var y=sec.getBoundingClientRect().top+scrollY-document.getElementById('hdr').offsetHeight+2;vA={d:date,o:document.getElementById('hdr').offsetHeight-2};
  scrollTo({top:Math.max(0,y),behavior:smooth?'smooth':'auto'});
}
var MAXD=42,SAVED=null,svT=null;
try{history.scrollRestoration='manual';var _sv=JSON.parse(sessionStorage.getItem('zapis-view')||'null');if(_sv&&_sv.d&&Date.now()-_sv.t<1800000)SAVED=_sv}catch(e){}
function saveView(){try{var a=anchor();if(!a)return;var h=document.getElementById('hdr').offsetHeight;sessionStorage.setItem('zapis-view',JSON.stringify({d:a.dataset.d,o:Math.round(a.getBoundingClientRect().top-(h-2)),t:Date.now()}))}catch(e){}}
addEventListener('pagehide',saveView);
function appendDays(n){var e=addDays(RE,n),h='',d;for(d=addDays(RE,1);d<=e;d=addDays(d,1))h+=dayHtml(d);RE=e;document.getElementById('days').insertAdjacentHTML('beforeend',h);
  var box=document.getElementById('days');while(box.children.length>MAXD){var f=box.firstElementChild,nx=f.nextElementSibling,t0=nx.getBoundingClientRect().top;f.remove();RS=addDays(RS,1);scrollBy(0,nx.getBoundingClientRect().top-t0)}}
function prependDays(n){var st0=addDays(RS,-n),h='',d,box=document.getElementById('days'),f=box.firstElementChild,t0=f.getBoundingClientRect().top;for(d=st0;d<RS;d=addDays(d,1))h+=dayHtml(d);box.insertAdjacentHTML('afterbegin',h);RS=st0;scrollBy(0,f.getBoundingClientRect().top-t0);
  while(box.children.length>MAXD){box.lastElementChild.remove();RE=addDays(RE,-1)}}
var scT=false;
function onScroll(){
  if(!appVisible()||!RS)return;
  var box=document.getElementById('days');if(!box.firstElementChild)return;
  if(scrollY+innerHeight>document.documentElement.scrollHeight-1600)appendDays(7);
  else if(box.firstElementChild.getBoundingClientRect().top>-900&&scrollY>0)prependDays(7);
  if(Date.now()-rzLock<600)return;
  var a=anchor();if(a){vA={d:a.dataset.d,o:a.getBoundingClientRect().top};if(a.dataset.d!==cur){cur=a.dataset.d;headRng()}}
  clearTimeout(svT);svT=setTimeout(saveView,250);
}
/* при изменении размера окна (поворот телефона, растягивание окна) остаёмся на том же дне: возвращаем его на прежнее место */
var vA=null,rzLock=0;
function keepDay(){if(!RS||!vA)return;var s0=secOf(vA.d);if(!s0)return;var dy=s0.getBoundingClientRect().top-vA.o;if(Math.abs(dy)>1)scrollBy(0,dy);if(cur!==vA.d){cur=vA.d;headRng()}}
addEventListener('resize',function(){rzLock=Date.now();keepDay();requestAnimationFrame(keepDay)});
addEventListener('scroll',function(){if(scT)return;scT=true;requestAnimationFrame(function(){scT=false;onScroll()})},{passive:true});
/* всплывающая подсказка с полной информацией при наведении курсора */
var tip=document.getElementById('tip');
function tipHtml(b){var r='<b>'+fm(b.start)+'–'+fm(b.start+b.len)+' ('+fdur(b.len)+') · '+esc(tName(b))+'</b>';
  r+='<div class="r">'+esc(postName(b.post))+' · '+SN[st(b)]+'</div>';
  if(b.plate||b.car||b.year||b.km)r+='<div>'+esc([carY(b),b.plate,fkm(b.km)].filter(Boolean).join(' · '))+'</div>';
  if(!noCli()&&(b.client||b.phone))r+='<div>'+esc([b.client,b.phone].filter(Boolean).join(' · '))+'</div>';
  if(b.desc)r+='<div class="c">'+esc(b.desc)+'</div>';
  if(b.wn)r+='<div class="wn">✓ Клиент предупреждён · '+hWhen(b.wn)+(b.wnb?' · '+esc(b.wnb):'')+'</div>';
  else if(st(b)==='zap'&&b.date>=iso(new Date()))r+='<div class="wno">Клиент ещё не предупреждён</div>';
  if(occupies(b)&&notWorking(b,postAvail(state.cfg.posts[postIdx(b.post)],b.date)))r+='<div class="w">Мастер не на смене по графику — перенесите клиента</div>';
  if(b.src||b.by)r+='<div class="r" style="margin-top:4px">'+[b.src?'Откуда: '+SRC[b.src].toLowerCase():'',b.by?'записал: '+esc(b.by):''].filter(Boolean).join(' · ')+'</div>';
  return r}
function tipMove(e){var w=tip.offsetWidth,h=tip.offsetHeight,x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+h>innerHeight-8)y=e.clientY-h-14;tip.style.left=Math.max(8,x)+'px';tip.style.top=Math.max(8,y)+'px'}
var gridEl=document.getElementById('days'),rowHl=null,rowY=0,rowT=false;
/* за курсором подсвечивается только ячейка времени той строки, над которой он находится (в том числе над карточкой записи) */
function rowClear(){if(rowHl){rowHl.classList.remove('rh');rowHl=null}}
function rowTrack(){rowT=false;var el=document.elementFromPoint(rowY.x,rowY.y),g=el&&el.closest&&el.closest('#days .grid');if(!g){rowClear();return}
  var tcs=g.querySelectorAll('.tc'),hit=null,i,r;for(i=0;i<tcs.length;i++){r=tcs[i].getBoundingClientRect();if(rowY.y>=r.top&&rowY.y<r.bottom){hit=tcs[i];break}}
  if(hit!==rowHl){rowClear();if(hit){hit.classList.add('rh');rowHl=hit}}}
gridEl.addEventListener('mousemove',function(e){rowY={x:e.clientX,y:e.clientY};if(!rowT){rowT=true;requestAnimationFrame(rowTrack)}});
gridEl.addEventListener('mouseleave',rowClear);
addEventListener('scroll',function(){if(rowHl&&rowY){if(!rowT){rowT=true;requestAnimationFrame(rowTrack)}}},{passive:true});
gridEl.addEventListener('mouseover',function(e){var t=e.target.closest('.bk'),tb=t&&(state.b[t.dataset.id]||arcB(t.dataset.id));if(!tb){tip.style.display='none';return}tip.innerHTML=tipHtml(tb);tip.style.display='block';tipMove(e)});
gridEl.addEventListener('mousemove',function(e){if(tip.style.display==='block')tipMove(e)});
gridEl.addEventListener('mouseleave',function(){tip.style.display='none'});
gridEl.addEventListener('click',function(){tip.style.display='none'});
function itemHtml(b){var nc=noCli(),who=nc?'':[b.client,b.phone].filter(Boolean).join(' · '),car=[carY(b),b.plate].filter(Boolean).join(' · ');if(nc){who=car||'—';car=''}
  return '<div class="it" data-id="'+b.id+'"><span class="wh">'+fshort(b.date)+', '+fm(b.start)+' · '+esc(postName(b.post))+' · '+SN[st(b)]+(b.arc?' · архив':'')+'</span><b>'+esc(who||'Без имени')+'</b>'+(car?'<span>'+esc(car)+'</span>':'')+'<span>'+esc(tName(b))+'</span>'+(b.desc?'<span style="font-style:italic;color:var(--mu)">'+esc(b.desc)+'</span>':'')+'</div>'}
document.getElementById('days').addEventListener('click',function(e){
  var ml=e.target.closest('.mdl');if(ml){if(feat('mday'))openMD(+ml.dataset.emp,ml.dataset.d);return}
  var it=e.target.closest('.it');if(it){listClick(e);return}
  var t=e.target.closest('button');if(!t)return;
  if(t.dataset.id)return;
  if(fDragged)return;
  if(t.dataset.p&&fSide&&dlg.open&&!document.getElementById('fPost').disabled){if(!t.classList.contains('off')&&!t.classList.contains('brk'))fPick(t);return}
});
/* пустая клетка открывает новую запись двойным кликом (на телефоне — двойным касанием) */
document.getElementById('days').addEventListener('dblclick',function(e){
  var bk=e.target.closest('.bk');
  /* запись из архива не открывается для правки — показываем карточку клиента со всей историей */
  if(bk&&!state.b[bk.dataset.id]){var ab=arcB(bk.dataset.id);if(ab&&phoneKey(ab.phone))ccOpen(phoneKey(ab.phone));return}
  if(bk&&state.b[bk.dataset.id]){var sl0=window.getSelection&&getSelection();if(sl0&&sl0.removeAllRanges)sl0.removeAllRanges();openForm(state.b[bk.dataset.id]);return}
  var t=e.target.closest('button.sl');if(!t||t.classList.contains('off')||t.classList.contains('brk'))return;
  if(fSide&&dlg.open)return;
  if(canWrite&&KEY&&can('edit')){var sel=window.getSelection&&getSelection();if(sel&&sel.removeAllRanges)sel.removeAllRanges();openForm(null,{post:t.dataset.p,start:+t.dataset.t,date:t.closest('.day').dataset.d})}
});
function listClick(e){var t=e.target.closest('.it');
  /* запись из архива не открывается для правки — показываем карточку клиента со всей историей */
  if(t&&!state.b[t.dataset.id]){var ab=histB()[t.dataset.id];if(ab&&phoneKey(ab.phone))ccOpen(phoneKey(ab.phone));return}
  if(t&&state.b[t.dataset.id]){var b=state.b[t.dataset.id];if(!secOf(b.date)||b.date!==cur)goto(b.date,false);openForm(b)}}
document.getElementById('qRes').addEventListener('click',listClick);
document.getElementById('prev').onclick=function(){goto(addDays(cur,-1),true)};
document.getElementById('next').onclick=function(){goto(addDays(cur,1),true)};
document.getElementById('today').onclick=function(){goto(iso(new Date()),true)};
document.getElementById('dPick').onchange=function(){if(this.value)goto(this.value,true)};
document.getElementById('calB').onclick=function(){var p=document.getElementById('dPick');p.value=cur;try{p.showPicker()}catch(e){p.style.pointerEvents='auto';p.focus();p.click();p.style.pointerEvents=''}};
/* подсказка у поиска, если текст-приглашение не помещается в поле */
var qCv=document.createElement('canvas').getContext('2d');
function qTip(){var q=document.getElementById('q');if(q.value){q.title='';return}var cs=getComputedStyle(q);qCv.font=cs.font;
  var w=qCv.measureText(q.placeholder).width,av=q.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);q.title=av>0&&w>av?q.placeholder:''}
if(window.ResizeObserver)new ResizeObserver(qTip).observe(document.getElementById('q'));
document.getElementById('q').addEventListener('input',qTip);addEventListener('resize',qTip);
document.getElementById('newB').onclick=function(){openForm(null,{})};

/* ---------- поиск ---------- */
function query(){var q=document.getElementById('q').value.trim().toLowerCase();return q.length<2?'':q}
/* механикам имя и телефон клиента не показываем */
function noCli(){var u=me();return !!(u&&(u.role==='mech'||u.role==='atz'))}
/* в обращениях данные клиента скрыты только у механиков: АТЗ видит и имя, и телефон */
function obNoCli(){var u=me();return !!(u&&u.role==='mech')}
function match(b,q){var nc=noCli(),hay=[nc?'':b.client,b.plate,b.car,b.desc,nc?'':b.phone,tName(b),b.src?SRC[b.src]:''].join(' ').toLowerCase(),qd=digits(q),pq=q.replace(/\s+/g,'');
  return hay.indexOf(q)>=0||String(b.plate||'').toLowerCase().indexOf(pq)>=0||(!nc&&qd.length>=4&&digits(b.phone).indexOf(qd)>=0)}
function doSearch(){
  var q=query(),box=document.getElementById('qRes');
  if(!q){box.innerHTML='';return}
  var r=[],k,b,B=histB();
  for(k in B){b=B[k];if(live(b)&&match(b,q))r.push(b)}
  r.sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:a.start-b.start});
  box.innerHTML='<div class="list" style="margin-bottom:12px">'+(r.length?r.slice(0,30).map(itemHtml).join('')+(r.length>30?'<div class="sub" style="padding:8px 0;margin:0">Показаны 30 из '+r.length+', уточните запрос</div>':''):'<div class="sub" style="padding:8px 0;margin:0">Ничего не найдено</div>')+'</div>';
}
var QI='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    QX='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function qIcon(){var b=document.getElementById('qX'),has=!!document.getElementById('q').value;if(b.classList.contains('qon')!==has){b.classList.toggle('qon',has);b.innerHTML=has?QX:QI;b.setAttribute('aria-label',has?'Очистить поиск':'Поиск');b.title=has?'Очистить поиск':''}}
function qShow(v){var box=document.getElementById('qRes');if(box.hidden===!v)return;box.hidden=!v;render()}
document.getElementById('q').addEventListener('input',function(){qIcon();document.getElementById('qRes').hidden=false;doSearch();render()});
document.getElementById('q').addEventListener('focus',function(){if(query())qShow(true)});
document.getElementById('q').addEventListener('keydown',function(e){if(e.key==='Escape'){qShow(false);this.blur()}});
document.getElementById('qX').addEventListener('click',function(){if(!this.classList.contains('qon'))return;var q=document.getElementById('q');q.value='';qIcon();doSearch();document.getElementById('qRes').hidden=false;render();q.focus()});
/* клик мимо списка найденного — список сворачивается (текст поиска остаётся, клик в поле снова его покажет) */
document.addEventListener('pointerdown',function(e){var box=document.getElementById('qRes');if(box.hidden||!box.firstChild)return;
  if(e.target.closest('#qRes,.qw,#dlg,.pwm,.cbl'))return;qShow(false)},true);

/* ---------- форма записи ---------- */
var dlg=document.getElementById('dlg'),edId=null,fType='to',delArm=false,fSide=false;
/* панель справа: подсветить выбранное место в таблице и выбрать место нажатием на клетку */
/* рамка выбранного места поверх клеток (как запись): день, пост, первая и последняя строка */
function fFrame(day,p,ra,rb,txt,drag){[].forEach.call(document.querySelectorAll('#days .fpk'),function(x){x.remove()});if(!day)return null;
  var s0=day.querySelector('button.sl[data-p="'+p+'"][data-r="'+ra+'"]');if(!s0)return null;var g=s0.parentNode,f=document.createElement('div');
  f.className='fpk'+(drag?' drag':'');f.style.gridRow=(Math.min(ra,rb)+2)+' / span '+(Math.abs(rb-ra)+1);f.style.gridColumn=s0.style.gridColumn;f.textContent=txt;g.appendChild(f);return f}
function fRow(day,p,t){var x=day&&day.querySelector('button.sl[data-p="'+p+'"][data-t="'+t+'"]');return x?+x.dataset.r:null}
function fPickMark(){if(!(fSide&&dlg.open)){fFrame(null);return}
  var d=fv('fDate'),p=fv('fPost'),a=+fv('fStart'),n=+fv('fLen'),l=n||CF().step,day=document.querySelector('#days .day[data-d="'+d+'"]'),ra=fRow(day,p,a);
  if(ra==null){fFrame(null);return}var rb=ra;for(var t=a+CF().step;t<a+l;t+=CF().step){var r=fRow(day,p,t);if(r==null)break;rb=r}
  /* рамка поверх самой записи (её прежнее место) — без подписи, чтобы не наслаиваться на текст записи */
  var o=edId&&state.b[edId],own=o&&o.date===d&&o.post===p&&o.start<a+l&&a<o.start+(o.len||0);
  fFrame(day,p,ra,rb,own?'':(edId?'Запись':'Новая запись')+'\n'+fm(a)+(n?'–'+fm(a+n)+' · '+fdur(n):''))}
function fPickShow(){var x=document.querySelector('#days .fpk');if(x){var r=x.getBoundingClientRect();if(r.top<120||r.bottom>innerHeight)scrollBy(0,r.top-innerHeight/3)}}
/* выделение нескольких клеток мышью: нажать на свободную клетку и протянуть вниз (или вверх) по посту —
   получится время приезда и длительность работ. Без открытой записи — откроется новая запись на это место. */
var fDrag=null,fDragged=false;
function fDragOk(t){return t&&!t.classList.contains('off')&&canWrite&&KEY&&can('edit')&&!(dlg.open&&(!fSide||document.getElementById('fPost').disabled))}
function fDragTxt(D){var a=Math.min(D.r0,D.r1),b=Math.max(D.r0,D.r1),S=slots(),st=CF().step,t0=+D.day.querySelector('button.sl[data-p="'+D.p+'"][data-r="'+a+'"]').dataset.t,len=(b-a+1)*st;D.t=t0;D.len=len;
  return fm(t0)+'–'+fm(t0+len)+' · '+fdur(len)}
document.getElementById('days').addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;var t=e.target.closest('button.sl');if(!fDragOk(t)||t.classList.contains('brk'))return;
  fDrag={day:t.closest('.day'),p:t.dataset.p,r0:+t.dataset.r,r1:+t.dataset.r,moved:false}});
document.addEventListener('pointermove',function(e){if(!fDrag)return;var el=document.elementFromPoint(e.clientX,e.clientY),t=el&&el.closest&&el.closest('button.sl');
  if(!t||t.closest('.day')!==fDrag.day||t.dataset.p!==fDrag.p||t.classList.contains('off'))return;var r=+t.dataset.r;if(r===fDrag.r1)return;
  fDrag.r1=r;if(!fDrag.moved){fDrag.moved=true;document.body.classList.add('fdrag');var sl=window.getSelection&&getSelection();if(sl&&sl.removeAllRanges)sl.removeAllRanges()}
  fFrame(fDrag.day,fDrag.p,fDrag.r0,fDrag.r1,fDragTxt(fDrag),true)});
document.addEventListener('pointerup',function(){var D=fDrag;fDrag=null;if(!D||!D.moved)return;document.body.classList.remove('fdrag');fDragged=true;setTimeout(function(){fDragged=false},0);
  fDragTxt(D);var d=D.day.dataset.d;
  if(fSide&&dlg.open){sv('fDate',d);sv('fPost',D.p);fillSelects(D.t,D.len);if(!edId)fLenHand=true;liveCheck();fPickMark()}
  else openForm(null,{date:d,post:D.p,start:D.t,len:D.len})});
/* нажатие на клетку при открытой панели: новая запись занимает обычную длительность выбранного вида работ, а без него — одну клетку
   (своя длительность — протягиванием); существующая переезжает на это место со своей длительностью */
function fPick(t){var d=t.closest('.day').dataset.d;fFrame(null);sv('fDate',d);sv('fPost',t.dataset.p);var a=+t.dataset.t;
  if(!edId){fLenHand=false;fillSelects(a,durOf(fType,fv('fTon'))||CF().step)}
  else if(![].some.call(document.getElementById('fStart').options,function(o){return +o.value===a}))fillSelects(a,+fv('fLen'));else sv('fStart',a);
  syncSelects();liveCheck();fPickMark()}
/* ✕ и Esc: панель уезжает вправо, таблица в это время возвращается на всю ширину, потом окно закрывается */
var fOutT=null;
function fClose(){if(!(fSide&&dlg.open)){dlg.close();return}if(fOutT)return;
  dlg.classList.add('out');fBody(false);fFrame(null);
  fOutT=setTimeout(function(){fOutT=null;dlg.classList.remove('out');if(dlg.open)dlg.close()},280)}
function fOutStop(){if(fOutT){clearTimeout(fOutT);fOutT=null}dlg.classList.remove('out')}
function fSideOff(){fOutStop();fSide=false;dlg.classList.remove('side');fBody(false);fFrame(null)}
/* таблица сужается или расширяется — держим на месте строку, которая была посередине экрана (иначе таблица съезжает
   вверх-вниз: шапка над таблицей переходит на вторую строку или обратно, и можно уехать на другой день) */
function fBody(on){var B=document.body.classList;if(B.contains('fside')===on)return;fHold();B.toggle('fside',on)}
function fHold(){var m=document.querySelector('main').getBoundingClientRect(),el=document.elementFromPoint(m.left+20,innerHeight*0.55),
    t=el&&el.closest&&el.closest('.tc,.day'),o,end=performance.now()+450;if(!t)return;o=t.getBoundingClientRect().top;
  (function f(){rzLock=Date.now();var dy=t.getBoundingClientRect().top-o;if(Math.abs(dy)>=1)scrollBy(0,dy);
    if(performance.now()<end)requestAnimationFrame(f);else{var a=anchor();if(a)vA={d:a.dataset.d,o:a.getBoundingClientRect().top}}})()}
dlg.addEventListener('close',function(){if(fSide&&!dlg.open)fSideOff()});
/* окно сузили — панель становится обычным окном по центру */
addEventListener('resize',function(){if(fSide&&dlg.open&&innerWidth<900){fSideOff();dlg.close();dlg.showModal();document.getElementById('fSideH').hidden=true}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&fSide&&dlg.open&&!document.querySelector('#pkDlg[open],#mdDlg[open]')&&document.getElementById('pwM').hidden&&!(e.target.closest&&e.target.closest('.cbl')))fClose()});
(function(){
  document.getElementById('fType').innerHTML=TYPES.map(function(t){return '<button type="button" data-ty="'+t.k+'" class="'+t.k+'">'+t.n+'</button>'}).join('');
  document.getElementById('fStatus').innerHTML=STS.map(function(s){return '<option value="'+s.k+'">'+s.n+'</option>'}).join('');
})();
function fillSelects(start,len){
  var c=CF(),S=slots(),o='',m;
  S.forEach(function(x){if(isBrk(x)&&x!==start)return;o+='<option value="'+x+'"'+(x===start?' selected':'')+'>'+fm(x)+(isBrk(x)?' (обед)':'')+'</option>'});
  if(start!=null&&S.indexOf(start)<0)o='<option value="'+start+'" selected>'+fm(start)+'</option>'+o;
  document.getElementById('fStart').innerHTML=o;o='';
  o='<option value=""'+(len?'':' selected')+'>Выберите время работ</option>';
  for(m=c.step;m<=c.close-c.open;m+=c.step)o+='<option value="'+m+'"'+(m===len?' selected':'')+'>'+fdur(m)+'</option>';
  document.getElementById('fLen').innerHTML=o;
  if(typeof syncSelects==='function')syncSelects();
}
/* длительность задана вручную (протягиванием по клеткам или в поле) — вид работ её больше не меняет; у сохранённой записи — всегда */
var fLenHand=false;
function fAutoLen(){if(fLenHand||!(canWrite&&KEY&&can('edit')))return;var m=durOf(fType,fv('fTon')),c=CF();if(!m||m>c.close-c.open)return;
  sv('fLen',m);syncSelects();fPickMark();liveCheck()}
function setType(t){fType=t;[].forEach.call(document.querySelectorAll('#fType button'),function(b){b.classList.toggle('on',b.dataset.ty===t)});if(t!=='to'){tonClose()}tonLabel()}
function fv(id){return document.getElementById(id).value}
function sv(id,v){document.getElementById(id).value=v==null?'':v}
function openForm(b,pre,force){
  /* панель открыта и в ней несохранённые правки — другую запись открываем только после вопроса */
  if(!force&&fSide&&dlg.open&&!(b&&b.id===edId)&&fUnsaved()){pwDialog('Запись в панели не сохранена. Открыть другую без сохранения?',{info:true,ask:true}).then(function(ok){if(ok)openForm(b,pre,true)});return false}
  document.getElementById('fAsk').hidden=true;
  var c=state.cfg,ro=!(canWrite&&KEY&&can('edit'));
  edId=b?b.id:null;fLenHand=!!(b||pre&&pre.len);fBase=b&&state.b[b.id]?JSON.parse(JSON.stringify(state.b[b.id])):null;delArm=false;
  var d=b||{date:pre.date||cur,post:pre.post||c.posts[0]&&c.posts[0].id,start:pre.start!=null?pre.start:firstFree(pre.date||cur),type:'',len:pre.len||0,status:'zap'};
  /* пробег и комментарий обязательны только в новой записи — в старых записях их могло не быть */
  dlg.classList.toggle('fedit',!!b);
  document.getElementById('fTitle').textContent=b?(ro?'Запись':'Изменить запись'):'Новая запись';
  sv('fDate',d.date);
  document.getElementById('fPost').innerHTML=c.posts.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+' · '+(KINDS[p.kind]||'')+'</option>'}).join('')+(postIdx(d.post)<0&&b?'<option value="'+esc(d.post)+'">Пост удалён</option>':'');
  sv('fPost',d.post);
  fillSelects(d.start,d.len);setType(d.type);setSrc(d.src||'');
  var bm=splitCar(d);sv('fClient',d.client);setPhone(d.phone);sv('fBrand',bm.brand);sv('fModel',bm.model);fillModels();setTon(d.ton||'');sv('fPlate',d.plate);hideHint();document.getElementById('fKm').placeholder='85 000';sv('fYear',d.year);sv('fKm',d.km?fkm(d.km).replace(' км',''):'');sv('fDesc',d.desc);sv('fStatus',b?st(b):'zap');
  sv('fBy',b?(d.by||''):(me()?me().name:''));
  document.getElementById('fErr').textContent='';
  var del=document.getElementById('fDel');del.textContent='Удалить (отмена)';del.className='eo pdl';del.style.display=b?'':'none';
  document.getElementById('fMeta').textContent=b&&b.u?'Последнее изменение: '+new Date(b.u).toLocaleString('ru-RU')+(b.ub?' · '+b.ub:''):'';
  renderHist(b);
  [].forEach.call(document.querySelectorAll('#frm input,#frm select,#frm textarea,#fType button,#fSrc button,#frm .cbb'),function(x){x.disabled=ro});document.getElementById('fBy').disabled=false;
  syncSelects();tonClose();clearMiss();
  fSide=innerWidth>=900;dlg.classList.toggle('side',fSide);fBody(fSide);
  document.getElementById('fSideH').hidden=!(fSide&&!ro);
  if(fSide){fOutStop();if(!dlg.open)dlg.show();dlg.scrollTop=0;fPickMark();fPickShow()}else dlg.showModal();fCardUpd();
  if(!ro&&!b)setTimeout(function(){document.getElementById('fClient').focus()},50);
}
function firstFree(date){var S=slots(),i;for(i=0;i<S.length;i++)if(!isBrk(S[i])&&recvCount(date,S[i])<CF().cap)return S[i];return S[0]}
document.getElementById('fType').addEventListener('click',function(e){var t=e.target.closest('button');if(!t||t.disabled)return;var wasTo=fType==='to';setType(t.dataset.ty);if(t.dataset.ty==='to'){var l=document.getElementById('tonList');if(wasTo&&!l.hidden)tonClose();else tonOpen()}fAutoLen();liveCheck()});
document.getElementById('fLen').addEventListener('change',function(){fLenHand=true;liveCheck()});
['fDate','fPost','fStart','fStatus'].forEach(function(id){document.getElementById(id).addEventListener('change',liveCheck)});
['fDate','fPost','fStart','fLen'].forEach(function(id){document.getElementById(id).addEventListener('change',function(){fPickMark();fPickShow()})});
(function(){
  var o='<option value="">Выберите номер ТО</option>';for(var i=0;i<=10;i++)o+='<option value="'+i+'">ТО-'+i+'</option>';document.getElementById('fTon').innerHTML=o;
  document.getElementById('brandList').innerHTML=Object.keys(BRANDS).map(function(k){return '<option value="'+k+'">'}).join('');
})();
function setTon(v){sv('fTon',v==null?'':String(v));tonLabel()}
function tonLabel(){var b=document.querySelector('#fType button[data-ty="to"]');if(b)b.textContent=fType==='to'&&fv('fTon')!==''?'ТО-'+fv('fTon'):'ТО'}
/* список номеров ТО открывается поверх кнопок работ, под кнопкой «ТО» */
var tonAct=-1;
function tonOpen(){var b=document.querySelector('#fType button[data-ty="to"]'),l=document.getElementById('tonList'),cur=fv('fTon'),h='';
  for(var i=0;i<=10;i++)h+='<div role="option" data-v="'+i+'" class="'+(String(i)===cur?'cur':'')+'">ТО-'+i+'</div>';
  h+='<div role="option" data-v="" class="'+(cur===''?'cur':'')+'" style="color:var(--mu)">Без номера</div>';
  l.innerHTML=h;l.style.left=b.offsetLeft+'px';l.style.top=(b.offsetTop+b.offsetHeight+3)+'px';l.hidden=false;tonAct=-1;l.scrollTop=0;var c=cur!==''&&l.querySelector('.cur');if(c)c.scrollIntoView({block:'nearest'})}
function tonClose(){document.getElementById('tonList').hidden=true}
document.getElementById('tonList').addEventListener('mousedown',function(e){var d=e.target.closest('div[data-v]');if(!d)return;e.preventDefault();setTon(d.dataset.v);tonClose();fAutoLen();liveCheck()});
document.addEventListener('mousedown',function(e){if(!e.target.closest('#tonList')&&!e.target.closest('#fType button[data-ty="to"]'))tonClose()});
document.getElementById('fType').addEventListener('keydown',function(e){var l=document.getElementById('tonList');if(l.hidden)return;var n=l.children.length;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();tonAct=(tonAct+(e.key==='ArrowDown'?1:-1)+n)%n;[].forEach.call(l.children,function(c,i){c.classList.toggle('act',i===tonAct)});l.children[tonAct].scrollIntoView({block:'nearest'})}
  else if(e.key==='Enter'&&tonAct>=0){e.preventDefault();setTon(l.children[tonAct].dataset.v);tonClose();fAutoLen()}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();tonClose()}});
/* телефон: «+7» стоит отдельно, в поле только 10 цифр, форматируем «701 123 45 67» */
function phLocal(v){var d=digits(v);if(d.length===11&&(d[0]==='7'||d[0]==='8'))d=d.slice(1);return d.slice(0,10)}
function phFmt(d){return [d.slice(0,3),d.slice(3,6),d.slice(6,8),d.slice(8,10)].filter(Boolean).join(' ')}
function setPhone(v){sv('fPhone',phFmt(phLocal(v)))}
function getPhone(){var d=phLocal(fv('fPhone'));return d?'+7 '+phFmt(d):''}
document.querySelector('.ph').addEventListener('mousedown',function(e){if(e.target===this){e.preventDefault();document.getElementById('fPhone').focus()}});
/* при копировании номера из поля «+7» копируется вместе с ним */
document.getElementById('fPhone').addEventListener('copy',function(e){var el=this,a=el.selectionStart||0,z=el.selectionEnd||0,t=el.value.slice(a,z);if(!t)return;if(a===0)t='+7 '+t;e.clipboardData.setData('text/plain',t);e.preventDefault()});
document.getElementById('fPhone').addEventListener('cut',function(e){var el=this,a=el.selectionStart||0,z=el.selectionEnd||0,t=el.value.slice(a,z);if(!t)return;e.clipboardData.setData('text/plain',a===0?'+7 '+t:t);el.value=el.value.slice(0,a)+el.value.slice(z);e.preventDefault()});
document.getElementById('fKm').addEventListener('input',function(){var el=this,d=digits(el.value).replace(/^0+(?=\d)/,'').slice(0,7),f=d.replace(/\B(?=(\d{3})+(?!\d))/g,' ');if(el.value!==f){el.value=f}});
document.getElementById('fPhone').addEventListener('input',function(){var el=this,d=digits(el.value);if(d.length>10&&(d[0]==='7'||d[0]==='8'))d=d.slice(1);d=d.slice(0,10);var f=phFmt(d);if(el.value!==f){el.value=f}});
/* выпадающие списки формы в одном стиле с марками: обычный select остаётся скрытым и хранит значение */


function syncSelects(){for(var k in SELS)SELS[k].sync()}
['fPost','fStart','fLen','fStatus'].forEach(enhanceSelect);
function fixBrand(v){v=String(v||'').trim();return brandKey(v)||v}
function fillModels(){var k=brandKey(fv('fBrand')),l=k?BRANDS[k]:[].concat.apply([],Object.keys(BRANDS).map(function(x){return BRANDS[x]}));document.getElementById('modelList').innerHTML=l.map(function(m){return '<option value="'+esc(m)+'">'}).join('')}
/* выпадающий список: стрелка или клик по пустому полю показывает все варианты, ввод текста — фильтрует */

combo('fBrand',function(){return Object.keys(BRANDS)},function(){
  var m=fv('fModel').trim(),k=brandKey(fv('fBrand'));if(m&&k&&BRANDS[k].map(function(x){return x.toLowerCase()}).indexOf(m.toLowerCase())<0)sv('fModel','');});
combo('fModel',function(){var k=brandKey(fv('fBrand'));return k?BRANDS[k]:[].concat.apply([],Object.keys(BRANDS).map(function(x){return BRANDS[x]}))});
document.getElementById('fBrand').addEventListener('change',function(){var k=brandKey(this.value);if(k)this.value=k});
document.getElementById('fModel').addEventListener('change',function(){var k=brandKey(fv('fBrand')),v=this.value.trim().toLowerCase();if(k)BRANDS[k].forEach(function(m){if(m.toLowerCase()===v)document.getElementById('fModel').value=m})});
/* постоянный клиент: ищем прошлую запись по госномеру или телефону */
function normPlate(p){return String(p||'').toUpperCase().replace(/\s+/g,'')}
function phoneKey(p){var d=digits(p);return d.length>=10?d.slice(-10):''}
/* все машины, которые уже приезжали с этим телефоном или госномером: у одного клиента их может быть несколько */
function carKey(b){var p=normPlate(b.plate);if(p)return 'p:'+p;var m=splitCar(b);return 'm:'+[m.brand,m.model,b.year].join('|').toLowerCase()}
function findPrev(){var pl=normPlate(fv('fPlate')),ph=phoneKey(fv('fPhone')),cars={},k,b,q;if(pl.length<4&&!ph)return [];
  for(k in state.b){b=state.b[k];if(!live(b)||k===edId)continue;
    if((pl.length>=4&&normPlate(b.plate)===pl)||(ph&&phoneKey(b.phone)===ph)){q=carKey(b);if(!cars[q]||(b.date+pad(b.start))>(cars[q].date+pad(cars[q].start)))cars[q]=b}}
  var r=Object.keys(cars).map(function(x){return cars[x]});
  r.sort(function(a,c){var ap=pl.length>=4&&normPlate(a.plate)===pl,cp=pl.length>=4&&normPlate(c.plate)===pl;if(ap!==cp)return ap?-1:1;return (c.date+pad(c.start))>(a.date+pad(a.start))?1:-1});
  return r.slice(0,6)}
var hintFor=null;
function hideHint(){var h=document.getElementById('fHint');h.style.display='none';h.innerHTML='';hintFor=null}
function showHint(){
  if(edId||!(canWrite&&KEY&&can('edit')))return;
  var list=findPrev();if(!list.length){hideHint();return}
  var sig=list.map(function(b){return b.id}).join(',');if(hintFor===sig)return;hintFor=sig;
  var h=document.getElementById('fHint'),f=list[0],names=[];
  list.forEach(function(b){if(b.client&&names.indexOf(b.client)<0)names.push(b.client)});
  var html='<span>Уже был'+(names.length>1?'и':'')+' у нас: <b>'+esc(names.join(', ')||'—')+(f.phone?' · +7 '+esc(phFmt(String(f.phone))):'')+'</b>'+(list.length>1?' · машин: '+list.length:'')+'</span><span class="sp"></span><button type="button" id="hNo">Нет</button>';
  list.forEach(function(b,i){var bm=splitCar(b);
    html+='<div class="hc"><span>'+esc([b.plate,bm.brand,bm.model,b.year].filter(Boolean).join(' ')||'машина без данных')+(b.km?' · '+fkm(b.km):'')+(names.length>1&&b.client?' · '+esc(b.client):'')+' <small>последний раз '+fshort(b.date)+'</small></span><button type="button" class="pri" data-hi="'+i+'">Подставить</button></div>'});
  h.innerHTML=html;h.style.display='flex';
  h.querySelectorAll('[data-hi]').forEach(function(btn){btn.onclick=function(){var b=list[+btn.dataset.hi],bm=splitCar(b);
    function put(id,v){if(v&&!fv(id).trim())sv(id,v)}
    put('fClient',b.client);if(b.phone&&!fv('fPhone').trim())setPhone(b.phone);
    /* машину выбрали из списка — её данные ставим целиком */
    sv('fPlate',b.plate||'');sv('fBrand',bm.brand||'');sv('fModel',bm.model||'');sv('fYear',b.year||'');
    fillModels();var km=document.getElementById('fKm');km.placeholder=b.km?'в прошлый раз '+fkm(b.km):'';
    h.style.display='none';clearMiss()}});
  document.getElementById('hNo').onclick=function(){h.style.display='none'};
}
var hintT=null;['fPlate','fPhone'].forEach(function(id){document.getElementById(id).addEventListener('input',function(){clearTimeout(hintT);hintT=setTimeout(showHint,250)})});
var fSrcV='';
function setSrc(v){fSrcV=SRC[v]?v:'';[].forEach.call(document.querySelectorAll('#fSrc button'),function(b){b.classList.toggle('on',b.dataset.src===fSrcV)});if(fSrcV){document.getElementById('fSrc').classList.remove('miss');if(typeof missMsg==='function')missMsg()}}
document.getElementById('fSrc').addEventListener('click',function(e){var t=e.target.closest('button');if(!t||t.disabled)return;setSrc(t.dataset.src)});
function collect(){
  return{date:fv('fDate'),post:fv('fPost'),start:+fv('fStart'),len:+fv('fLen'),type:fType,client:fv('fClient').trim(),phone:getPhone(),brand:fixBrand(fv('fBrand')),model:fv('fModel').trim(),ton:fType==='to'?fv('fTon'):'',year:digits(fv('fYear')),km:digits(fv('fKm')).replace(/^0+(?=\d)/,''),plate:fv('fPlate').trim().toUpperCase().replace(/\s+/g,''),desc:fv('fDesc').trim(),src:fSrcV,status:fv('fStatus'),by:fv('fBy').trim()};
}
function liveCheck(){if(!(canWrite&&KEY&&can('edit')))return;document.getElementById('fErr').textContent=check(collect(),edId)}
/* подсветка незаполненных обязательных полей */
function missEl(id){var el=document.getElementById(id);if(id==='fSrc')return el;return id==='fPhone'?el.closest('.ph'):(el.closest('.cb')||el)}
function markMiss(id){missEl(id).classList.add('miss')}
function clearMiss(){[].forEach.call(document.querySelectorAll('#frm .miss'),function(x){x.classList.remove('miss')})}
['fClient','fPhone','fBrand','fModel','fYear','fPlate','fKm','fDesc'].forEach(function(id){['input','change'].forEach(function(ev){document.getElementById(id).addEventListener(ev,function(){if(document.getElementById(id).value.trim()){missEl(id).classList.remove('miss');missMsg()}})})});
var MISSN={fSrc:'откуда клиент',fClient:'клиент',fPhone:'телефон',fBrand:'марку',fModel:'модель',fYear:'год выпуска',fPlate:'госномер',fKm:'пробег',fDesc:'комментарий'};
function missMsg(){var e=document.getElementById('fErr');if(e.textContent.indexOf('Заполните:')!==0)return;var left=Object.keys(MISSN).filter(function(id){return missEl(id).classList.contains('miss')});e.textContent=left.length?'Заполните: '+left.map(function(id){return MISSN[id]}).join(', '):''}
document.getElementById('fSave').onclick=function(){
  var d=collect(),err=check(d,edId),e=document.getElementById('fErr');
  var yNow=new Date().getFullYear();
  if(!err&&d.year&&(d.year.length!==4||+d.year<1950||+d.year>yNow+1))err='Год выпуска укажите четырьмя цифрами, от 1950 до '+(yNow+1);
  if(!err&&d.km&&+d.km>3000000)err='Проверьте пробег — слишком большое число';
  var pd=phLocal(fv('fPhone'));if(!err&&pd&&pd.length!==10)err='В номере телефона после +7 должно быть 10 цифр';
  clearMiss();
  if(!err){var need=[['fSrc','откуда клиент',d.src],['fClient','клиент',d.client],['fPhone','телефон',d.phone],['fBrand','марку',d.brand],['fModel','модель',d.model],['fYear','год выпуска',d.year],['fPlate','госномер',d.plate]].concat(edId?[]:[['fKm','пробег',d.km],['fDesc','комментарий',d.desc]]).filter(function(x){return !x[2]});
    if(need.length){err='Заполните: '+need.map(function(x){return x[1]}).join(', ');need.forEach(function(x){markMiss(x[0])});var f=document.getElementById(need[0][0]);if(f)f.focus()}}
  if(err){e.textContent=err;return}
  if(!(canWrite&&KEY&&can('edit'))){e.textContent='Нет прав на изменение записей';return}
  var cur0=edId&&state.b[edId];if(edId&&fBase&&cur0&&cur0.u!==fBase.u){cfForm(d,cur0);return}
  fCommit(d)};
function fCommit(d,merged){var e=document.getElementById('fErr');
  var id=edId||uid(),old=state.b[id]||{},u=me();
  d.car=[d.brand,d.model].filter(Boolean).join(' ');
  d.by=edId?(old.by||''):u.name;
  /* «клиент оповещён» отмечают во вкладке «Напоминания»; правка записи отметку сохраняет */
  if(old.wn){d.wn=old.wn;d.wnb=old.wnb||''}
  var ch=edId?hDiff(old,d):null;
  if(edId&&!Object.keys(ch).length){dlg.close();return}
  d.id=id;d.u=now();d.ub=u.name;d.ui=UID;d.c=old.c||d.u;
  d.h=(old.h||[]).concat([edId?{t:d.u,u:UID,n:u.name,a:'e',ch:ch}:{t:d.u,u:UID,n:u.name,a:'c'}]).slice(-60);
  state.b[id]=d;
  if(obPending&&!edId&&state.o&&state.o[obPending]){var ob1=JSON.parse(JSON.stringify(state.o[obPending]));if(ob1.st!=='done'){ob1.st='done';ob1.res='book';ob1.ct=now();ob1.cb=UID;ob1.cbn=u.name;ob1.bk=id;if(!ob1.resp)ob1.resp=UID;ob1.u=now();state.o[ob1.id]=ob1}}obPending=null;obBanUpd();
  try{localStorage.removeItem('zap-by')}catch(x){}
  var jump=d.date!==(old.date||cur);
  fBase=null;dlg.close();commit();if(jump)goto(d.date,true);
}
document.getElementById('fDel').onclick=function(){
  if(!delArm){delArm=true;this.textContent='Точно удалить запись?';this.className='eo arm';return}
  if(!(canWrite&&KEY&&can('del')))return;
  var b=state.b[edId];if(b){if(!b.del)jr('bdel',bkTxtB(b));var lh=(b.h||[])[(b.h||[]).length-1];state.b[edId]={id:edId,del:true,u:now(),ub:me().name,ui:UID,ht:lh?lh.t:0}}
  dlg.close();commit();
};
document.getElementById('fX').onclick=fClose;



