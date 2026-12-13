// Prepare a single queue per service day. One ticket always keeps its original number.
const volume=o=>qty_(o.items)
const sumCups=arr=>arr.reduce((v,o)=>v+volume(o),0)
function tripPlan(orders,c,manual=[]){
 const cap=c.trip||3, grouped=new Map(),batches=[]
 const valid=orders.filter(o=>o.stage!=='cancel').slice().sort((a,b)=>a.no-b.no)
 // Preserve a departed ticket's place in its original load. Later cups cannot fill that seat.
 for(const o of valid){
   const dl=o.method==='delivery'
   const key=dl?JSON.stringify([o.period,o.slot||'',keyPlace_(o.place)]):'pick'+o.no
   if(!grouped.has(key))grouped.set(key,[])
   const room=grouped.get(key)
   let batch=room[room.length-1]
   if(!batch||batch.used+volume(o)>cap){
      batch={list:[],used:0,slot:o.slot||'',place:o.place,period:o.period,dl}
      room.push(batch)
   }
   batch.used+=volume(o)
   if(['new','making','ready'].includes(o.stage))batch.list.push(o)
 }
 const rooms=Array.from(grouped.values()).map(room=>room.filter(x=>x.list.length)).filter(room=>room.length)
 // Compare the number of recipients, not the number of cups. Re-evaluate after each trip.
 const priority=room=>{
   const now=room[0],people=new Set(room.flatMap(t=>t.list.map(o=>o.name))).size
   return [now.slot==='later'?1:0,c.mode==='live'?0:-people,now.list[0].no]
 }
 while(rooms.length){
   const ranks=rooms.map(priority)
   let pos=0
   for(let i=1;i<rooms.length;i++){
    const a=ranks[i],b=ranks[pos]
    if((a[0]-b[0]||a[1]-b[1]||a[2]-b[2])<0)pos=i
   }
   const next=rooms[pos].shift()
   next.ready=next.list.filter(o=>o.stage==='ready')
   next.total=sumCups(next.list)
   next.prepared=sumCups(next.ready)
   // Live orders are continuously added. Never wait for the next customer in live mode.
   if(c.mode==='live'&&next.prepared)next.total=next.prepared
   batches.push(next)
   if(!rooms[pos].length)rooms.splice(pos,1)
 }
 const all=batches.flatMap(t=>t.list)
 const work=c.mode==='live'?all.slice().sort((a,b)=>a.no-b.no):all
 const making=work.filter(o=>o.stage==='making').sort((a,b)=>a.times.making-b.times.making||a.no-b.no)
 const waiting=work.filter(o=>o.stage==='new')
 if(manual.length){
   const rank=new Map(manual.map((v,i)=>[v,i]))
   waiting.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity))
 }
 const ready=batches.filter(t=>t.dl&&t.prepared)
 const out=valid.filter(o=>o.stage==='out'),held=valid.filter(o=>o.stage==='hold')
 return {waiting,make:[...making,...waiting],ready,delivery:[...ready.flatMap(t=>t.ready),...out,...held],out,held}
}
let currentPlan=null
function plan(){
 if(!currentPlan||currentPlan.state!==s)currentPlan={state:s,value:tripPlan(s.orders,config(),s.manual)}
 return currentPlan.value
}
function forTicket(o){return plan().ready.find(t=>t.ready.some(x=>x.id===o.id))}
function timeBadge(o){
 if(!o.slot)return ''
 const late=o.slot==='later'
 return `<span class="slotTag ${late?'late':''}">${icon(late?'Bell':'Clock3')}${o.period}교시 ${late?'끝날 무렵':'중'}</span>`
}
function tripHint(t){
 if(!t)return ''
 const remaining=t.total-t.prepared,cap=config().trip
 if(t.total>cap){
   const parts=Array.from({length:Math.ceil(t.total/cap)},(_,i)=>Math.min(t.total-i*cap,cap)+'잔')
   return '한 번에 '+cap+'잔까지 · '+parts.join(' + ')+'으로 나눠서 배달해요.'
 }
 return remaining?'같이 갈 음료 '+remaining+'잔을 기다려요.':t.ready.length>1?'같은 곳으로 '+t.prepared+'잔 함께 가요.':'음료와 장소를 확인하고 출발해요.'
}
function groupCard(t){
 const done=t.total===t.prepared
 return `<article class="tripCard ${done?'completeTrip':'partialTrip'} ${t.total>config().trip?'multipleTrips':''}"><div class="tripDest between wrap">
 <h3>${icon('MapPin')} ${esc(t.place)}</h3>${timeBadge(t)}</div>
 <div class="between wrap batchline"><b>${done?'배달 준비 완료':'준비 중'}</b><strong>${t.prepared}/${t.total}잔</strong></div>
 <div class="tripMeter"><div style="width:${100*t.prepared/t.total}%"></div></div>
 ${t.ready.map(o=>`<div class="batchOrder"><div class="row gap wrap"><span class="num">${no(o)}번</span><b>${esc(o.name)} 선생님</b></div>${itemList(o,false)}</div>`).join('')}
 <p class="tripHint">${tripHint(t)}</p></article>`
}
function activeBoard(all){
 const {make,ready,out,held}=plan(),pick=listAt('pick')
 if(!all.length)return empty(s.orders.some(isDone)?'모두 전달했어요!':'아직 받은 주문이 없어요.','','',1)
 const side=!!(make.length||out.length||held.length||pick.length),split=ready.length&&side
 const prepared=ready.reduce((sum,t)=>sum+t.ready.length,0)
 const classes=['boardZone',split?'splitFlow':'',all.length>5?'busyBoard':'',ready.length>2&&split?'manyTrips':'',ready.length>3&&!side?'tripsOnly':'',make.length>7?'longQueue':'',split&&prepared>=5?'moreReady':''].filter(Boolean)
 return `<div class="${classes.join(' ')}">
 ${ready.length?`<section class="dispatchPane"><h2 class="zoneTitle">${icon('Bike')} 배달 준비</h2><div class="batchGrid">${ready.map(groupCard).join('')}</div></section>`:''}
 ${side?`<div class="boardLists">
 ${make.length?`<section class="makingPane"><h2 class="zoneTitle">${icon('Coffee')} 만들 순서</h2>${boardRows(make,true)}</section>`:''}
 ${out.length||held.length?`<section><h2 class="zoneTitle">${icon('MapPin')} ${out.length?'배달 중':''}${out.length&&held.length?' · ':''}${held.length?'다시 전달할 음료':''}</h2>${boardRows([...out,...held])}</section>`:''}
 ${pick.length?`<section><h2 class="zoneTitle">${icon('ShoppingBag')} 직접 픽업</h2>${boardRows(pick)}</section>`:''}
 </div>`:''}
 </div>`
}
// Reordering is opt-in. The normal ticket never has a drag listener.
let adjustment=null,grab=null
function adjustButton(){
 return plan().waiting.length>1||s.manual?.length?btn('adjust',icon('ListOrdered')+'순서 조정','secondary btnsmall'):''
}
function startAdjust(){
 adjustment={ver:s.ver,date:config().date,practice:s.training,items:plan().waiting.slice(),reset:false}
 showDialog('만들 순서 조정',`<div class="arrange">
 <p>대기 중인 주문만 옮길 수 있어요. 왼쪽 손잡이를 끌거나 오른쪽 위·아래 버튼을 눌러 주세요.</p>
 <div id="sortList" class="sortList"></div>
 <div class="between wrap">${btn('restoreQueue','자동 정렬로 되돌리기','link')}<small id="sortMode" role="status"></small></div></div>`,
 `<div class="bar">${btn('close','취소','secondary')}${btn('saveQueue','순서 저장','primary')}</div>`)
 redrawAdjust()
}
function redrawAdjust(focus){
 const a=adjustment.items
 $('#sortList').innerHTML=a.map((o,i)=>`<div class="sortRow" data-pos="${i}">
 <span data-grip="${i}" class="grip" aria-hidden="true">${icon('GripVertical')}</span>
 <b class="position">${i+1}</b><div class="grow"><div class="wrap gap"><b>${esc(o.name)}</b> ${esc(o.place||'픽업')} ${timeBadge(o)}</div>
 <small>${no(o)}번 · ${o.items.map(m=>esc(m.name)+' '+m.qty+'잔').join(', ')}</small></div>
 <div class="swapKeys">${btn('raise:'+i,icon('ChevronUp'),'swapBtn','aria-label="'+esc(o.name)+' 위로" '+(!i?'disabled':''))}${btn('lower:'+i,icon('ChevronDown'),'swapBtn','aria-label="'+esc(o.name)+' 아래로" '+(i===a.length-1?'disabled':''))}</div>
 </div>`).join('')
 $('#sortMode').textContent=adjustment.reset?'저장하면 자동 정렬됩니다.':a.length+'건'
 if(focus!=null)$('#sortList').children[focus]?.scrollIntoView({block:'nearest'})
}
function swapPosition(from,to){
 const a=adjustment.items
 if(from===to||from<0||to<0||to>=a.length||from>=a.length)return
 const [o]=a.splice(from,1);a.splice(to,0,o)
 adjustment.reset=false
 redrawAdjust(to)
 $('#sortMode').textContent=o.name+' · '+(to+1)+'번째'
}
function dragMove(y){
 if(!grab)return
 const list=$('#sortList')
 if(!list)return
 const rows=[...list.children],box=list.getBoundingClientRect()
 grab.y=y
 const dest=rows.reduce((best,el,i)=>{
   const r=el.getBoundingClientRect(),distance=Math.abs(r.top+r.height/2-y)
   return distance<best.d?{pos:i,d:distance}:best
 },{pos:grab.from,d:Infinity})
 grab.to=dest.pos
 rows.forEach((el,i)=>{el.classList.toggle('destination',i===grab.to&&i!==grab.from);el.classList.toggle('after',i>grab.from)})
 const dy=y<box.top+34?-9:y>box.bottom-34?9:0
 if(dy&&!grab.timer)grab.timer=requestAnimationFrame(()=>{if(!grab)return;grab.timer=0;list.scrollTop+=dy;dragMove(grab.y)})
}
panel.addEventListener('pointerdown',ev=>{
 const handle=ev.target.closest('[data-grip]')
 if(!handle||!adjustment||grab||busy||ev.button!==0)return
 ev.preventDefault();const from=Number(handle.dataset.grip)
 handle.setPointerCapture(ev.pointerId)
 handle.closest('.sortRow').classList.add('held')
 grab={id:ev.pointerId,from,to:from,timer:0}
})
panel.addEventListener('pointermove',ev=>{if(grab?.id===ev.pointerId)dragMove(ev.clientY)})
function releaseGrab(commit){
 const g=grab;if(!g)return
 grab=null;cancelAnimationFrame(g.timer)
 if(panel.open&&$('#sortList')){
  if(commit&&g.to!==g.from)swapPosition(g.from,g.to)
  else redrawAdjust()
 }
}
panel.addEventListener('pointerup',ev=>{if(grab?.id===ev.pointerId)releaseGrab(true)})
panel.addEventListener('pointercancel',()=>releaseGrab(false))
panel.addEventListener('lostpointercapture',()=>releaseGrab(false))
panel.addEventListener('close',()=>{releaseGrab(false);adjustment=null})
async function saveQueue(){
 const q=adjustment
 if(!q)return
 if(q.ver!==s.ver){dismiss();toast('주문이 바뀌었어요. 순서 조정을 다시 열어 주세요.');return}
 const ids=q.reset?[]:q.items.map(o=>o.id)
 if(await call('reorder',{ver:q.ver,practice:q.practice,date:q.date,ids},{quiet:true})){
  dismiss();render();toast(q.reset?'자동 정렬로 돌아왔어요.':'만들 순서를 저장했어요.')
 }
}
