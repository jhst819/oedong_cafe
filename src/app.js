const $=s=>document.querySelector(s), app=$('#app'), panel=$('#panel'), toastEl=$('#toast')
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const icon=n=>'<svg class="ic" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">'+ICONS[n]+'</svg>'
const btn=(act,label,cl='',attr='')=>`<button type="button" data-act="${act}" class="${cl}" ${attr}>${label}</button>`
const ib=(act,i,l,cl='icon')=>btn(act,icon(i),cl,`aria-label="${esc(l)}" title="${esc(l)}"`)
const logo=()=>`<img alt="OEDONG CAFE" src="${ART.logo}">`
const mascot=i=>`<img alt="" src="${ART['bean'+i]}">`
const no=o=>String(o.no).padStart(3,'0'), cash=n=>n.toLocaleString('ko-KR')+'원', stamp=t=>iso_(t).slice(11)
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
const inStore=(s,k)=>{try{return window[s].getItem(k)}catch{return null}}
const putStore=(s,k,v)=>{try{window[s].setItem(k,v);return true}catch{return false}}
const roleMap={order:['Coffee','교직원 주문','메뉴를 고르고 내 주문을 확인해요.'],student:['Tablet','학생 태블릿','주문을 확인하고 배달·픽업을 관리해요.'],board:['Monitor','전자칠판','진행 중인 주문을 크게 보여 줘요.'],admin:['Settings','교사 관리','영업, 메뉴, 연습, 수업 기록을 관리해요.']}
const stages={new:'새 주문',making:'만드는 중',ready:'배달 준비',pickup:'픽업 대기',out:'배달 중',hold:'미전달',done:'전달 완료',cancel:'주문 취소'}
const cups={shared:'다회용컵',own:'개인컵',single:'일회용컵'}
const baseKey=PAGES?'oedong.pages.2.':'oedong.cafe.1.',demoKey=baseKey+'sample',guestKey=baseKey+'guest'
let guest=inStore('localStorage',guestKey)||id();putStore('localStorage',guestKey,guest)
let role=INIT,view='menu',filter='all',s=null,offset=0,token='',cart=[],draft=null,checkout={method:'delivery',name:'',place:'',id:id()},studentTab='make',admTab='open',unfold=false,busy=false,fetching=0,shownGate='',localMemory=null,toastTimer,adminDraft,dirty=false,lastDate='',recDate='',lastCv=0
const clock=()=>Date.now()+offset, config=()=>s.c, gate=()=>s.training?'practice':gate_(config(),s.used,clock())
const rolesAllowed=()=>Object.keys(roleMap)
function toast(t){
 clearTimeout(toastTimer);(panel.open?panel:document.body).appendChild(toastEl);toastEl.textContent=t
 toastTimer=setTimeout(()=>{toastEl.textContent=''},3600)
}
function showDialog(title,content,actions='',keep=false){
 const scroll=keep?panel.scrollTop:0
 if(panel.contains(toastEl))document.body.appendChild(toastEl)
 panel.innerHTML=`<div class="between dtitle"><h2>${title}</h2>${ib('close','X','닫기')}</div><div class="dbody">${content}</div>${actions?'<div class="dbottom">'+actions+'</div>':''}`
 if(!panel.open)panel.showModal();panel.scrollTop=scroll
}
function dismiss(){if(panel.open)panel.close();if(panel.contains(toastEl))document.body.appendChild(toastEl)}
function empty(title,msg='',action='',b=1){return `<div class="empty">${mascot(b)}<h3>${title}</h3>${msg?'<p>'+msg+'</p>':''}${action}</div>`}
function ask(title,msg,action,label){showDialog(title,`<p>${msg}</p>`,`<div class="bar">${btn('close','돌아가기','secondary')}${btn(action,label,'primary')}</div>`)}
function sampleData(){
 const t=Date.now(),d=first_(t,true),day=day_();d.days[d.c.date]=day;day.opened=d.c.start;day.from=d.c.start;day.to=d.c.end;day.period=d.c.period
 const arr=[['가람','본교무실','ame','cold',0],['나래','보건실','lat','hot',2],['다온','','van','cold',3]]
 arr.forEach(([name,place,menu,temp,num],i)=>{
  let a=t-720000+65000*i
  let o=take_(d,day,{name:'예시'+name,guest:id(),date:d.c.date,cv:d.cv,id:id(),place,method:place?'delivery':'pickup',slot:'now',items:[{id:menu,temp,qty:1,cup:i===1?'own':'shared',note:i===0?'얼음을 조금만 넣어 주세요.':''}]},a,true)
  for(let j=0;j<num;j++)process_(o,'advance',a+=65000)
 })
 return d
}
function demoCall(r){
 let raw=inStore('localStorage',demoKey)||localMemory, d=raw?JSON.parse(raw):sampleData()
 if(!raw&&inStore('localStorage',demoKey)===null){localMemory=JSON.stringify(d);putStore('localStorage',demoKey,localMemory)}
 if(r.action==='sync'&&d.ver===r.ver)return {same:true,now:Date.now()}
 if(!['sync','login'].includes(r.action)){
   if(r.action==='resetDemo')d=sampleData()
   else change_(d,r,r.role,Date.now())
   const json=JSON.stringify(d)
   if(!putStore('localStorage',demoKey,json)&&inStore('localStorage',demoKey))throw Error('저장 공간이 부족합니다. 사진 용량을 줄여 주세요.')
   localMemory=json
 }
 return snapshot_(d,r,r.role,Date.now())
}
function transport(r){
 if(PAGES)return pagesCall(r)
 if(DEMO){const run=()=>demoCall(r);return navigator.locks?navigator.locks.request(demoKey,run):Promise.resolve().then(run)}
 return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(new Error(e.message||'서버에 연결할 수 없어요.'))).rpc(r))
}
function netError(msg){
 const box=$('#net');box.hidden=!msg;box.textContent=msg||''
 const status=$('[data-health]')
 if(status){status.textContent=msg?'연결 확인 중':'주문표 연결됨';status.classList.toggle('off',!!msg)}
}
function sessionKey(){return baseKey+role}
function saveView(v){role=v;token=inStore('sessionStorage',sessionKey())||'';s=null;fetching++;view='menu';studentTab='make';admTab='open';unfold=false;adminDraft=null;dirty=false;lastDate='';recDate='';busy=false}
async function call(action='sync',data={},opts={}){
 const read=action==='sync'
  if(busy||pendingWrites.length||(!DEMO&&role!=='order'&&!token&&action!=='login'))return false
 const job=++fetching, current=role
 if(action==='order'&&PAGES)rememberOrder(data)
 let clicked=document.activeElement
 if(!read){
  busy=true;if(clicked?.tagName==='BUTTON'&&!clicked.disabled){clicked.disabled=true;clicked.setAttribute('aria-busy','true')}
  if(!DEMO)toast('저장하고 있어요…')
 }
 try{
   const next=await transport({action,data,role,token,guest,ver:read&&!opts.full&&s&&!(PAGES&&role==='order'&&checkingOrder)?s.ver:0})
   if(job!==fetching||role!==current)return false
   if(action==='order'&&!next.orders?.some(o=>o.id===data.id))throw Object.assign(Error('내 주문에서 접수 여부를 확인해 주세요.'),{unconfirmed:true})
   netError('');offset=next.now-Date.now()
   if(!read)toastEl.textContent=''
   if(next.same){if(s&&role==='order'&&gate()!==shownGate&&!panel.open)render();return true}
   if(next.token){token=next.token;putStore('sessionStorage',sessionKey(),token)}
   if(PAGES&&read&&role==='order'&&checkingOrder&&checkReceipt(next))return true
   if(s&&role==='order'&&next.cv!==s.cv)checkout.slot=''
   if(s&&role==='order'&&next.cv!==s.cv&&(cart.length||$('#request'))){
     dismiss();cart=[];checkout.id=id();toast('영업 설정이 바뀌어 메뉴를 다시 골라야 해요.')
   }
   s=next
   restoreWrites()
   // Older deployments have no concept of a verified retrospective handoff.
   if(role==='admin'&&!s.batchVersion&&!s.training&&s.orders.some(o=>o.times.after)){
    const today=s.history.find(h=>h.date===s.c.date)
    if(today){
     const {made,after,makeSecs,deliverSecs,breakdown}=summarize_({orders:s.orders})
     Object.assign(today,{made,after,makeSecs,deliverSecs,breakdown})
    }
   }
   if(!opts.quiet&&!(read&&role==='admin'&&dirty))render()
   return true
  }catch(e){
   if(job!==fetching||role!==current)return false
   if(PAGES&&action==='order'){
    if(e.unconfirmed){
     uncertainOrder()
     setTimeout(()=>{if(role==='order'&&checkingOrder&&!busy)call('sync',{},{full:true})},1200)
     return false
    }
    forgetOrder()
   }
   if(PAGES&&e.unconfirmed&&!s&&(read||action==='login')){netError('');toastEl.textContent='';schoolUnavailable();return false}
   const msg=String(e.message||e).replace(/^(Exception: |Error: )+/,'')
   if(msg.includes('입장 코드가 필요')){lockScreen();toast(msg)}
   else if(read){netError('연결 확인 중 · '+msg+' 새로고침해 주세요.');if(!s)app.innerHTML=header()+empty('새로고침이 필요해요.',esc(msg),btn('retry','다시 시도','primary'))}
   else {toast(msg); if(action!=='login')setTimeout(()=>call('sync',{}, {full:true}),250)}
   return false
 }finally{
   if(!read){busy=false;if(clicked?.getAttribute?.('aria-busy')){clicked.disabled=false;clicked.removeAttribute('aria-busy')}}
 }
}
function enter(r){
 if(!rolesAllowed().includes(r))return
 if(PAGES)syncSchoolAddress(r)
 if(!DEMO&&role!=='order'&&role!==r)putStore('sessionStorage',sessionKey(),'')
 resetWriter();dismiss();netError('');saveView(r);window.scrollTo(0,0)
 if(!DEMO&&role!=='order'&&!token){loginScreen();return}
 app.innerHTML=header()+`<main class="container center">주문 정보를 불러오고 있어요…</main>`
 call()
}
function lockScreen(){resetWriter();dismiss();token='';s=null;putStore('sessionStorage',sessionKey(),'');loginScreen()}
function loginScreen(){
 app.innerHTML=header()+`<main class="container"><div class="card gate">${mascot(1)}<h2 class="center">${roleMap[role][1]}</h2><p class="center muted sp mb">교사가 관리하는 ‘외동_시작’ 시트에서<br>이 화면의 입장 코드를 확인하세요.</p><form id="login" class="stack"><input type="password" id="pin" maxlength="32" autocomplete="off" required placeholder="입장 코드" aria-label="입장 코드"><button class="primary">입장하기</button></form></div></main>`
}
function header(){
 const customer=role==='order',count=qty_(cart),display=role==='board'&&s
 return `<header class="top"><div class="container topbar">${btn('role:order',logo(),'logo','aria-label="외동 카페 주문 홈"')}
 ${display?boardHeading():customer?`<nav class="nav">${btn('home','메뉴 주문',view==='menu'?'selected':'')}${btn('mine','내 주문',view==='mine'?'selected':'')}</nav>`:`<strong class="row gap role-title">${icon(roleMap[role][0])}${roleMap[role][1]}</strong>`}
 <div class="tools">${display?btn('boardMenu',icon(boardMenu?'ListOrdered':'Coffee')+'<span>'+(boardMenu?'주문별':'메뉴별')+'</span>','switch viewMenu','aria-label="'+(boardMenu?'주문별 보기':'메뉴별 보기')+'"')+syncBtn()+(document.fullscreenEnabled?ib('fullscreen','Maximize','전체 화면'):''):''}${DEMO&&!display?'<span class="demo-label">이 기기에서 체험 중</span>':''}
 ${customer?btn('cart',icon('ShoppingBag')+`<span class="count">${count}</span>`,'cartbtn','aria-label="장바구니 '+count+'잔"'):(!DEMO&&token?ib('lock','LockKeyhole','화면 잠그기'):'')}
 ${btn('roles',icon('LayoutGrid')+'<span>화면 전환</span>'+icon('ChevronDown'),'switch','aria-label="화면 전환"')}</div></div></header>`
}
function changeRole(){
 showDialog('화면 전환',`<div class="stack">${DEMO?'<div class="callout">이 기기에서만 사용하는 체험판이에요. 가상의 이름으로 연습해 주세요. 다른 기기와 주문을 공유하려면 Google 설치본을 사용하세요.</div>':''}${rolesAllowed().map(k=>btn('role:'+k,icon(roleMap[k][0])+`<span class="grow">${roleMap[k][1]}<small>${roleMap[k][2]}</small></span>`+icon(k===role?'Check':'ChevronRight'),'rolebtn '+(k===role?'current':''))).join('')}</div>`)
}
function render(){
 if(!s)return
 shownGate=gate()
 if(role==='admin'&&(!adminDraft||!dirty))adminDraft=cp_(config())
 const guide=role==='admin'?$('#adminGuide'):null
 const guideFocus=guide?.contains(document.activeElement)?document.activeElement:null
 app.innerHTML=header()+(s.training&&!['order','board'].includes(role)?'<div class="practice">연습 모드 · 실제 주문과 따로 관리해요.</div>':'')+`<main class="container ${role==='board'?'boards':role}">`+(role==='order'?(view==='menu'?menu():mine()):role==='student'?student():role==='board'?board():admin())+'</main>'
 if(role==='admin')mountAdminGuide(guide,guideFocus)
 if(role==='student'&&festivalOn())preventDoubleHandoff()
}
function scene(){
 return `<div class="scene" aria-hidden="true"><svg class="squiggle" viewBox="0 0 540 230" preserveAspectRatio="none" fill="none">
 <defs><filter id="ink" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.33333 -0.33333 -0.33333 1 0"/></filter></defs>
 <path fill="#e8ceb0" opacity=".66" d="M-5 240Q65 136 260 183T560 140V250Z"/>
 <path d="M0 170C52 176 103 71 50 72S71 167 129 69M419 119C498 166 542 66 503 72C462 79 498 147 569 95" stroke="#bb8c60" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="5 8"/>
 <g fill="#bd7952"><path d="M201 23q2 13 12 15-10 2-12 16-2-14-12-16 10-2 12-15M477 123q3 10 11 13-9 3-11 13-2-10-11-13 9-2 11-13M70 135q2 10 9 11-7 2-9 11-2-9-9-11 7-1 9-11"/><circle cx="391" cy="43" r="4"/><circle cx="216" cy="22" r="2.7"/><circle cx="54" cy="154" r="3"/></g>
 <g stroke="#966443" stroke-linecap="round" stroke-width="3"><path d="M115 43l-5-12M105 50l-11-7M458 62l9-12M466 69l14-3"/></g>
 <g fill="#7c543b" opacity=".7"><ellipse cx="130" cy="205" rx="52" ry="4"/><ellipse cx="281" cy="199" rx="58" ry="4"/><ellipse cx="415" cy="206" rx="55" ry="4"/></g></svg>
 <span class="bean one">${mascot(0)}</span><span class="bean two">${mascot(1)}</span><span class="bean three">${mascot(2)}</span></div>`
}
function drinkPic(m,t){return m?.pics?.[t]||ART[m?.id+t]||ART['lat'+t]}
function pic(m,t,cl=''){
 return `<div class="picbox b${Math.max(0,config().menu.indexOf(m))%3} ${t} ${m.pics[t]?'ownpic':''} ${cl}"><img alt="${esc(m.name)} ${t==='hot'?'따뜻하게':'차게'}" class="${m.pics[t]?'custom':''}" src="${drinkPic(m,t)}"></div>`
}
function temp(t){return t==='cold'?icon('Snowflake')+' 차게':icon('Flame')+' 따뜻하게'}
function kDate(date){let a=date.slice(0,10).split('-');return date.slice(0,10)===iso_(clock()).slice(0,10)?'오늘':Number(a[1])+'월 '+Number(a[2])+'일'}
function service(){return ({both:'배달·픽업',delivery:'배달',pickup:'픽업'})[config().service]}
function menu(){
 const c=config(),g=gate(),is=g==='open',live=c.mode==='live'
 const heading=is?esc(c.headline):gateText_(g)
 let sub=({paused:'잠시 쉬어 가고 있어요. 조금 뒤에 다시 확인해 주세요.',busy:'기다리는 주문이 많아요. 음료가 준비되면 주문이 다시 열려요.',sold:'다음에 만나요!',practice:'연습이 끝나면 다시 만나요.',early:kDate(c.start)+' '+c.start.slice(11)+'부터 주문할 수 있어요.',closed:'다음 영업 시간에 만나요.',ended:'접수한 주문은 내 주문에서 확인할 수 있어요.'})[g]
 const list=c.menu.filter(m=>filter==='all'||m[filter])
 return `${PAGES?schoolHelp():''}<section class="hero"><div class="hero-copy"><div class="status ${is?'':'off'}">${is?(live?'실시간 주문 중':'예약 주문 중'):(g==='early'?'영업 준비 중':g==='practice'?'연습 모드':g==='busy'||g==='paused'?'잠시 대기':'접수 종료')}</div><h1>${heading}</h1>${is&&c.message?`<p class="bannerText">${esc(c.message)}</p>`:''}<div class="hero-sub">${is?`<span>${icon('Clock3')}${kDate(c.end)} ${c.end.slice(11)} 마감</span><span>${icon('CalendarDays')}${kDate(c.date)} ${c.period}교시 ${service()}</span>`:esc(sub)}</div></div>${scene()}</section>
 <section><div class="between sectionTitle"><h2>커피 메뉴</h2><div class="seg" aria-label="온도별 메뉴">${['all','cold','hot'].map(k=>btn('filter:'+k,k==='all'?'전체':temp(k),k===filter?'on':'','aria-pressed="'+(k===filter)+'"')).join('')}</div></div>
 <div class="products">${list.map(m=>{
 const t=filter==='all'?(m.cold?'cold':'hot'):filter, sold=!available_(m,s.used)
 return btn('drink:'+m.id,pic(m,t)+`<div class="info"><div><b>${esc(m.name)}</b>${c.free?'':'<small>'+cash(m.price)+'</small>'}</div><span class="plus">${icon(sold?'Minus':'Plus')}</span></div>`,'product'+(sold?' sold':''),`aria-label="${esc(m.name)} ${sold?'품절':'선택'}" ${sold?'disabled':''}`)
 }).join('')}${list.length%2?`<div class="eco">${icon('Leaf')}<b>${c.cup?'개인컵을 쓰시나요?':'함께 쓰는 다회용컵'}</b><p>${c.cup?c.period+'교시 전에<br>개별학습반으로<br>가져다 주세요.':'외동 카페는<br>다회용컵을 사용해요.'}</p></div>`:''}</div>${!list.length?empty('선택한 온도의 메뉴가 없어요.') :''}
 <div class="footnote">${icon('Leaf')}외동 카페는 다회용컵을 사용해요.${c.cup?' 개인컵도 환영해요!':''}</div></section>
 ${PAGES?connectionInfo():''}
 ${cart.length?`<div class="narrow formbuttons">${btn('cart',icon('ShoppingBag')+'장바구니 보기 · '+qty_(cart)+'잔','primary full')}</div>`:''}
 ${DEMO?'<p class="center muted sm">체험판 · 이 기기에서만 저장돼요.</p>':''}`
}
function ownNotice(){return `<div class="callout green sp">${icon('Leaf')} 지구를 위한 작은 실천에 함께해 주셔서 감사합니다.<br>개인컵은 <b>${config().period}교시 전에 개별학습반으로 가져다 주세요.</b></div>`}
function stepper(k,q){return `<div class="stepper">${btn('minus:'+k,icon('Minus'),'icon',`aria-label="수량 줄이기" ${q<=1?'disabled':''}`)}<b>${q}</b>${btn('plus:'+k,icon('Plus'),'icon','aria-label="수량 늘리기"')}</div>`}
function capFor(it,pos){let rest=cart.filter((_,i)=>i!==pos);let m=config().menu.find(v=>v.id===it.id);return Math.min(room_(config(),s.used)-qty_(rest),available_(m,s.used)-qty_(rest.filter(x=>x.id===m.id)))}
function detail(keep=false){
 const m=config().menu.find(x=>x.id===draft.id);if(!m)return dismiss()
 const q=draft.qty,cap=capFor(draft,draft.pos)
 let options=['shared'];if(config().cup)options.push('own');if(config().disposable)options.push('single')
 showDialog(esc(m.name),`${pic(m,draft.temp,'detailsPic')}
 <div class="fieldgroup"><b class="fieldtitle">온도</b><div class="bar">${['cold','hot'].filter(t=>m[t]).map(t=>btn('temp:'+t,temp(t),'opt '+t+(draft.temp===t?' on':''),'aria-pressed="'+(draft.temp===t)+'"')).join('')}</div></div>
 <div class="fieldgroup"><b class="fieldtitle">컵 선택</b><div class="bar">${options.map(k=>btn('cup:'+k,(options.length<3?icon(k==='own'?'CupSoda':'Coffee'):'')+(k==='own'?'개인컵(텀블러)':cups[k]),'opt'+(k===draft.cup?' on':''),'aria-pressed="'+(k===draft.cup)+'"')).join('')}</div>${draft.cup==='own'?ownNotice():''}</div>
 <div class="between fieldgroup"><strong>수량</strong>${stepper('new',q)}</div>
 <label class="field fieldgroup"><span>요청사항 <small>선택</small></span><textarea id="request" maxlength="120" rows="2" placeholder="예) 얼음은 빼고 주세요.">${esc(draft.note)}</textarea></label>`,
 btn('add',(config().free?'':cash(q*m.price)+' · ')+(draft.pos>=0?'변경하기':'장바구니에 담기'),'primary full big',q>cap?'disabled':' '),keep)
}
function cartDialog(keep=false){
 if(!cart.length)return showDialog('장바구니',empty('장바구니가 비어 있어요.','마실 음료를 담아 보세요.',btn('home','메뉴 보기','primary'),0))
 const c=config(),items=cart.map((it,i)=>{
 const m=c.menu.find(x=>x.id===it.id);if(!m)return ''
 return `<div class="cartrow"><div class="row"><img class="cartthumb" alt="" src="${drinkPic(m,it.temp)}"><div class="grow"><h3>${esc(m.name)}</h3><div class="muted sm">${it.temp==='hot'?'따뜻하게':'차게'} · ${cups[it.cup]} ${c.free?'':'· '+cash(it.qty*m.price)}</div>${it.note?'<p class="note">'+esc(it.note)+'</p>':''}</div>${ib('remove:'+i,'X','삭제')}</div><div class="between sp">${btn('edit:'+i,'옵션 변경','link')}${stepper(i,it.qty)}</div></div>`
 }).join('')
 const dl=checkout.method==='delivery'
 showDialog('장바구니 · '+qty_(cart)+'잔',items+`<div class="fieldgroup"><b class="fieldtitle">수령 방법</b><div class="bar">${['delivery','pickup'].filter(k=>c.service==='both'||k===c.service).map(k=>btn('method:'+k,k==='delivery'?icon('Bike')+'배달해 주세요':icon('ShoppingBag')+'픽업할게요','opt'+(k===checkout.method?' on':''))).join('')}</div></div>
 ${asks_(c,checkout.method)?`<div class="fieldgroup" id="timing"><strong class="fieldtitle">언제 받으실 수 있나요?</strong><div class="slotChoices" role="group" aria-label="수령 시점">
 ${['now','later'].map(k=>btn('slot:'+k,icon(k==='now'?'Clock3':'Bell')+`<span>${c.period}교시 ${k==='now'?'중에':'끝날 무렵에'} 받을게요<small>${k==='now'?'수업이 없어 자리에 있어요.':'수업이 있어 늦게 배달해 주세요.'}</small></span>`+icon(checkout.slot===k?'CircleCheck':'Circle'),'opt '+(checkout.slot===k?'on':''),'aria-pressed="'+(checkout.slot===k)+'"')).join('')}</div></div>`:''}
 <label class="field fieldgroup"><span>이름</span><input id="who" maxlength="24" autocomplete="name" placeholder="주문하시는 분의 이름" value="${esc(checkout.name)}"></label>
 ${dl?`<label class="field fieldgroup"><span>배달받을 장소</span><input id="place" maxlength="40" autocomplete="off" placeholder="예) 본교무실" value="${esc(checkout.place)}"></label><div class="suggest sp" id="places">${suggestions()}</div><p class="muted sm sp">다음 주문의 추천 장소로 표시되니 교내 장소명만 입력해 주세요.</p>`:`<div class="callout sp">${c.period}교시에 개별학습반에서 음료를 받아 주세요.</div>`}
 ${cart.some(x=>x.cup==='own')?ownNotice():''}
`,
 `<div class="bar">${btn('home','더 담기','secondary')}${btn('submit',(c.free?qty_(cart)+'잔':cash(cart.reduce((a,i)=>a+i.qty*c.menu.find(x=>x.id===i.id).price,0)))+' 주문하기','primary big')}</div>`,keep)
}
function suggestions(){const query=keyPlace_(checkout.place);return config().places.map((v,i)=>({v,i})).filter(({v})=>keyPlace_(v).includes(query)).slice(0,6).map(({v,i})=>btn('place:'+i,esc(v))).join('')}
function itemList(o,photo=true){
 return `<div class="items stack">${o.items.map(it=>{const m=config().menu.find(m=>m.id===it.id);return `<div class="itrow">${photo&&m?`<img alt="" src="${drinkPic(m,it.temp)}">`:''}<div class="grow"><div class="wrap gap"><span class="temp ${it.temp}">${temp(it.temp)}</span><b>${esc(it.name)}</b> <span class="qty">${it.qty}잔</span></div><small class="${it.cup}">${cups[it.cup]}${it.price?' · '+cash(it.price*it.qty):''}</small>${it.note?`<span class="request">${icon('MessageSquareText')} ${esc(it.note)}</span>`:''}</div></div>`}).join('')}</div>`
}
function pill(o){return `<span class="pill ${o.stage}">${o.times.after&&role==='admin'?'사후 완료':o.stage==='done'?(o.method==='delivery'?'배달 완료':'픽업 완료'):stages[o.stage]}</span>`}
function mine(){
 return `<div class="narrow stack"><div class="between screen-head"><h1>내 주문</h1>${btn('refresh',icon('RefreshCw')+'새로고침','secondary btnsmall')}</div>
 ${s.orders.length?s.orders.slice().reverse().map(o=>{
 let seq=o.method==='delivery'?['new','making','ready','out','done']:['new','making','pickup','done'],idx=seq.indexOf(o.stage)
 return `<div class="card"><div class="between mb"><h2>${no(o)}번</h2>${pill(o)}</div><div class="mb">${esc(o.name)} 선생님 · ${o.place?esc(o.place)+' 배달':'개별학습반 픽업'} · ${o.period}교시${o.slot==='later'?' 끝날 무렵':o.slot==='now'?' 중':''}</div>${itemList(o)}
 ${idx>=0?`<div class="progress">${seq.map((k,i)=>`<span class="${i<idx?'ok':i===idx?'here':''}">${k==='new'?'접수':k==='done'?'완료':stages[k]}</span>`).join('')}</div>`:o.stage==='hold'?'<div class="callout sp">전달하지 못했어요. 개별학습반으로 연락해 주세요.</div>':''}</div>`
 }).join(''):empty('아직 주문이 없어요.','주문할 때 사용한 브라우저와 링크에서 이번 수업 주문을 확인해 주세요.',btn('home','메뉴 보기','primary'),0)}
 ${s.orders.length?btn('home','메뉴로 돌아가기','secondary'):''}</div>`
}
