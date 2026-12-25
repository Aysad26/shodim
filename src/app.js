import {readRedirect,acceptInvitation} from './invite.js'
import {events, activities, districts} from './data.js'
import {url,publishableKey} from './config.js'
const $=id=>document.getElementById(id), app=$('app'), modal=$('modal')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const chip=(id,s,cls='')=>'<button type="button" data-act="'+id+'" class="'+cls+'">'+esc(s)+'</button>'
const pic=k=>'./assets/'+String(k).padStart(3,'0')+'.png?v=fan1'
const caption=k=>activities[k-1][1]==='Другое'?activities[k-1][0]:activities[k-1][1]
const cats=[...new Set(activities.map(a=>a[0]))]
const nowMSK=()=>new Date(Date.now()+10800000).toISOString().slice(0,10)
function date(days,hour){return new Date(Date.parse(nowMSK()+'T00:00:00+03:00')+(days*24+hour)*3600000).toISOString()}
const fmt=d=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(d))
let db=null,local=!url&&!publishableKey,screen='near',today=nowMSK(),query='',last=null,tab='joined',origin=[59.9368,30.3153],timer,entering=false,locked=false
let me={nickname:'Саша',birth_date:null,interests:[1,2,11,84],district:'',radius:0,strict_match:false}
let feed=local?events.map(e=>({...e,starts:date(e.days,e.hour),taken:e.base,mine:false,status:'published'})):[]
let msgs={},draftInterests=[],group=0
function persist(){if(local)localStorage.setItem('shodim.test.1',JSON.stringify({me,feed,msgs,today}))}
async function rpc(name,values={}){
 const {data,error}=await db.rpc('sh_'+name,values)
 if(error)throw Error(error.message)
 return data
}
async function sync(){if(!local){me=await rpc('profile');feed=await rpc('feed')}else persist()}
function error(e){let msg=e?.message||'Что-то пошло не так. Попробуйте ещё раз.'
 if(modal.open){let out=$('error');if(!out){out=document.createElement('p');out.id='error';out.role='alert';modal.append(out)}out.textContent=msg;out.scrollIntoView({block:'nearest'})}
 else toast(msg)}
function toast(msg){const q=$('toast');q.textContent=msg;q.hidden=false;clearTimeout(timer);timer=setTimeout(()=>q.hidden=true,3600)}
function popup(html){modal.innerHTML='<div class="stack">'+html+'</div>';if(!modal.open)modal.showModal();modal.scrollTop=0}
const close=()=>modal.close()
const buttonClose=()=>chip('close','Закрыть','plain')
const field=(title,content)=>'<label class="field">'+title+content+'</label>'
const select=(name,entries,val)=>'<select name="'+name+'">'+entries.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(v)===String(val)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
const options=districts.map(s=>[s,s])
const selected=()=>'<div class="interests" tabindex="0" aria-label="Мои интересы">'+me.interests.map(k=>'<figure><img src="'+pic(k)+'" alt=""><figcaption>'+esc(caption(k))+'</figcaption></figure>').join('')+'</div>'
// Use the three approved Figma compositions for the corresponding fixtures only.
const fixtures = {
 1: {kind:1, image:'run'},
 2: {kind:11, image:'ping'},
 3: {kind:84, image:'walk'}
}
function fixture(e){
 const preset=fixtures[e.id]
 return e.fictional && preset?.kind===e.kind ? preset : null
}
function artwork(e){
 const preset=fixture(e)
 if(preset)return '<img class="cover" alt="" src="./assets/'+preset.image+'.png?v=fan1">'
 const category=cats.indexOf(activities[e.kind-1][0])
 const palette=e.kind===11?5:e.kind===84?1:category
 return '<span class="cover fan fan-'+palette+'" aria-hidden="true"><img src="'+pic(e.kind)+'" alt=""></span>'
}
function km(e){let rad=Math.PI/180,dy=(e.lat-origin[0])*rad,dx=(e.lon-origin[1])*rad
 return 12742*Math.asin(Math.sqrt(Math.sin(dy/2)**2+Math.cos(e.lat*rad)*Math.cos(origin[0]*rad)*Math.sin(dx/2)**2))}
