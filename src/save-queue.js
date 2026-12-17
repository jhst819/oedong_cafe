// Only order ids, expected revisions and actions are kept in this tab. No names, notes or codes.
let writing=false,writeTimer,failures=0,writeError='',review=[],pendingWrites=[],writeScope='',writeGeneration=0
const queueKey=()=>baseKey+'work.'+(PAGES?deployment:DEMO?'demo':'app')+'.'+role
const workScope=()=>s.c.date+'|'+Number(s.training)
const batchData=ops=>({date:s.c.date,practice:s.training,ops})
const operation=(kind,rows)=>({kind,key:id(),targets:rows.map(({id,stage,rev})=>({id,stage,rev}))})
const saveCount=()=>pendingWrites.reduce((n,op)=>n+op.targets.length,0)
function writeStatus(){
 const n=saveCount()
 const status=review.length?'주문 확인 필요':writeError?'저장 확인 필요':n?'저장 중 '+n+'건':'저장 완료'
 return `<div class="writeNotice ${review.length||writeError?'saveAlert':n?'saving':''}" role="status">
 <span>${icon(review.length||writeError?'Bell':n?'RefreshCw':'CircleCheck')}${status}</span>
 ${review.length?btn('reviewWrites','변경된 주문 확인','secondary btnsmall'):writeError?btn('retryWrites','다시 저장','secondary btnsmall'):''}</div>`
}
function paintWrites(){
 const bar=$('#saveState')
 if(bar)bar.innerHTML=writeStatus()
}
function rememberWrites(){
 const state={scope:writeScope,ops:pendingWrites,review}
 putStore('sessionStorage',queueKey(),pendingWrites.length||review.length?JSON.stringify(state):'')
 paintWrites()
}
function resetWriter(){
 clearTimeout(writeTimer);writeGeneration++;writing=false;writeError='';writeScope='';failures=0;pendingWrites=[];review=[]
}
function showPending(op){
 batchMoves_(s,s.c,s.training,batchData([op]),role,clock(),true)
 currentPlan=null
}
function restoreWrites(){
 if(role!=='student'||!s)return
 if(!writeScope){
  let saved
  try{saved=JSON.parse(inStore('sessionStorage',queueKey()))}catch{}
  if(saved&&Array.isArray(saved.ops)&&Array.isArray(saved.review)){
   pendingWrites=saved.ops;review=saved.review;writeScope=saved.scope
  }
 }
 const scope=workScope()
 if(writeScope&&writeScope!==scope){
  if(pendingWrites.length)review.push('수업일 또는 연습 모드가 바뀌어 이전 작업을 전송하지 않았어요.')
  pendingWrites=[]
 }
 writeScope=scope
 // After a reload, reconcile acknowledged jobs (including multiple steps on one ticket).
 const known=new Map(s.orders.map(o=>[o.id,o]))
 const last=new Map()
 pendingWrites.forEach((op,i)=>op.targets.forEach(t=>{if(known.get(t.id)?.lastOp===op.key)last.set(t.id,i)}))
 pendingWrites=pendingWrites.filter((op,i)=>!op.targets.every(t=>last.get(t.id)>=i))
 pendingWrites=pendingWrites.filter(op=>{
  try{
   if(!s.batchVersion&&(!['advance','miss'].includes(op.kind)||op.targets.length!==1))throw Error('앱 업데이트를 확인해 주세요.')
   showPending(op);return true
  }catch{
   const numbers=op.targets.map(t=>known.get(t.id)).filter(Boolean).map(no)
   review.push(numbers.length?numbers.join(', ')+'번':'변경된 주문')
   return false
  }
 })
 rememberWrites()
 if(pendingWrites.length)scheduleWrites(120)
}
function scheduleWrites(ms){
 clearTimeout(writeTimer);writeTimer=setTimeout(sendWrites,ms)
}
function queueMove(kind,rows){
 if(role!=='student'||!s||!rows.length)return false
 if(pendingWrites.length>=200)throw Error('저장 대기 중인 주문을 먼저 확인해 주세요.')
 const op=operation(kind,rows)
 showPending(op)
 // Invalidate any in-flight poll that predates this tap.
 fetching++;pendingWrites.push(op);rememberWrites()
 if(!writing&&pendingWrites.length===1)scheduleWrites(140)
 return true
}
function retryWrites(message){
 writing=false;failures++;writeError=message
 if(failures<=5)scheduleWrites(Math.min(15000,900*2**(failures-1)))
 paintWrites()
}
async function sendWrites(){
 if(writing||!pendingWrites.length||role!=='student'||!s||(!DEMO&&!token))return
 if(!navigator.onLine&&!DEMO){retryWrites('연결을 기다리고 있어요.');return}
 writing=true
 const generation=writeGeneration,ops=[],seen=new Set()
 // Do not send two dependent steps for a ticket in one request. A whole request can then be retried safely.
 let count=0
 for(const op of pendingWrites){
  if(ops.length>=80||count+op.targets.length>1200||op.targets.some(t=>seen.has(t.id)))break
  ops.push(op);op.targets.forEach(t=>seen.add(t.id));count+=op.targets.length
  if(!s.batchVersion)break
 }
 const first=ops[0],t=first.targets[0]
 const request=s.batchVersion?{action:'batch',data:batchData(ops)}:
  {action:first.kind,data:{date:s.c.date,practice:s.training,id:t.id,rev:t.rev}}
 try{
  let next,accepted=true
  try{
   next=await transport({...request,role,token,guest,ver:0})
  }catch(error){
   if(generation!==writeGeneration)return
   if(String(error.message).includes('입장 코드')){resetWriter();lockScreen();toast('입장 후 저장을 이어갈게요.');return}
   if(error.unconfirmed||!navigator.onLine)throw error
   // A stale revision must never advance the next step. Recheck against the actual orders.
   next=await transport({action:'sync',data:{},role,token,guest,ver:0})
   accepted=false
  }
  if(generation!==writeGeneration)return
  if(!next?.orders||!next.c)throw Error('주문표 연결을 확인해 주세요.')
  if(accepted)pendingWrites.splice(0,ops.length)
  failures=0;writing=false;writeError='';netError('');offset=next.now-Date.now()
  const before=pendingWrites.length
  s=next
  restoreWrites()
  if(!accepted&&pendingWrites.length===before&&pendingWrites[0]?.key===first.key){
   clearTimeout(writeTimer);writeError='저장할 수 없어요.';paintWrites()
  }
  render()
 }catch(error){
  if(generation===writeGeneration)retryWrites('저장 상태를 확인해 주세요.')
 }
}
window.addEventListener('online',()=>{if(pendingWrites.length){failures=0;scheduleWrites(0)}})
window.addEventListener('beforeunload',e=>{if(pendingWrites.length){e.preventDefault();e.returnValue=''}})
