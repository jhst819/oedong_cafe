// Shared business rules. In Apps Script all helpers end in _ and are private.
function ok_(pass,why){if(!pass){const error=Error(why);error.cafe=true;throw error}}
function cp_(o){return JSON.parse(JSON.stringify(o))}
function txt_(s,n,needed){s=String(s==null?'':s).replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim()
 ok_(!needed||s,'빈칸을 채워 주세요.');ok_(s.length<=n,n+'자 이내로 작성해 주세요.');return s}
function int_(v,lo,hi){ok_(Number.isInteger(v)&&v>=lo&&v<=hi,lo+'~'+hi+' 사이의 정수를 입력해 주세요.');return v}
function iso_(t){return new Date(t+32400000).toISOString().slice(0,16)}
function bannerDefaults_(){
 return {headline:'한 잔의 쉬는 시간',message:'우리 학생들이 직접 음료를 만들고 배달합니다.\n맛있게 드시고, 학생들에게도 “잘 마셨어!” 한마디 부탁드려요. 🤎',askTime:true,trip:3}
}
function asks_(c,method){return c.mode==='reserve'&&c.askTime!==false&&method==='delivery'}
function limitNotice_(){return '주문 가능한 수량을 초과했습니다.'}
function first_(now,demo){
 const date=iso_(now).slice(0,10)
 return {ver:1,cv:1,c:{...bannerDefaults_(),date:date,start:date+'T00:00',end:date+'T23:59',period:3,service:'both',mode:'reserve',gate:demo?'open':'closed',each:3,daily:10,queue:5,free:true,cup:true,disposable:false,
 menu:['아메리카노','카페라떼','바닐라 라떼'].map((name,i)=>({id:['ame','lat','van'][i],name:name,hot:true,cold:true,price:0,limit:0,sold:false,pics:{hot:'',cold:''}})),
 places:'보건실,상담실,개별학습반,행정실,교장실,진로실,본교무실,1학년실,2학년실,3학년실,교육복지실,급식실,배움터 지킴이실'.split(',')},
 days:{},freq:{},training:false,practice:day_()}
}
function day_(){return {orders:[],memo:'',people:'',opened:'',closed:''}}
function keyPlace_(s){return s.replace(/\s+/g,'').toLowerCase()}
function checkConfig_(p){
 const date=txt_(p.date,10,true),start=txt_(p.start,16,true),end=txt_(p.end,16,true)
 ok_(/^\d{4}-\d\d-\d\d$/.test(date)&&[date+'T00:00',start,end].every(v=>Number.isFinite(Date.parse(v+':00+09:00'))&&iso_(Date.parse(v+':00+09:00'))===v),'운영 날짜와 주문 시간을 확인해 주세요.')
 ok_(start<end&&end.slice(0,10)<=date,'접수 시작은 마감보다 빨라야 하고, 마감은 수업일 이내여야 해요.')
 ok_(['both','delivery','pickup'].includes(p.service)&&['reserve','live'].includes(p.mode)&&['open','paused','closed'].includes(p.gate),'운영 방식을 확인해 주세요.')
 ok_(Array.isArray(p.menu)&&p.menu.length>0&&p.menu.length<=40,'메뉴는 1~40개로 설정해 주세요.')
 let seen=[],size=0
 const menu=p.menu.map(m=>{
  ok_(/^[a-z][a-z0-9]{1,25}$/.test(m.id)&&!seen.includes(m.id),'메뉴 번호를 확인해 주세요.');seen.push(m.id)
  ok_(m.hot||m.cold,'메뉴마다 온도를 한 가지 이상 선택해 주세요.')
  let pics={}
  for (const t of ['cold','hot']){let s=m.pics[t]||'';ok_(typeof s==='string'&&s.length<=160000&&(!s||/^data:image\/(?:webp|png|jpeg);base64,[a-z0-9+/]+=*$/i.test(s)),'사진을 다시 선택해 주세요.');size+=s.length;pics[t]=s}
  return {id:m.id,name:txt_(m.name,30,true),cold:!!m.cold,hot:!!m.hot,sold:!!m.sold,price:int_(m.price,0,999999),limit:int_(m.limit,0,999),pics:pics}
 })
 ok_(size<2500000,'사진 용량을 줄여 주세요.')
 ok_(Array.isArray(p.places)&&p.places.length<=500,'장소는 500개 이내로 등록해 주세요.')
 let places=[]
 p.places.forEach(s=>{s=txt_(s,40,true);if(!places.some(t=>keyPlace_(t)===keyPlace_(s)))places.push(s)})
 const base=bannerDefaults_()
 const headline=txt_(p.headline==null?base.headline:p.headline,36,true)
 const message=String(p.message==null?base.message:p.message).replace(/\r\n?/g,'\n').trim()
 ok_(message.length<=180,'배너 안내 문구는 180자 이내로 작성해 주세요.')
  return {headline,message,festival:p.festival===true,autoAccept:p.autoAccept!==false,askTime:p.askTime!==false,trip:int_(p.trip==null?3:p.trip,1,99),date,start,end,period:int_(p.period,1,20),mode:p.mode,gate:p.gate,service:p.service,each:int_(p.each,1,999),daily:int_(p.daily,1,999),queue:int_(p.queue,1,999),cup:!!p.cup,free:!!p.free,disposable:!!p.disposable,menu,places}
}
function qty_(items){return items.reduce((a,it)=>a+it.qty,0)}
function used_(orders){let n=0,q=0,by={};for(const o of orders){
 if(o.stage==='cancel')continue
 const count=qty_(o.items);n+=count;if(['new','making'].includes(o.stage))q+=count
 for(const item of o.items) by[item.id]=(by[item.id]||0)+item.qty
}return {n,q,by}}
function room_(c,u){return Math.max(0,Math.min(c.daily-u.n,c.mode==='live'?c.queue-u.q:Infinity,c.each))}
function available_(m,u){return m.sold?0:m.limit?Math.max(0,m.limit-(u.by[m.id]||0)):999}
function gate_(c,u,now){
 if(c.gate==='closed')return 'closed'
 if(c.gate==='paused')return 'paused'
 if(iso_(now)<c.start)return 'early'
 if(iso_(now)>=c.end||iso_(now).slice(0,10)>c.date)return 'ended'
 if(u.n>=c.daily||!c.menu.some(m=>available_(m,u)))return 'sold'
 if(c.mode==='live'&&u.q>=c.queue)return 'busy'
 return 'open'
}
function gateText_(g){return ({open:'주문할 수 있어요',busy:'지금 주문이 어려워요.',paused:'지금 주문이 어려워요.',early:'주문 시작 전이에요.',sold:'오늘 준비한 음료가 모두 소진되었어요.',ended:'주문 접수가 마감되었어요.',closed:'주문 접수가 마감되었어요.',practice:'지금은 수업 연습 중이에요.'})[g]}
function next_(o){return ({new:'making',making:o.method==='delivery'?'ready':'pickup',ready:'out',out:'done',hold:'out',pickup:'done'})[o.stage]}
function process_(o,action,now){
 let stage=next_(o)
 if(action==='miss'){ok_(o.stage==='out','배달 중인 주문만 보류할 수 있어요.');stage='hold'}
 if(action==='undo'){
   ok_(o.undo&&o.undo.length,'되돌릴 단계가 없어요.');const old=o.undo.pop();o.stage=old.stage;o.times=old.times;o.rev++;return
 }
 if(action==='cancel'){ok_(!['done','cancel'].includes(o.stage),'진행 중인 주문만 취소할 수 있어요.');stage='cancel'}
 ok_(stage,'이미 처리한 주문이에요.')
 o.undo.push({stage:o.stage,times:cp_(o.times)})
  o.stage=stage;o.times[stage]=now;o.rev++
}
// The tablet uses the same rules for its pending display as the server uses under the write lock.
function batchMoves_(day,c,training,p,role,now,preview){
 const teacher=role==='admin'
 ok_(teacher||role==='student','변경 권한이 없어요.')
 ok_(p.date===c.date&&p.practice===training,'수업일이나 연습 모드가 바뀌었어요. 확인이 필요해요.')
 ok_(Array.isArray(p.ops)&&p.ops.length>0&&p.ops.length<=80,'처리할 작업을 확인해 주세요.')
 const lookup=new Map(day.orders.map(o=>[o.id,o])),changed=new Map(),ops=new Set()
 let entries=0
 for(const op of p.ops){
  ok_(op&&validGuest_(op.key)&&!ops.has(op.key),'작업 번호가 올바르지 않아요.');ops.add(op.key)
  const kind=op.kind,targets=op.targets
  ok_(Array.isArray(targets)&&targets.length>0&&(entries+=targets.length)<=1200,'선택한 수량을 확인해 주세요.')
  const selected=new Set()
  const rows=targets.map(t=>{
   ok_(t&&validGuest_(t.id)&&!selected.has(t.id),'중복된 주문이 있어요.');selected.add(t.id)
   const orig=lookup.get(t.id)
   ok_(orig,'주문 목록이 바뀌었어요. 다시 확인해 주세요.')
   const row=changed.get(t.id)||{...orig,times:{...orig.times},undo:preview?[]:(orig.undo||[]).slice()}
   return row
  })
  // A reply can get lost. Never advance an order twice when the same write is retried.
  if(rows.every(o=>o.lastOp===op.key))continue
  ok_(rows.every((o,i)=>o.rev===targets[i].rev&&o.stage===targets[i].stage),'주문 상태가 바뀌었어요. 최신 주문을 확인해 주세요.')
  if(kind==='after'||kind==='undoAfter'){
   ok_(teacher&&!training,'교사 관리에서 실제 주문만 정리할 수 있어요.')
   ok_(rows.every(o=>kind==='after'?!['done','cancel'].includes(o.stage):o.stage==='done'&&o.times.after&&o.undo.length),'정리할 주문을 다시 선택해 주세요.')
  }else if(kind==='depart'||kind==='arrive'){
   const first=rows[0]
   ok_(rows.every(o=>o.method==='delivery'&&o.stage===(kind==='depart'?'ready':'out')&&
    keyPlace_(o.place)===keyPlace_(first.place)&&o.period===first.period&&o.slot===first.slot),'같은 장소와 수령 시점의 배달만 선택해 주세요.')
   ok_(rows.reduce((n,o)=>n+qty_(o.items),0)<=c.trip,'한 번에 배달할 수 있는 잔 수를 확인해 주세요.')
  }else if(kind==='made'||kind==='hand'){
   ok_(c.festival&&rows.every(o=>(o.stage==='making'||(c.autoAccept!==false&&o.stage==='new'))&&
     (kind==='made'||o.method==='pickup')),'행사 모드와 주문 단계를 다시 확인해 주세요.')
  }else if(kind==='collect'){
   ok_(rows.every(o=>o.stage==='pickup'&&o.method==='pickup'),'픽업 대기 주문만 선택해 주세요.')
  }else ok_((kind==='advance'||kind==='miss')&&rows.length===1,'처리할 단계를 확인해 주세요.')
  for(const o of rows){
   if(['after','made','hand'].includes(kind)){
    o.undo.push({stage:o.stage,times:cp_(o.times)})
    if(kind==='after'){
     // "done" is the time of recording. Unknown production and handoff times stay unknown.
     o.stage='done';o.times.after=now;o.times.done=now
    }else{
     const ready=o.method==='pickup'?'pickup':'ready'
     o.stage=kind==='hand'?'done':ready
     o.times[ready]=now
     if(kind==='hand')o.times.done=now
    }
    o.rev++
   }else process_(o,kind==='undoAfter'?'undo':kind==='miss'?'miss':'advance',now)
   if(kind==='depart')o.tripKey=op.key
   if(o.stage!=='out')delete o.tripKey
   o.lastOp=op.key
   changed.set(o.id,o)
  }
 }
 for(const [key,o] of changed){
  if(preview)delete o.undo
  Object.assign(lookup.get(key),o)
 }
 if(day.manual)day.manual=day.manual.filter(k=>!changed.has(k)||changed.get(k).stage==='new')
 return Array.from(changed.keys())
}
function summarize_(day){
 let rows=day.orders.filter(o=>o.stage!=='cancel'),n=0,own=0,shared=0,made=0,pick=0,del=0,mTime=[],dTime=[],breakdown={}
 rows.forEach(o=>{
   if(o.stage==='done'){if(o.method==='delivery')del++;else pick++}
   const doneMake=o.times.ready||o.times.pickup||o.times.after
   if(!o.times.after&&doneMake&&o.times.making)mTime.push(doneMake-o.times.making)
   if(!o.times.after&&o.times.done&&o.times.out)dTime.push(o.times.done-o.times.out)
   o.items.forEach(it=>{
     n+=it.qty;if(it.cup==='own')own+=it.qty;if(it.cup==='shared')shared+=it.qty;if(doneMake)made+=it.qty
     const k=it.name+(it.temp==='hot'?' · 따뜻하게':' · 차게')
     if(!breakdown[k])breakdown[k]={total:0,made:0}
     breakdown[k].total+=it.qty;if(doneMake)breakdown[k].made+=it.qty
   })
 })
 const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length/1000):null
 return {n,count:rows.length,own,shared,single:n-own-shared,made,pick,del,left:rows.length-pick-del,after:rows.filter(o=>o.times.after).length,makeSecs:avg(mTime),deliverSecs:avg(dTime),breakdown,people:day.people,memo:day.memo,opened:day.opened,closed:day.closed}
}
function validGuest_(v){return typeof v==='string'&&/^[a-f0-9]{32}$/.test(v)}
function take_(d,day,p,now,practice){
 const c=d.c, u=used_(day.orders)
 ok_(validGuest_(p.id)&&validGuest_(p.guest),'주문 번호를 새로 받아 주세요.')
 let already=day.orders.find(o=>o.id===p.id)
 if(already){ok_(already.guest===p.guest,'다시 주문해 주세요.');return already}
 ok_(p.date===c.date&&p.cv===d.cv,'카페 설정이 변경됐어요. 새로 확인한 뒤 주문해 주세요.')
 if(!practice){let g=gate_(c,u,now);ok_(g==='open',gateText_(g))}
 ok_(['pickup','delivery'].includes(p.method)&&(c.service==='both'||c.service===p.method),'수령 방법을 확인해 주세요.')
 const slot=asks_(c,p.method)?p.slot:''
 ok_(!asks_(c,p.method)||['now','later'].includes(slot),'음료를 받을 시간을 선택해 주세요.')
 const name=txt_(p.name,24,true)
 let place=p.method==='pickup'?'':txt_(p.place,40,true)
 ok_(Array.isArray(p.items)&&p.items.length>=1,'장바구니를 확인해 주세요.')
 ok_(p.items.length<=c.each&&p.items.every(x=>Number.isInteger(x.qty)&&x.qty>0)&&qty_(p.items)<=c.each,limitNotice_())
 const items=p.items.map(it=>{
  const m=c.menu.find(x=>x.id===it.id)
  ok_(m&&['hot','cold'].includes(it.temp)&&m[it.temp],'메뉴 또는 온도를 다시 선택해 주세요.')
  ok_(it.cup==='shared'||it.cup==='own'&&c.cup||it.cup==='single'&&c.disposable,'컵 종류를 확인해 주세요.')
  const qty=int_(it.qty,1,c.each)
  if(!practice)ok_(available_(m,u)>=qty,m.name+' 주문 가능 수량을 초과했어요.')
  u.by[m.id]=(u.by[m.id]||0)+qty
  return {id:m.id,name:m.name,temp:it.temp,cup:it.cup,qty:qty,note:txt_(it.note,120),price:c.free?0:m.price}
 })
 ok_(qty_(items)<=(practice?c.each:room_(c,u)),c.mode==='live'&&u.q+qty_(items)>c.queue?'지금 주문이 어려워요. 주문 수량을 줄이거나 잠시 후 다시 시도해 주세요.':limitNotice_())
 if(place&&!practice){
  let k=keyPlace_(place),std=c.places.find(s=>keyPlace_(s)===k)
  if(std)place=std
  else if(c.places.length<500)c.places.push(place)
  if(k&&k.length<=40){let b='p:'+k;d.freq[b]=(d.freq[b]||0)+1}
 }
 const o={id:p.id,no:day.orders.length+1,guest:p.guest,date:c.date,period:c.period,slot,name,place,method:p.method,items,stage:'new',times:{new:now},rev:1,undo:[]}
 day.orders.push(o);return o
}
function active_(d){return d.training?d.practice:(d.days[d.c.date]||day_())}
function change_(d,r,role,now){
 const a=r.action,p=r.data||{}
 let teacher=role==='admin',staff=teacher||role==='student'
 const day=active_(d)
 if(!d.training)d.days[d.c.date]=day
 if(a==='order'){
   ok_(!d.training,'지금은 연습 중이에요.');take_(d,day,p,now,false)
 }else if(a==='batch'){
   const ids=batchMoves_(day,d.c,d.training,p,role,now,false)
   if(!ids.length)return []
   d.ver++
   return ids
 }else if(a==='reorder'){
   ok_(staff,'제조 순서를 바꿀 권한이 없어요.')
   ok_(p.ver===d.ver&&p.date===d.c.date&&p.practice===d.training,'주문이 바뀌었어요. 순서 조정을 다시 열어 주세요.')
   const waiting=new Set(day.orders.filter(o=>o.stage==='new').map(o=>o.id))
   ok_(Array.isArray(p.ids)&&(p.ids.length===0||p.ids.length===waiting.size&&new Set(p.ids).size===waiting.size&&p.ids.every(x=>waiting.has(x))),'대기 주문만 순서를 바꿀 수 있어요.')
   day.manual=p.ids.slice()
 }else if(a==='advance'||a==='miss'||a==='cancel'||a==='undo'){
   ok_(staff&&(['advance','miss'].includes(a)||teacher),'변경 권한이 없어요.')
   ok_(d.training===p.practice&&p.date===d.c.date,'수업 화면이 바뀌었어요. 새로 확인해 주세요.')
   let o=day.orders.find(x=>x.id===p.id)
   ok_(o&&o.rev===p.rev,'다른 화면에서 이미 처리했어요. 현황을 다시 확인해 주세요.')
   process_(o,a,now);delete o.lastOp
   if(day.manual&&o.stage!=='new')day.manual=day.manual.filter(id=>id!==o.id)
 }else{
   ok_(teacher,'교사용 화면에서 변경해 주세요.')
   if(a==='settings'){
    ok_(p.cv===d.cv,'다른 곳에서 설정을 변경했어요. 새로고침 후 다시 적용해 주세요.')
    let c=checkConfig_(p.c)
    if(!p.editPlaces)c.places=d.c.places
    else {for(let s of d.c.places){if(!c.places.includes(s))delete d.freq['p:'+keyPlace_(s)]}}
    let dd=d.days[c.date]||(d.days[c.date]=day_())
    if(c.gate==='open'&&(c.date!==d.c.date||d.c.gate!=='open'||!dd.opened)){dd.opened=iso_(now);dd.closed=''}
    if(c.gate==='closed'&&d.c.gate!=='closed')dd.closed=iso_(now)
    dd.from=c.start;dd.to=c.end;dd.period=c.period;d.c=c;d.cv++
   }else if(a==='training'){
    d.training=!!p.on;d.cv++
   }else if(a==='clear'){
    ok_(d.training,'연습 모드를 켜 주세요.');d.practice=day_()
   }else if(a==='roomPractice'){
    ok_(d.training&&d.c.service!=='pickup'&&asks_(d.c,'delivery'),'연습 모드에서 예약 배달과 수령 시점 질문을 켜 주세요.')
    ok_(d.practice.orders.length===0,'이 예시는 연습 주문이 없을 때 사용할 수 있어요.')
    ok_(Array.isArray(p.ids)&&p.ids.length===5&&new Set(p.ids).size===5,'다시 시도해 주세요.')
    ;['A','B','C','D','E'].forEach((name,i)=>{
       const menu=d.c.menu[i%d.c.menu.length]
       take_(d,d.practice,{name,id:p.ids[i],guest:p.guest,cv:d.cv,date:d.c.date,method:'delivery',place:i<3?'1학년실':'2학년실',slot:i===0||i===3?'later':'now',items:[{id:menu.id,temp:menu.cold&&(!menu.hot||i%2===0)?'cold':'hot',cup:'shared',qty:1,note:''}]},now,true)
    })
   }else if(a==='practice'){
    ok_(d.training,'연습 모드를 켜 주세요.');take_(d,d.practice,p,now,true)
   }else if(a==='notes'){
    const rec=d.days[p.date];ok_(rec,'선택한 날의 기록이 없어요.');rec.people=txt_(p.people,100);rec.memo=txt_(p.memo,800)
   }else throw Error('지원하지 않는 작업이에요.')
 }
 d.ver++
}
function snapshot_(d,r,role,now){
 const c=Object.assign(bannerDefaults_(),cp_(d.c)),day=active_(d)
 for(const m of c.menu)delete m.en
 const out={now,ver:d.ver,cv:d.cv,c,training:d.training,orders:[],used:used_(day.orders),batchVersion:1}
 const safe=o=>{let x=cp_(o);delete x.guest;delete x.undo;if(role==='order'||role==='board')delete x.lastOp;return x}
 if(role==='order'){
   c.places=c.places.slice().sort((a,b)=>(d.freq['p:'+keyPlace_(b)]||0)-(d.freq['p:'+keyPlace_(a)]||0))
   let actual=d.days[c.date]||day_();out.used=used_(actual.orders)
   if(validGuest_(r.guest))out.orders=actual.orders.filter(o=>o.guest===r.guest).map(safe)
 }else if(['student','board','admin'].includes(role)){
   out.orders=day.orders.map(safe)
   out.manual=(day.manual||[]).slice()
   if(role==='admin'){
     out.history=Object.keys(d.days).map(date=>({date,...summarize_(d.days[date]),from:d.days[date].from||'',to:d.days[date].to||'',period:d.days[date].period||''})).sort((a,b)=>b.date.localeCompare(a.date))
   }
 }else throw Error('입장 권한을 확인해 주세요.')
 return out
}