function distance(e){return km(e)<1?Math.round(km(e)*1000)+' м':km(e).toFixed(1).replace('.',',')+' км'}
function matches(e){
 return (!me.radius||km(e)<=me.radius)&&(!me.district||e.district===me.district)&&(!me.strict_match||me.interests.includes(e.kind))&&e.status==='published'&&Date.parse(e.starts)>Date.now()&&!e.mine}
function score(e){return me.interests.includes(e.kind)?2:me.interests.some(i=>activities[i-1][0]===activities[e.kind-1][0])?1:0}
function list(){return feed.filter(matches).sort((a,b)=>score(b)-score(a)||Date.parse(a.starts)-Date.parse(b.starts)||km(a)-km(b))}
function current(){if($('login'))return;return list().find(e=>!e.state&&e.taken<e.capacity)}
function info(e){return '<div class="between"><span class="tag">'+esc(caption(e.kind))+'</span><span class="distance">'+distance(e)+' от вас</span></div><h2>'+esc(e.title)+'</h2><div class="date">'+fmt(e.starts)+'</div><p>'+esc(e.area)+'</p>'}
function host(e){
 const avatar=fixture(e)?'<img alt="" class="avatar" src="./assets/host'+e.id+'.png">':'<div class="avatar">'+esc(e.host[0])+'</div>'
 return '<div class="host">'+avatar+'<div><strong>'+esc(e.host)+(e.age?', '+e.age:'')+'</strong><br><small>Организатор</small></div></div>'}
