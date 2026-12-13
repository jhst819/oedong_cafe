// Pages only. The shared URL fragment is never sent to GitHub. Pin its
// SHA-256 digest before sending any guest identifier, PIN or access token.
const classDigest='c44056c7cb02a11fbb0f238ecb56865dbff5ce47747d07349d4fe5ecc5f9edf8'
const classBase='https://jhst819.github.io/oedong_cafe/'
const schoolPaths=Object.freeze(__SCHOOL_PATHS__)
const inKakao=/KAKAOTALK/i.test(navigator.userAgent)
let deployment='',checkingLink=false,onlineAt=0
function schoolPath(view='order'){
 return classBase+(schoolPaths[view]?schoolPaths[view]+'/':'')
}
function schoolUrl(view='order'){
 return schoolPath(view)+'#c='+deployment
}
function schoolView(u){
 const path=(u.origin+u.pathname).replace(/\/index\.html$/,'/').replace(/\/?$/,'/')
 for(const [view,slug] of Object.entries(schoolPaths))if(path===classBase+slug+'/')return view
 if(path!==classBase)return null
 const key=u.searchParams.get('view')
 return Object.keys(schoolPaths).find(k=>k===key||schoolPaths[k]===key)||'order'
}
function screenTitle(view){
 document.title=roleMap[view][1]+' · 외동 카페'
}
function syncSchoolAddress(view){
 if(!deployment)return
 screenTitle(view)
 const canonical=schoolUrl(view)
 if(location.href!==canonical)history.replaceState(null,'',canonical)
}
function scriptUrl(view='order'){
 return 'https://script.google.com/macros/s/'+deployment+'/exec'+(view==='order'?'':'?view='+view)
}
function schoolId(link){
 try{
  const u=new URL(link.trim())
  if(u.username||u.password)return ''
  if(u.origin==='https://script.google.com')return u.pathname.match(/^\/macros\/s\/([\w-]{32,160})\/exec\/?$/)?.[1]||''
  if(!schoolView(u))return ''
  return u.hash.match(/^#c=([\w-]{32,160})$/)?.[1]||''
 }catch{return ''}
}
async function schoolMatches(value){
 if(!value||!window.crypto?.subtle)return false
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('')===classDigest
}
function linkIntro(view,message=''){
 const screen=view==='order'?'주문 화면':roleMap[view][1]
 const hint=inKakao?'카카오톡 대화방의 링크를 길게 눌러 복사한 뒤 아래에 붙여 넣어 주세요.':'받은 교내 링크 전체를 아래에 붙여 넣어 주세요.'
 app.innerHTML=`<main class="classEntry container"><div class="entryBrand">${logo()}</div>
 <section class="entryCard"><div class="entryImage">${scene()}</div>
 <div class="entryBody stack"><h1>${view==='order'?'교내 주문 링크로<br>열어 주세요':screen+' 연결하기'}</h1>
 <p class="muted">${hint}</p>
 <form id="schoolLink" class="stack"><label class="field" for="schoolAddress"><span>외동 카페 링크</span>
 <input id="schoolAddress" type="url" required spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="링크 전체 붙여넣기"></label>
 <p role="alert" id="schoolError" ${message?'':'hidden'}>${esc(message)}</p>
 <button class="primary full big">${screen} 열기 ${icon('ChevronRight')}</button></form>
 <p class="sm muted center">링크가 없으면 개별학습반에 문의해 주세요.</p></div></section></main>`
 $('#schoolLink').addEventListener('submit',async e=>{
  e.preventDefault()
  const value=schoolId($('#schoolAddress').value)
  if(await schoolMatches(value)){
   const target=view==='order'?schoolView(new URL($('#schoolAddress').value))||'order':view
   location.replace(schoolPath(target)+'#c='+value)
  }else{
   $('#schoolError').textContent='학교에서 받은 링크 전체를 다시 확인해 주세요.'
   $('#schoolError').hidden=false
  }
 })
}
function updateHelp(){
 app.innerHTML=`<main class="container updateHelp">
 <div class="entryBrand">${logo()}</div>
 <section class="card updateCard"><div class="updateHead"><div><span class="status">교사용 · 연결판 2.0</span><h1>기존 웹 앱 업데이트</h1></div>${mascot(1)}</div>
 <ol class="updateSteps">
 <li><h2>연결 코드 복사하기</h2>
 <p>기존 스프레드시트와 입장 코드를 그대로 사용해요.</p>
 ${btn('copycode',icon('ClipboardCheck')+'연결 코드 전체 복사','primary full')}
 <div role="status" id="copyState" hidden></div>
 <a target="_blank" rel="noreferrer noopener" href="https://raw.githubusercontent.com/jhst819/oedong_cafe/main/Code.gs">복사가 안 되면 코드 원문 열기</a></li>
 <li><h2>기존 코드 바꾸기</h2>
 <p>카페 주문표 상단의 <b>확장 프로그램 › Apps Script</b>를 열어요. 편집기에서 <b>Code.gs</b>의 코드만 전체 선택한 뒤 붙여 넣고 저장해요.</p>
 <p class="shortcut"><kbd>Ctrl + A</kbd> → <kbd>Ctrl + V</kbd> → <kbd>Ctrl + S</kbd></p>
 <p>마지막 줄에 <b>GitHub 연결판 2.0 끝</b>이 보이면 돼요. <b>setupCafe</b>를 다시 실행할 필요가 없어요.</p></li>
 <li><h2>같은 주소로 업데이트하기</h2>
 <p><b>배포 › 배포 관리</b>에서 기존 웹 앱을 선택해요. 오른쪽 위 <b>수정(연필) › 버전 › 새 버전 › 배포</b>를 눌러요. 지금 쓰는 주소를 유지하려면 기존 배포를 수정해야 해요.</p></li>
 <li><h2>교내 링크로 확인하기</h2>
 <p>받아 둔 주문 링크 전체를 열어 메뉴 아래에 <b>주문표 연결됨</b>이 보이는지 확인해요. 교내에 공유하기 전에 가상 이름으로 한 잔만 주문해 학생 태블릿에서 확인하고, 교사 관리의 주문 관리에서 취소해 주세요.</p></li>
 </ol></section></main>`
}
async function openSchool(view){
 const u=new URL(location.href)
 if(!location.hash&&u.origin+u.pathname===classBase&&u.searchParams.get('install')==='1')return updateHelp()
 view=schoolView(u)||view
 screenTitle(view)
 if(checkingLink)return
 checkingLink=true
 const value=schoolId(location.href)
 if(!value||!await schoolMatches(value)){
  linkIntro(view,!window.crypto?.subtle?'Safari 또는 Chrome에서 열어 주세요.':location.hash?'링크가 일치하지 않아요. 받은 링크를 끝까지 복사해 주세요.':'')
  return
 }
 deployment=value
 try{
   const prior=JSON.parse(inStore('sessionStorage',baseKey+'pending'))
   if(validGuest_(prior?.id)&&Number.isFinite(prior.time))checkingOrder=prior
 }catch{}
 enter(view)
 setTimeout(poll,5000)
}
window.addEventListener('hashchange',()=>location.reload())
function responseMissing(){
 return Object.assign(Error('주문표에 연결하지 못했어요.'),{unconfirmed:true})
}
async function pagesCall(r){
 if(!deployment)throw responseMissing()
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),r.action==='sync'?20000:40000)
 let body
 try{
  const res=await fetch(scriptUrl(),{
   method:'POST',mode:'cors',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',
   headers:{'Content-Type':'text/plain;charset=UTF-8'},signal:ctrl.signal,
   body:JSON.stringify({api:'oedong.1',request:r})
  })
  if(!res.ok)throw responseMissing()
  body=await res.json()
 }catch{throw responseMissing()}
 finally{clearTimeout(timer)}
 if(body?.api!=='oedong.1'||body.recheck)throw responseMissing()
 if(body.error)throw Error(body.error)
 const out=body.result
 if(!Number.isFinite(out?.now)||(out.same?(!r.ver||r.action!=='sync'):(!out.c||!Array.isArray(out.orders)||!out.used)))throw responseMissing()
 if(r.action==='order'&&!out.orders.some(o=>o.id===r.data.id))throw responseMissing()
 onlineAt=Date.now()
 return out
}
function schoolHelp(){
 if(!inKakao)return ''
 return `<div class="chatHelp"><div><b>카카오톡에서 열었어요.</b> 연결이 불안하면 Safari나 Chrome에 링크를 붙여 넣어 주세요.</div>${btn('copySchool:order',icon('ClipboardCheck')+'링크 복사','secondary btnsmall')}</div>`
}
function connectionInfo(){
 const ok=onlineAt&&!$('#net').textContent
 return `<div class="linkHealth"><span class="status ${ok?'':'off'}" data-health aria-live="polite">${ok?'주문표 연결됨':'연결 확인 중'}</span>${inKakao?'':btn('copySchool:order',icon('ClipboardCheck')+'주문 링크 복사','link btnsmall')}</div>`
}
function schoolAccess(){
 return `<section class="card stack classLinks"><h2>기기별 바로가기</h2>
 <p class="muted">교직원에게는 주문 링크만 보내 주세요. 링크를 복사하면 교내 연결 정보가 포함돼요. 입장 코드는 따로 관리해요.</p>
 <div class="linkRows">${Object.keys(roleMap).map(k=>{
  const [symbol,label]=roleMap[k],slug=schoolPaths[k]||'oedong_cafe'
  return `<div class="deviceLink">
   <div class="deviceMark">${icon(symbol)}</div>
   <div class="deviceLabel"><b>${label}</b><code>${slug}</code></div>
   <div class="deviceActions"><a href="${schoolUrl(k)}" target="_blank" rel="noopener noreferrer" class="secondary btnsmall" aria-label="${label} 새 탭에서 열기">열기</a>
   ${btn('copySchool:'+k,icon('ClipboardCheck')+'링크 복사',(k==='order'?'primary':'secondary')+' btnsmall','aria-label="'+label+' 링크 복사"')}</div>
   </div>`
 }).join('')}</div>
 <p class="sm muted">열기 버튼으로 새 탭을 연 후 해당 기기에서 즐겨찾기에 저장해 두세요.</p>
 </section>`
}
async function copySchool(view){
 if(!deployment||!rolesAllowed().includes(view)||(view!=='order'&&role!=='admin'))return
 const link=schoolUrl(view)
 try{
  await navigator.clipboard.writeText(link)
  toast(roleMap[view][1]+' 링크를 복사했어요.')
 }catch{
  showDialog('링크 복사','<p class="mb">아래 링크 전체를 복사해 주세요.</p><textarea class="linkCopy" id="shareLink" rows="5" readonly aria-label="공유할 링크"></textarea>',btn('close','확인','primary full'))
  $('#shareLink').value=link;$('#shareLink').focus();$('#shareLink').select()
 }
}
function schoolUnavailable(){
 app.innerHTML=`<main class="classEntry container"><div class="entryBrand">${logo()}</div>
 <div class="card stack center linkFailure">${mascot(1)}<h1>주문표에 연결하지 못했어요</h1>
 <p>인터넷 연결을 확인하고 다시 시도해 주세요.</p>
 ${inKakao?'<p class="callout">카카오톡에서는 주문 링크를 복사해 Safari나 Chrome에 붙여 넣어 보세요.</p>':''}
 ${btn('retry',icon('RefreshCw')+'다시 연결하기','primary full')}
 ${btn('copySchool:order',icon('ClipboardCheck')+'주문 링크 복사','secondary full')}
 <a rel="noreferrer noopener" target="_blank" class="link btnsmall" href="${scriptUrl(role)}">구글 웹 앱에서 열기</a>
 <p class="muted sm">방금 주문했다면 다시 주문하기 전에 접수 여부를 개별학습반에 확인해 주세요.</p>
 <details><summary>담당 교사용 안내</summary><p class="sm muted sp">기존 Apps Script에 연결판 2.0 코드를 저장하고 배포 관리에서 기존 웹 앱을 새 버전으로 업데이트했는지 확인해 주세요.</p></details>
 </div></main>`
}
// Lost responses can follow successful writes. Keep only a random order ID,
// date and submission time, and check the server before accepting another tap.
let checkingOrder=null
function rememberOrder(data){
 checkingOrder={id:data.id,date:data.date,time:Date.now()}
 putStore('sessionStorage',baseKey+'pending',JSON.stringify(checkingOrder))
}
function forgetOrder(){
 checkingOrder=null
 putStore('sessionStorage',baseKey+'pending','')
}
function uncertainOrder(){
 toastEl.textContent=''
 showDialog('주문 접수를 확인하고 있어요',`<p id="checkingReceipt">주문표에서 접수 여부를 확인할게요. 확인될 때까지 다른 창에서 다시 주문하지 마세요.</p>`,btn('verifyOrder',icon('RefreshCw')+'접수 여부 확인','primary full'))
}
function checkReceipt(next){
 const item=next.orders.find(o=>o.id===checkingOrder.id)
 if(item){
   s=next
   if(item.stage==='cancel'){forgetOrder();dismiss();view='mine';cart=[];checkout.id=id();render();toast('취소된 주문이에요.')}
   else finishOrder(item)
   return true
 }
 if(checkingOrder.date!==next.c.date){
   forgetOrder();dismiss();toast('수업일이 바뀌었어요. 이전 주문은 담당 교사에게 확인해 주세요.');return false
 }
 if(Date.now()-checkingOrder.time<30000){
   if(!panel.open||$('#checkingReceipt'))uncertainOrder()
   return false
 }
 if($('#checkingReceipt')||!s){
   showDialog('접수된 주문을 찾지 못했어요','<p>연결이 복구됐지만 방금 보낸 주문이 보이지 않아요. 개별학습반에 확인 후 다시 시도해 주세요.</p>',btn('close','확인','primary full'))
 }
 // Reuse the original key when repeating this cart after an unconfirmed write.
 if(cart.length)checkout.id=checkingOrder.id
 forgetOrder()
 return false
}
