// Festival mode changes the workflow, independently of opening hours and pickup/delivery.
let boardMenu=false,batchDialog=null,guardHandoffUntil=0
function preventDoubleHandoff(){
 const wait=guardHandoffUntil-performance.now()
 if(wait<=0)return
 // A completed card disappears under the student's finger.
 const buttons=[...document.querySelectorAll('.fastActions button')]
 buttons.forEach(b=>b.disabled=true)
 setTimeout(()=>buttons.forEach(b=>b.disabled=false),wait)
}
const festivalOn=()=>s.batchVersion&&config().festival===true
const canMake=o=>o.stage==='making'||(o.stage==='new'&&config().autoAccept!==false)
const quickPick=o=>o.method==='pickup'&&festivalOn()&&canMake(o)
function eventSettings(c){
 if(!s.batchVersion)return '<div class="callout warn">행사 모드와 사후 정리는 구글 앱 스크립트를 새 버전으로 업데이트한 뒤 사용할 수 있어요.</div>'
 return `<div class="eventSettings">
 ${selectField('sessionMode','수업 운영 방식',c.festival?'event':'lesson',[['lesson','일반 수업 · 단계별 확인'],['event','행사 모드 · 빠른 처리']])}
 <div id="eventPrefs" ${c.festival?'':'hidden'}>
 ${check('autoAccept','주문 확인 단계 자동으로 넘기기',c.autoAccept!==false)}
 <p>픽업 음료를 바로 건넬 때는 ‘만들고 전달 완료’를 한 번만 눌러요. 먼저 만들어 두면 ‘픽업 대기’로 보내세요.</p>
 ${btn('eventPreset',icon('ShoppingBag')+'실시간 주문 · 픽업만 선택','secondary btnsmall')}
 <small>접수 시간과 수량 제한은 그대로 유지돼요.</small></div></div>`
}
function quickTicket(o,index){
 const q=quickPick(o),eligible=canMake(o),key=o.id+':'+o.rev
 const main=q?btn('hand:'+key,icon('CircleCheck')+'만들고 전달 완료','primary giveNow'):!eligible?btn('step:'+key,icon('ClipboardCheck')+'주문 확인','primary'):btn('made:'+key,icon('CupSoda')+'만들기 완료','primary')
 return `<article class="ticket fastTicket" data-number="${no(o)}">
 <div class="fastWho"><div class="row gap wrap"><b class="num">${no(o)}번</b>${index===0?'<strong>지금 만들어요</strong>':''}</div>
 <h3>${esc(o.name)}</h3><span>${o.method==='pickup'?'직접 픽업':esc(o.place)} · ${volume(o)}잔</span> ${timeBadge(o)}</div>
 ${itemList(o,index===0)}
 <div class="fastActions">${main}${q?btn('made:'+key,'만들기 완료 · 픽업 대기','secondary'):''}</div></article>`
}
function dispatchTools(){
 const {ready,out}=plan(),cap=config().trip
 const groups=ready.filter(t=>t.ready.length>1&&t.prepared<=cap).map(t=>({kind:'depart',rows:t.ready}))
 const trips=[]
 for(const o of out){
  const key=JSON.stringify([o.tripKey||'',o.period,o.slot,keyPlace_(o.place)])
  let trip=trips.find(t=>t.key===key&&sumCups(t.rows)+volume(o)<=cap)
  if(!trip){trip={key,kind:'arrive',rows:[]};trips.push(trip)}
  trip.rows.push(o)
 }
 return groups.concat(trips.filter(t=>t.rows.length>1))
}
function batchTools(arr){
 if(!s.batchVersion)return ''
 let controls=''
 if(studentTab==='delivery'){
  controls=dispatchTools().map(({kind,rows})=>btn('pack:'+kind+':'+rows[0].id,icon(kind==='depart'?'Bike':'CircleCheck')+
   esc(rows[0].place)+' · '+sumCups(rows)+'잔 '+(kind==='depart'?'함께 출발':'함께 배달 완료')+' ('+rows.map(no).join(', ')+')','secondary')).join('')
 }else if(festivalOn()&&studentTab==='make'&&arr.filter(canMake).length>1){
  controls=btn('pack:made',icon('ClipboardCheck')+'여러 주문 만들기 완료','secondary')
 }else if(studentTab==='pick'&&arr.length>1)controls=btn('pack:collect',icon('ShoppingBag')+'여러 건 전달 완료','secondary')
 return controls?'<div class="groupTools">'+controls+'</div>':''
}
function staffTools(){
 if(s.training)return ''
 if(!s.batchVersion)return '<div class="callout warn">사후 완료 기능을 사용하려면 구글 앱 스크립트를 업데이트해 주세요.</div>'
 const remaining=s.orders.filter(pending),after=s.orders.filter(o=>o.times.after)
 return `<section class="card catchUp">
 <div><h3>미완료 ${remaining.length}건 · ${sumCups(remaining)}잔</h3>
 <p>이미 건넨 주문만 선택하세요. 사후 완료 ${after.length}건은 소요 시간 계산에서 제외해요.</p></div>
 <div class="bar">${remaining.length?btn('pack:after',icon('ClipboardCheck')+'미완료 주문 정리','primary'):''}
 ${after.length?btn('pack:undoAfter',icon('Undo2')+'사후 완료 되돌리기','secondary'):''}</div></section>`
}
const packNames={made:'만들기 완료',collect:'픽업 전달 완료',depart:'함께 배달 출발',arrive:'함께 배달 완료',after:'사후 완료',undoAfter:'사후 완료 되돌리기'}
function choosePack(kind,first){
 const admin=kind==='after'||kind==='undoAfter'
 const trip=kind==='depart'||kind==='arrive'
 const rows=trip?dispatchTools().find(t=>t.kind===kind&&t.rows[0].id===first)?.rows:
  kind==='made'?listAt('make').filter(canMake):kind==='collect'?listAt('pick'):
  s.orders.filter(kind==='after'?pending:o=>o.times.after)
 if(!rows?.length)return toast('처리할 주문이 없어요.')
 batchDialog={kind,rows,trip,admin,date:config().date,practice:s.training,selected:new Set(trip?rows.map(o=>o.id):[])}
 drawChoices()
}
function drawChoices(){
 const {rows,kind,selected,trip,admin,date}=batchDialog
 const notes={after:'실제로 전달한 주문만 선택하세요. 빠진 시각은 비워 두고 소요 시간 계산에서 제외해요.',undoAfter:'정리 직전의 단계로 되돌릴 주문을 선택하세요.',made:'선택한 주문의 음료를 모두 만들었나요?',depart:'지금 가져가는 음료를 확인하세요.',arrive:'전달하지 못한 주문은 체크를 빼세요. 배달 중 목록에 남아요.',collect:'직접 건넨 주문만 선택하세요.'}
 showDialog(packNames[kind],`<p class="callout">${esc(date)} · ${notes[kind]}</p>
 <div class="batchBar">${btn('mark:all','전체 선택','secondary btnsmall')}
 ${admin&&rows.some(o=>o.method==='delivery')&&rows.some(o=>o.method==='pickup')?btn('mark:pickup','픽업만 선택','secondary btnsmall'):''}
 ${btn('mark:none','선택 해제','secondary btnsmall')}</div>
 <div id="batchRows">${rows.map(o=>`<label class="batchChoice">
 <input type="checkbox" value="${o.id}" ${selected.has(o.id)?'checked':''}>
 <span><strong>${no(o)}번 · ${esc(o.name)} · ${volume(o)}잔</strong>
 <small>${esc(o.place||'직접 픽업')} · ${o.times.after?'사후 완료':stages[o.stage]}</small>
 ${itemList(o,false)}</span></label>`).join('')}</div>`,
 `<button class="primary full" id="applyPack" type="button" data-act="reviewPack"></button>`)
 countChoices()
}
function countChoices(){
 const {rows,kind,selected}=batchDialog
 const picks=rows.filter(o=>selected.has(o.id)),b=$('#applyPack')
 b.textContent=picks.length?picks.length+'건 · '+sumCups(picks)+'잔 '+packNames[kind]:'주문을 선택하세요'
 b.disabled=!picks.length
}
function reviewPack(){
 const {rows,kind,selected,admin,date}=batchDialog
 const chosen=rows.filter(o=>selected.has(o.id))
 if(!chosen.length)return
 if(!admin)return commitPack()
 showDialog(packNames[kind]+' 확인',`<div class="stack"><strong>${date} · ${chosen.length}건 · ${sumCups(chosen)}잔</strong>
 <p>${kind==='after'?'선택한 주문을 모두 전달했나요? 사후 정리로 표시하고, 제조·배달 평균 시간에서는 제외해요.':'이 주문들을 사후 정리 직전 상태로 돌릴까요?'}</p>
 <div class="chosenNos">${chosen.map(no).join(' · ')}</div></div>`,btn('editPack','다시 선택','secondary')+btn('commitPack',kind==='after'?'전달 확인 · 사후 완료':'되돌리기','primary'))
}
async function commitPack(){
 const {rows,kind,selected,admin,date,practice}=batchDialog,picks=rows.filter(o=>selected.has(o.id))
 if(date!==config().date||practice!==s.training||picks.some(o=>!s.orders.some(n=>n.id===o.id&&o.rev===n.rev))){
  dismiss();return toast('주문이 바뀌었어요. 다시 선택해 주세요.')
 }
 if(admin){
  const ok=await call('batch',batchData([operation(kind,picks)]),{quiet:true})
  dismiss()
  if(!ok){await call('sync',{},{full:true});return}
 }else{
  queueMove(kind,picks);dismiss()
  if(kind==='collect'&&!listAt('pick').length)studentTab='make'
  if(kind==='made'&&!listAt('make').length)studentTab=listAt('delivery').length?'delivery':'pick'
 }
 batchDialog=null;render()
 toast(picks.length+'건 · '+sumCups(picks)+'잔 '+packNames[kind])
}
function menuBoard(){
 const remaining=plan().make,all=s.orders.filter(o=>o.stage!=='cancel')
 const total=sumCups(all),left=sumCups(remaining),totals={cold:0,hot:0},groups=new Map()
 for(const o of remaining)for(const item of o.items){
  if(!groups.has(item.name))groups.set(item.name,{cold:0,hot:0})
  groups.get(item.name)[item.temp]+=item.qty;totals[item.temp]+=item.qty
 }
 const number=n=>n?`<strong>${n}<small>잔</small></strong>`:'<span class="muted">–</span>'
 return `<section class="menuBoard"><div class="cupStats"><span>전체 <b>${total}잔</b></span><span>제조 완료 <b>${total-left}잔</b></span><span>남은 음료 <b>${left}잔</b></span></div>
 ${left?`<table><thead><tr><th>지금 만들 음료</th><th>${icon('Snowflake')} 차게</th><th>${icon('Flame')} 따뜻하게</th></tr></thead>
 <tbody>${[...groups].map(([k,v])=>`<tr><th scope="row">${esc(k)}</th><td>${number(v.cold)}</td><td>${number(v.hot)}</td></tr>`).join('')}</tbody>
 <tfoot><tr><th>합계</th><td>${number(totals.cold)}</td><td>${number(totals.hot)}</td></tr></tfoot></table>`:empty('지금 만들 음료가 없어요.')}
 <p>픽업 대기 ${sumCups(listAt('pick'))}잔 · 배달 준비 ${sumCups(s.orders.filter(o=>o.stage==='ready'))}잔</p></section>`
}