function empty(){return '<div class="box empty stack"><img alt="" src="'+pic(79)+'"><h2>Пока всё</h2><p>Попробуйте другой район или радиус.</p>'+chip('filter','Изменить условия','primary')+chip('restore','Вернуть пропущенные')+'</div>'}
function card(e){return e?'<section id="card" class="box maincard"><div class="hero" data-act="open:'+e.id+'">'+artwork(e)+'<div>'+info(e)+'</div></div><hr class="divider"><div class="between">'+host(e)+'<strong class="desktop">'+e.taken+' из '+e.capacity+' идут</strong>'+chip('open:'+e.id,'Подробнее →')+'</div><hr class="divider"><div class="actions">'+chip('skipped:'+e.id,'← Пропустить')+chip('saved:'+e.id,'Сохранить →','primary')+'</div></section>':empty()}
function filters(){return '<form id="filters" class="stack"><h3>Где искать</h3>'+field('Район Петербурга',select('district',[['','Все районы'],...options],me.district))+field('Радиус от точки',select('radius',[0,1,3,5,10,25].map(n=>[n,n?n+' км':'Без лимита']),me.radius))+field('Точка отсчёта',select('origin',[['0','м. Адмиралтейская'],['1','м. Петроградская'],['2','м. Московские ворота'],['gps','Моё местоположение']],pointIndex))+'<label class="check"><input type="checkbox" name="only" '+(me.strict_match?'checked':'')+'> Только мои интересы</label><button class="primary">Применить</button></form>'}
let pointIndex='0'
const points=[[59.9368,30.3153],[59.9664,30.3112],[59.891,30.318]]
function aside(){return '<aside class="box">'+filters()+'<hr class="divider"><div class="between"><h3>Интересы</h3>'+chip('prefs','Выбрать','plain')+'</div>'+selected()+'<small>Сначала показываем встречи по выбранным интересам.</small></aside>'}
function row(e){return '<button class="item" data-act="open:'+e.id+'">'+artwork(e)+'<span class="summary"><small>'+fmt(e.starts)+' · '+distance(e)+'</small><strong>'+esc(e.title)+'</strong><small>'+esc(e.area)+' · '+(e.status==='pending'?'На проверке':e.status==='cancelled'?'Отменено':e.taken+' из '+e.capacity)+'</small></span></button>'}
function results(){return list().filter(e=>[e.title,e.area,e.district,caption(e.kind)].join(' ').toLowerCase().includes(query.toLowerCase())).map(row).join('')||empty()}
function view(){
 if(screen==='near')return '<div class="grid"><div>'+card(current())+'<div class="help">'+(last?chip('undo','↶ Вернуть предыдущую','plain'):'Сохранение не занимает место. Откройте встречу для записи.')+'</div></div>'+aside()+'</div>'
 if(screen==='search')return '<div class="grid"><div class="stack"><input aria-label="Поиск" id="q" type="search" placeholder="Занятие или место" value="'+esc(query)+'"><div id="results" class="stack">'+results()+'</div></div>'+aside()+'</div>'
 if(screen==='mine'){let rows=feed.filter(e=>tab==='created'?e.mine:e.state===tab)
 return '<div class="stack"><div class="row wrap">'+[['joined','Иду'],['saved','Сохранено'],['created','Создаю']].map(([v,s])=>chip('tab:'+v,s,v===tab?'primary':'')).join('')+'</div>'+(rows.map(row).join('')||'<p>Здесь пока нет встреч.</p>'+chip('near','Открыть подборку'))+'</div>'}
 return '<section class="narrow box stack"><h2>'+esc(me.nickname)+'</h2><small>Санкт-Петербург</small>'+chip('edit','Изменить профиль')+'<div class="between"><h3>Мои интересы</h3>'+chip('prefs','Настроить','plain')+'</div>'+selected()+chip('filter',(me.district||'Все районы')+' · '+(me.radius?me.radius+' км':'Весь город'))+chip('create','Создать встречу','primary')+(local?chip('reset','Сбросить тестовые данные','danger'):chip('signout','Выйти','danger'))+'</section>'
}
function render(){
 let names={near:'Рядом',search:'Поиск',mine:'Мои',profile:'Профиль'}
 app.innerHTML='<div class="notice">'+(local?'Локальный тест · изменения только в этом браузере':'Закрытый тест')+' · Встречи вымышлены</div><header><button class="logo" data-act="near">Сходим?</button><nav>'+Object.keys(names).map(k=>chip(k,k==='mine'?'Мои':names[k],k===screen?'on':'')).join('')+'</nav>'+chip('create','＋ Создать','primary')+'</header><main><div class="topline"><h1>'+({near:'Встречи рядом',mine:'Мои встречи'}[screen]||names[screen])+'</h1>'+(['near','search'].includes(screen)?chip('filter','Фильтры','mobile'):'')+'</div>'+view()+'</main>'
}
function openEvent(e){
 const joined=e.state==='joined'||e.mine,ready=e.status==='published',active=ready&&Date.parse(e.starts)>Date.now()
 popup('<div class="between"><strong>'+(e.fictional?'Тестовая встреча':'Ваша встреча')+'</strong>'+buttonClose()+'</div>'+artwork(e)+info(e)+host(e)+'<div class="muted">'+e.taken+' из '+e.capacity+' идут · бесплатно</div><p>'+esc(e.details)+'</p>'+
 (!ready?'<div class="point">'+(e.status==='pending'?'Ожидает проверки':'Встреча отменена')+'</div>':joined?'<div class="point"><b>Точка сбора</b><br>'+esc(e.point)+'</div>'+chip('chat:'+e.id,'Открыть чат','primary'):active&&e.taken<e.capacity?chip('confirm:'+e.id,'Участвовать','primary'):'<p>Запись закрыта</p>')+
 (e.mine&&e.status!=='cancelled'?chip('cancel:'+e.id,'Отменить встречу','danger'):e.state==='joined'?chip('leave:'+e.id,'Отменить участие','danger'):e.state==='saved'?chip('clear:'+e.id,'Убрать из сохранённых'):''))
}
async function decide(e,d){
 if(local){if(d==='joined'&&e.state!=='joined'){if(e.taken>=e.capacity)throw Error('Все места заняты');e.taken++}
 if(d==='leave'&&e.state==='joined')e.taken--
 e.state=['leave','clear'].includes(d)?null:d}
 else await rpc('decide',{event_id:e.id,decision:d})
 await sync()
}
function picker(){
 let items=activities.map(([cat,name],i)=>cat===cats[group]?'<button class="'+(draftInterests.includes(i+1)?'on':'')+'" data-act="pick:'+(i+1)+'" type="button" aria-pressed="'+draftInterests.includes(i+1)+'"><img alt="" src="'+pic(i+1)+'">'+esc(name)+'</button>':'').join('')
 popup('<div class="between"><h2>Мои интересы</h2>'+buttonClose()+'</div><div class="row wrap">'+cats.map((s,i)=>chip('group:'+i,s,i===group?'primary':'')).join('')+'</div><div class="picker">'+items+'</div>'+chip('applyPrefs','Сохранить · '+draftInterests.length,'primary'))
}
async function saveProfile(data){
 let next={...me,...data}
 me=local?next:await rpc('profile',{settings:next});persist();last=null;close();render()
}
function creation(){
 popup('<div class="between"><h2>Новая встреча</h2>'+buttonClose()+'</div><form class="stack" id="draft"><div id="preview">'+artwork({kind:1})+'</div>'+field('Вид встречи',select('kind',activities.map(([cat,n],i)=>[i+1,cat+' · '+n]),1))+
 field('Название','<input name="title" required minlength="3" maxlength="85">')+
 field('Дата и время в Петербурге','<input name="starts" required type="datetime-local" value="'+new Date(Date.parse(date(1,19))+10800000).toISOString().slice(0,16)+'">')+
 field('Район',select('district',options,'Центральный'))+field('Ориентир для всех','<input name="area" required minlength="2" maxlength="100">')+
 '<div class="row">'+field('Широта ориентира','<input type="number" name="lat" required step="any" min="59.6" max="60.3" placeholder="59.94">')+field('Долгота','<input type="number" name="lon" required step="any" min="29.3" max="31" placeholder="30.31">')+'</div>'+
 field('Точка сбора для участников','<input name="point" required minlength="2" maxlength="180">')+field('Мест с организатором','<input type="number" name="capacity" min="2" max="100" value="6" required>')+
 field('Описание','<textarea name="details" maxlength="1200"></textarea>')+'<button class="primary">Отправить на проверку</button></form>')
}
let chatTimer
async function messages(e,text){
 if(local){msgs[e.id]??=[];if(text){msgs[e.id].push({nickname:me.nickname,body:text});persist()}return msgs[e.id]}
 return rpc('chat',{event_id:e.id,message_text:text||null})
}
async function readChat(e,body){
 let log=await messages(e,body)
 if(!$('log')||$('log').dataset.event!==String(e.id))return
 $('log').innerHTML=log.map(m=>'<div class="msg"><b>'+esc(m.nickname)+'</b><p>'+esc(m.body)+'</p></div>').join('')||'<p>Начните обсуждение встречи.</p>'
 $('log').scrollTop=$('log').scrollHeight
}
function chat(e){
 popup('<div class="between"><h3>'+esc(e.title)+'</h3>'+buttonClose()+'</div><div class="log" id="log" data-event="'+e.id+'"></div><form class="row" id="chat" data-id="'+e.id+'"><input name="body" placeholder="Сообщение" aria-label="Сообщение" maxlength="800" required><button class="primary">Отправить</button></form>')
 clearInterval(chatTimer)
 if(!local)chatTimer=setInterval(()=>readChat(e).catch(()=>{clearInterval(chatTimer);close();toast('Чат недоступен')}),7000)
 return readChat(e)
}
modal.addEventListener('close',()=>clearInterval(chatTimer))
const item=id=>feed.find(e=>e.id===Number(id))
async function action(str){
 const [key,arg]=str.split(':'),e=item(arg)
 if(['near','search','mine','profile'].includes(key)){close();screen=key;if(!local)await sync();render();return}
 switch(key){
 case 'close':return close()
 case 'open':return openEvent(e)
 case 'tab':tab=arg;return render()
 case 'filter':return popup('<div class="between"><h2>Фильтры</h2>'+buttonClose()+'</div>'+filters().replace('id="filters"','id="mobileFilter"'))
 case 'prefs':draftInterests=[...me.interests];return picker()
 case 'group':group=Number(arg);return picker()
 case 'pick':{let k=Number(arg);draftInterests=draftInterests.includes(k)?draftInterests.filter(n=>n!==k):[...draftInterests,k];let opt=modal.querySelector('[data-act="pick:'+k+'"]');opt.classList.toggle('on');opt.setAttribute('aria-pressed',String(draftInterests.includes(k)));modal.querySelector('[data-act=applyPrefs]').textContent='Сохранить · '+draftInterests.length;return}
 case 'applyPrefs':return saveProfile({interests:draftInterests,strict_match:draftInterests.length?me.strict_match:false})
 case 'edit':return popup('<div class="between"><h2>Профиль</h2>'+buttonClose()+'</div><form class="stack" id="edit">'+field('Имя','<input required name="nickname" maxlength="40" value="'+esc(me.nickname)+'">')+field('Дата рождения, необязательно','<input type="date" name="birth_date" max="'+nowMSK()+'" value="'+esc(me.birth_date)+'">')+'<button class="primary">Сохранить</button></form>')
 case 'create':return creation()
 case 'chat':return chat(e)
 case 'saved':case 'skipped':await decide(e,key);last=e.id;render();return toast(key==='saved'?'Сохранено без записи':'Пропущено')
 case 'undo':if(last){let prior=item(last);if(prior&&['saved','skipped'].includes(prior.state))await decide(prior,'clear');last=null}return render()
 case 'restore':for(let m of feed.filter(m=>m.state==='skipped'))await decide(m,'clear');last=null;return render()
 case 'confirm':return popup('<h2>'+esc(e.title)+'</h2><strong>'+fmt(e.starts)+' · '+esc(e.area)+'</strong><p>Вы займёте одно место. Встреча тестовая, ехать никуда не нужно.</p>'+chip('joined:'+e.id,'Подтвердить участие','primary')+chip('open:'+e.id,'Назад'))
 case 'joined':await decide(e,key);last=null;render();return openEvent(item(arg))
 case 'leave':case 'cancel':return popup('<h2>'+(key==='leave'?'Освободить место?':'Отменить встречу?')+'</h2><p>Доступ к чату закроется.</p>'+chip('open:'+e.id,'Вернуться')+chip('yes'+key+':'+arg,'Да, отменить','danger'))
 case 'yescancel':if(local)e.status='cancelled';else await rpc('cancel',{event_id:e.id});await sync();close();return render()
 case 'yesleave':case 'clear':await decide(e,key==='yesleave'?'leave':'clear');last=null;close();return render()
 case 'reset':localStorage.removeItem('shodim.test.1');return location.reload()
 case 'signout':await db.auth.signOut();feed=[];last=null;screen='near';query='';origin=[59.9368,30.3153];return login(false)
 }
}
async function submit(form){
 const data=Object.fromEntries(new FormData(form))
 if(form.id==='filters'||form.id==='mobileFilter'){
 let pos=data.origin==='gps'?await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(p=>ok([p.coords.latitude,p.coords.longitude]),()=>no(Error('Выберите станцию метро вручную.')),{timeout:8000})):points[Number(data.origin)]
 if(data.only&&!me.interests.length)throw Error('Сначала выберите интересы в профиле')
 pointIndex=data.origin;origin=pos;return saveProfile({radius:Number(data.radius),strict_match:!!data.only,district:data.district})}
 if(form.id==='edit'){data.nickname=data.nickname.trim();if(!data.nickname)throw Error('Укажите имя');data.birth_date=data.birth_date||null;return saveProfile(data)}
 if(form.id==='chat'){if(!data.body.trim())return;await readChat(item(form.dataset.id),data.body.trim());return form.reset()}
 if(form.id==='draft'){
 let d={...data,kind:+data.kind,lat:+data.lat,lon:+data.lon,capacity:+data.capacity,starts:new Date(data.starts+':00+03:00').toISOString()}
 if(Date.parse(d.starts)<=Date.now())throw Error('Укажите будущее время')
 if(local)feed.push({...d,id:Date.now(),status:'pending',fictional:true,host:me.nickname,mine:true,taken:1})
 else await rpc('create',{draft:d})
 await sync();screen='mine';tab='created';close();render();return toast('Встреча на проверке')}
 if(form.id==='login'){
 if(entering&&(await db.auth.getSession()).data.session?.user.id!==entering.id)throw Error('Пользователь изменился. Откройте приглашение заново.')
 let result=entering?await db.auth.updateUser({password:data.password}):await db.auth.signInWithPassword(data)
 if(result.error)throw Error('Проверьте почту, пароль и срок приглашения.')
 localStorage.removeItem(passwordKey);entering=false;await sync();render();if(me.nickname==='Участник')await action('edit')
 }
}
function login(invite){
 entering=invite;app.innerHTML='<main><section class="box narrow stack"><h1>Сходим?</h1><h3>'+(invite?'Вас пригласили! '+esc(invite.email):'Вход по приглашению')+'</h3><form class="stack" id="login">'+(invite?'':field('Почта','<input type="email" name="email" autocomplete="email" required>'))+field(invite?'Придумайте пароль':'Пароль','<input type="password" name="password" autocomplete="'+(invite?'new-password':'current-password')+'" required minlength="10">')+'<button class="primary">'+(invite?'Сохранить пароль':'Войти')+'</button></form><small>Доступ только для приглашённых участников.</small></section></main>'
}
async function run(callback){if(locked)return;locked=true;try{await callback()}catch(e){error(e)}finally{locked=false}}
let swiped=0,drag=null
document.addEventListener('click',e=>{let el=e.target.closest('[data-act]');if(el&&Date.now()>swiped)run(()=>action(el.dataset.act))})
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target))})
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;$('results').innerHTML=results()}if(e.target.name==='kind')$('preview').innerHTML=artwork({kind:Number(e.target.value)})})
document.addEventListener('pointerdown',e=>{if(!modal.open&&e.target.closest('#card')&&!e.target.closest('button'))drag=[e.clientX,e.clientY]})
document.addEventListener('pointercancel',()=>drag=null)
document.addEventListener('pointerup',e=>{if(!drag)return;let x=e.clientX-drag[0],y=e.clientY-drag[1];drag=null;if(Math.abs(x)>65&&Math.abs(x)>1.6*Math.abs(y)&&current()){swiped=Date.now()+400;run(()=>action((x>0?'saved:':'skipped:')+current().id))}})
document.addEventListener('keydown',e=>{if(modal.open||screen!=='near'||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,button,select')||!current())return
 let map={ArrowRight:'saved',ArrowLeft:'skipped',Enter:'open'}
 if(map[e.key]){e.preventDefault();run(()=>action(map[e.key]+':'+current().id))}})
const passwordKey='shodim.password.pending'
async function start(){
 const redirect=readRedirect(location,history)
 if(local){
 if(redirect){app.textContent='Приглашение можно открыть только после подключения Supabase. Сохраните письмо и попробуйте позже.';return}
 const prior=JSON.parse(localStorage.getItem('shodim.test.1')||'null')
 if(prior){me=prior.me;feed=prior.feed;msgs=prior.msgs
 if(prior.today!==today)for(const e of feed)if(e.days)e.starts=date(e.days,e.hour)
 }
 render();return}
 if(!url||!publishableKey||!publishableKey.startsWith('sb_publishable_'))throw Error('Проверьте настройки Supabase')
 const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.89.0')
 db=createClient(url,publishableKey,{auth:{detectSessionInUrl:false}})
 if(redirect){
  const user=await acceptInvitation(db.auth,redirect)
  if(!user){login(false);toast('Ссылка недействительна или уже использована.');return}
  localStorage.setItem(passwordKey,user.id)
  return login(user)
 }
 const {data}=await db.auth.getSession()
 if(!data.session)return login(false)
 if(localStorage.getItem(passwordKey)===data.session.user.id)return login(data.session.user)
 await sync();render()
}
start().catch(e=>{app.textContent='Не удалось открыть приложение. Обновите страницу.';error(e)})
