async function saveAdmin(c){
 try{c=checkConfig_(c)}catch(e){return toast(e.message)}
 if(c.date!==config().date&&s.orders.some(pending)&&!s.training&&!panel.open){
    return ask('수업일을 변경할까요?','진행 중인 주문은 기존 수업일에 남아요. 다시 확인하려면 원래 날짜를 선택해 주세요.','confirmdate','수업일 변경')
 }
 const cv=lastCv||s.cv
 if(await call('settings',{cv,c,editPlaces:admTab==='places'},{quiet:true})){
  dirty=false;lastCv=0;dismiss();render()
  toast('설정을 저장했어요. '+gateText_(gate()))
 }
}
async function sample(many){
 const pick=xs=>xs[Math.floor(Math.random()*xs.length)],c=config()
 const choice=many?'random':$('#sampleMenu').value,tempChoice=many?'random':$('#sampleTemp').value,method=many?'random':$('#sampleMethod').value
 const qty=many?1:$('#sampleQty').valueAsNumber
 const loc=many?'random':$('#samplePlace').value,slot=many?'random':$('#sampleSlot')?.value||'random'
 for(let n=0;n<(many?3:1);n++){
   const opts=c.menu.filter(m=>(tempChoice==='random'||m[tempChoice])&&(choice==='random'||choice===m.id))
   if(!opts.length)return toast('이 메뉴에 가능한 온도를 골라 주세요.')
   const m=pick(opts),t=tempChoice==='random'?pick(['hot','cold'].filter(v=>m[v])):tempChoice
   const p={id:id(),name:pick(['연습하늘','연습나무','연습바다','연습별']),date:c.date,cv:s.cv,guest:id(),method:method==='random'?(c.service==='both'?pick(['delivery','pickup']):c.service):method,place:loc==='random'?pick(c.places)||'교무실':c.places[+loc],slot:slot==='random'?pick(['now','later']):slot,items:[{id:m.id,temp:t,cup:c.cup&&Math.random()<.3?'own':'shared',qty,note:t==='cold'?'얼음은 조금만 넣어 주세요.':''}]}
   if(!await call('practice',p))return
 }
 toast('연습 주문을 추가했어요.')
}
function finishOrder(item){
 if(PAGES)forgetOrder()
 cart=[];checkout={method:'delivery',name:'',place:'',id:id()};view='mine';render();window.scrollTo(0,0)
 showDialog('주문 접수',empty('주문을 받았어요!',`<strong>${no(item)}번 · ${esc(item.name)} 선생님</strong><br>${item.period}교시 ${esc(item.place?item.place+' 배달':'개별학습반 픽업')}`, '',1)+(item.items.some(i=>i.cup==='own')?ownNotice():''),btn('close','내 주문 확인','primary full'))
}
async function submitOrder(){
 if(PAGES&&checkingOrder)return uncertainOrder()
 const g=gate();if(g!=='open')return toast(gateText_(g))
 if(asks_(config(),checkout.method)&&!checkout.slot){$('#timing')?.scrollIntoView({block:'center'});return toast('음료를 받을 시간을 선택해 주세요.')}
 if(!checkout.name.trim()){$('#who').focus();return toast('이름을 입력해 주세요.')}
 if(checkout.method==='delivery'&&!checkout.place.trim()){$('#place').focus();return toast('배달 장소를 입력해 주세요.')}
 if(!cart.length)return
 if(await call('order',{...checkout,cv:s.cv,date:config().date,guest,items:cart},{quiet:true})){
  finishOrder(s.orders.find(a=>a.id===checkout.id))
 }
}
function markDirty(){if(!dirty){lastCv=s.cv;dirty=true}}
function discard(){dirty=false;lastCv=0;adminDraft=cp_(s.c)}
async function copyInstall(){
 const state=$('#copyState')
 const info=message=>{if(state){state.hidden=false;state.textContent=message}else toast(message)}
 info('연결 코드를 확인하고 있어요…')
 try{
  const res=await fetch('./Code.gs',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}),txt=await res.text()
  if(!res.ok||!txt.startsWith('/* 외동 카페 | GitHub 연결판 2.0')||!txt.includes('function doPost(e)')||
      !txt.includes('function clientHtml_()')||!txt.trimEnd().endsWith('/* 외동 카페 | GitHub 연결판 2.0 끝 */'))throw Error()
  try{await navigator.clipboard.writeText(txt);info('복사했어요. Apps Script 편집기에 붙여 넣어 주세요.')}
  catch{
   info('선택된 코드를 복사한 후 다음 단계로 이동해 주세요.')
   showDialog('연결 코드 복사','<p>전체가 선택됐어요. Ctrl + C로 복사해 주세요.</p><textarea aria-label="설치 코드" id="gasText" rows="7" spellcheck="false" readonly></textarea>')
   const field=$('#gasText');field.value=txt;field.focus();field.select()
  }
 }catch{info('코드를 가져오지 못했어요. 아래 링크에서 코드 원문 전체를 복사해 주세요.')}
}
async function act(full){
 const [a,k,l]=full.split(':'),i=Number(k)
 if(a==='close'){dismiss();return}
 if(busy)return
 if(festivalActions.includes(a))return handleFestival(a,k,l)
 if(pendingWrites.length&&['role','adjust','saveQueue','refresh'].includes(a)){
  if(!writing)scheduleWrites(0)
  return toast('저장을 마친 뒤에 다시 눌러 주세요.')
 }
 if(a==='copycode'&&(DEMO||PAGES&&$('#copyState')))return copyInstall()
 if(PAGES&&a==='copySchool')return copySchool(k)
 if(PAGES&&a==='verifyOrder')return call('sync',{},{full:true})
 if(a==='roles')return changeRole()
 if(a==='lock')return lockScreen()
 if(a==='retry')return enter(role)
 if(['role','adm','refresh'].includes(a)&&dirty&&!full.endsWith(':ok')){
    return ask('저장하지 않은 변경이 있어요.','이동하면 작성 중인 내용이 사라져요.',full+':ok','저장 없이 이동')
 }
 if(dirty&&full.endsWith(':ok')){dismiss();discard()}
 if(a==='role'){if(role==='order'&&k==='order'&&s){dismiss();view='menu';render();return}lastCv=0;return enter(k)}
 if(!s)return
 if(a==='refresh'){if(await call('sync',{}, {full:true}))toast('최신 주문을 확인했어요.');return}
 if(a==='home'||a==='mine'){dismiss();view=a==='home'?'menu':'mine';render();window.scrollTo(0,0);if(view==='mine')call();return}
 if(a==='filter'){filter=k;render();return}
 if(a==='drink'){
   if(gate()!=='open')return toast(gateText_(gate()))
   const m=config().menu.find(m=>m.id===k)
   draft={id:k,pos:-1,temp:filter==='all'?m.cold?'cold':'hot':filter,cup:'shared',qty:1,note:''}
   if(capFor(draft,-1)<1)return toast(limitNotice_())
   return detail()
 }
 if(a==='edit'){draft={...cart[i],pos:i};return detail()}
 if(a==='cup'||a==='temp'){draft[a]=k;return detail(true)}
 if(a==='plus'||a==='minus'){
   let it=k==='new'?draft:cart[i],pos=k==='new'?draft.pos:i
   if(a==='plus'&&it.qty>=capFor(it,pos))return toast(limitNotice_())
   it.qty=Math.max(1,it.qty+(a==='plus'?1:-1))
   return k==='new'?detail(true):cartDialog(true)
 }
 if(a==='add'){
  if(draft.qty>capFor(draft,draft.pos))return toast(limitNotice_())
  const {pos,...it}=draft
  if(pos>=0)cart[pos]=it;else cart.push(it)
  checkout.id=id()
  if(config().service!=='both')checkout.method=config().service
  render();cartDialog();return
 }
 if(a==='cart'){if(config().service!=='both')checkout.method=config().service;return cartDialog()}
 if(a==='remove'){cart.splice(i,1);checkout.id=id();render();return cartDialog(true)}
 if(a==='slot'){checkout.slot=k;return cartDialog(true)}
 if(a==='method'){checkout.method=k;checkout.slot='';return cartDialog(true)}
 if(a==='place'){checkout.place=config().places[i];$('#place').value=checkout.place;$('#places').innerHTML='';return}
 if(a==='submit')return submitOrder()
 if(a==='adjust'){startAdjust();return}
 if(a==='raise'||a==='lower'){swapPosition(i,i+(a==='raise'?-1:1));return}
 if(a==='restoreQueue'){
   adjustment.items=tripPlan(s.orders,config()).waiting;adjustment.reset=true;redrawAdjust();return
 }
 if(a==='saveQueue')return saveQueue()
 if(a==='work'){studentTab=k;render();window.scrollTo(0,0);return}
 if(a==='fold'){unfold=!unfold;render();if(unfold)document.querySelector('.fold').scrollIntoView({block:'nearest'});return}
 if(a==='fullscreen'){if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();return}
 if(['cancel','undo','step','miss','made','hand','yesCancel','yesUndo'].includes(a)){
   const current=s.orders.find(o=>o.id===k),o=current&&{...current}
   if(!o||o.rev!==Number(l)){dismiss();toast('주문 상태가 바뀌었어요. 다시 확인해 주세요.');return}
   if(a==='cancel'||a==='undo')return ask(no(o)+'번 주문',a==='cancel'?'이 주문을 취소할까요?':'바로 이전 상태로 되돌릴까요?',(a==='cancel'?'yesCancel:':'yesUndo:')+k+':'+l,a==='cancel'?'취소 확정':'되돌리기')
   let key={made:'made',hand:'hand',step:'advance',miss:'miss',yesCancel:'cancel',yesUndo:'undo'}[a]
   if(role==='student'?queueMove(key,[o]):await call(key,{date:config().date,id:k,rev:o.rev,practice:s.training},{quiet:true})){
     dismiss()
     let changed=s.orders.find(x=>x.id===k)
     const group=changed.stage==='ready'?forTicket(changed):null
     const preparing=group&&group.prepared<group.total
     if(role==='student'&&!festivalOn()&&o.stage==='making')studentTab=preparing?'make':o.method==='delivery'?'delivery':'pick'
   if(role==='student'&&festivalOn()&&['ready','pickup'].includes(changed.stage)&&!listAt('make').length)studentTab=changed.stage==='ready'?'delivery':'pick'
   if(role==='student'&&key==='hand')guardHandoffUntil=performance.now()+350
     if(role==='student'&&changed.stage==='done'&&!listAt(studentTab).length)studentTab=listAt('delivery').length?'delivery':listAt('pick').length?'pick':'make'
     render()
     if(preparing&&role==='student'){
       $('.workQueue .ticket')?.scrollIntoView({block:'nearest'})
       toast(group.place+' · '+group.prepared+'/'+group.total+'잔 준비했어요.');return
     }
     if(role==='student'&&!festivalOn()&&changed.stage==='done')window.scrollTo(0,0)
     if(role==='student'&&!festivalOn()&&['making','ready','pickup'].includes(changed.stage)){
       const target=[...document.querySelectorAll('.ticket')].find(el=>el.querySelector('[data-act^="step:'+k+':"]'))
       if(target)target.scrollIntoView({block:'nearest'})
     }
     if(role!=='student'||!festivalOn())toast(no(o)+'번 · '+(changed.stage==='done'?'전달했어요!':stages[changed.stage]))
   }return
 }
 if(a==='adm'){admTab=k;discard();render();window.scrollTo(0,0);return}
 if(a==='discard'){discard();render();toast('저장된 설정을 불러왔어요.');return}
 if(a==='save'||a==='gate'||a==='confirmdate'){
   if(a!=='confirmdate'){collectSettings();if(a==='gate'){adminDraft.gate=k;$('#gate').value=k}}
   return saveAdmin(adminDraft)
 }
 if(['newMenu','removeMenu','resetPhoto','newPlace','delPlace'].includes(a)){
  markDirty();collectSettings()
  if(a==='newMenu')adminDraft.menu.push({name:'새 메뉴',id:'m'+id().slice(0,16),price:0,limit:0,cold:true,hot:true,sold:false,pics:{hot:'',cold:''}})
  if(a==='removeMenu'){if(adminDraft.menu.length===1)return toast('판매 메뉴를 한 가지 이상 남겨 주세요.');adminDraft.menu.splice(i,1)}
  if(a==='resetPhoto')adminDraft.menu[i].pics[l]=''
  if(a==='newPlace')adminDraft.places.push('')
  if(a==='delPlace')adminDraft.places.splice(i,1)
  render()
  if(a==='newMenu')$('#title'+(adminDraft.menu.length-1)).focus()
  if(a==='newPlace')$('#loc'+(adminDraft.places.length-1)).focus()
  return
 }
 if(a==='training'){
   if(await call('training',{on:!s.training}))toast(s.training?'연습 모드를 켰어요.':'실제 주문으로 돌아왔어요.');return
 }
 if(a==='restoreBanner'){
   markDirty();const bc=bannerDefaults_();$('#headline').value=bc.headline;$('#message').value=bc.message;return
 }
 if(a==='roomPractice'){
   if(await call('roomPractice',{guest:id(),ids:Array.from({length:5},()=>id())}))toast('교무실 배달 연습 주문 5건을 넣었어요.');return
 }
 if(a==='sample'||a==='random')return sample(a==='random')
 if(a==='clear'||a==='resetDemo'){
  if(k!=='ok')return ask(a==='clear'?'연습 기록을 지울까요?':'체험판을 초기화할까요?',a==='clear'?'실제 주문과 기록은 보존됩니다.':'이 기기의 체험 주문과 설정이 초기화됩니다.',a+':ok','초기화')
  if(await call(a)){dismiss();cart=[];toast('초기화했어요.')}return
 }
 if(a==='notes'){
   if(await call('notes',{date:recDate,people:$('#people').value,memo:$('#memo').value},{quiet:true})){discard();render();toast('수업 기록을 저장했어요.')}return
 }
 if(a==='csv')return downloadRecords()
 if(a==='codes'&&!DEMO){
  let p=Object.fromEntries(['student','board','admin'].map(k=>[k,$('#'+k+'Code').value]))
  if(!Object.values(p).some(Boolean))return toast('변경할 코드를 입력해 주세요.')
  if(await call('codes',p,{quiet:true})){discard();render();toast('입장 코드를 바꿨어요.')}return
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b){e.preventDefault();act(b.dataset.act).catch(err=>toast(err.message||'다시 시도해 주세요.'))}
})
document.addEventListener('input',e=>{
 const t=e.target
 if(t.id==='request'&&draft)draft.note=t.value
 if(t.id==='who')checkout.name=t.value
 if(t.id==='place'){checkout.place=t.value;$('#places').innerHTML=suggestions()}
 if(role==='admin'&&!t.closest('#adminGuide,#batchRows')&&t.id!=='pin'&&!['sampleMenu','sampleMethod','sampleTemp','sampleQty','samplePlace','sampleSlot','historyDate'].includes(t.id)){
   markDirty()
   if(t.id==='period')$('#ownPreview').innerHTML=ownNotice().replace(config().period+'교시',esc(t.value)+'교시')
 }
})
document.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='sessionMode')$('#eventPrefs').hidden=t.value!=='event'
 if(t.closest('#batchRows')&&batchDialog){
  if(t.checked)batchDialog.selected.add(t.value);else batchDialog.selected.delete(t.value)
  countChoices();return
 }
 if(t.type==='file')return photoUpload(t)
 if(t.id==='date'&&t.value){
   for(let k of ['start','end']){let inp=$('#'+k);if(inp.value.slice(0,10)===adminDraft.date)inp.value=t.value+inp.value.slice(10)}
   adminDraft.date=t.value
 }
 if(t.id==='historyDate'){
   if(dirty){t.value=recDate;toast('먼저 작성한 기록을 저장해 주세요.');return}
   recDate=t.value;render()
 }
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='login')call('login',{code:$('#pin').value.trim()})
 if(e.target.id==='settings')act('save')
})
panel.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
panel.addEventListener('close',()=>{if(panel.contains(toastEl))document.body.appendChild(toastEl)})
window.addEventListener('storage',e=>{if(DEMO&&e.key===demoKey&&!busy)call('sync',{}, {full:true})})
async function poll(){
 if(!document.hidden&&!busy&&!pendingWrites.length&&s&&(role!=='admin'||(!dirty&&['open','orders'].includes(admTab)&&!panel.open&&!document.activeElement?.matches('input,select,textarea'))))await call()
 setTimeout(poll,role==='order'?(view==='mine'?8500:18000):5500)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&s&&!busy&&!dirty)call()})
const queryView=DEMO||PAGES?new URLSearchParams(location.search).get('view'):null
const firstView=rolesAllowed().includes(queryView)?queryView:INIT
if(PAGES)openSchool(firstView)
else {enter(firstView);setTimeout(poll,5000)}