const festivalActions=['pack','mark','reviewPack','editPack','commitPack','retryWrites','reviewWrites','ackWrites','eventPreset','boardMenu']
async function handleFestival(a,k,l){
 if(a==='boardMenu'){boardMenu=!boardMenu;render();return}
 if(a==='eventPreset'){
  $('#mode').value='live';$('#service').value='pickup';markDirty()
  toast('실시간 주문과 픽업을 선택했어요. 변경사항을 저장해 주세요.');return
 }
 if(a==='retryWrites'){failures=0;writeError='';paintWrites();scheduleWrites(0);return}
 if(a==='reviewWrites')return showDialog('저장되지 않은 주문',
  '<p>다른 화면에서 상태가 바뀌었어요. 최신 목록을 보고 해당 주문을 다시 확인하세요.</p><p class="sp">'+esc([...new Set(review)].join(' · '))+'</p>',btn('ackWrites','확인했어요','primary'))
 if(a==='ackWrites'){review=[];rememberWrites();dismiss();return}
 if(a==='pack')return choosePack(k,l)
 if(!batchDialog)return
 if(a==='mark'){
  const {rows,selected}=batchDialog
  selected.clear()
  rows.filter(o=>k==='all'||o.method===k).forEach(o=>selected.add(o.id))
  for(const input of panel.querySelectorAll('#batchRows input'))input.checked=selected.has(input.value)
  return countChoices()
 }
 if(a==='reviewPack')return reviewPack()
 if(a==='commitPack')return commitPack()
 if(a==='editPack')return drawChoices()
}
