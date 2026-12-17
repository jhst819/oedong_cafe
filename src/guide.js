// Teacher-only help. Checklist values are local to this tab and class date.
const guideChecks=[
 '연습 모드 종료',
 '수업일과 배달·픽업 교시',
 '주문 접수 시작·마감 시간',
 '판매 메뉴와 최대 수량',
 '학생 태블릿과 전자칠판 연결'
]
const guideStorageKey=baseKey+(DEMO?'demo.':'')+'classChecks'
function guideTopics(){
 const access=PAGES?`<p><b>접근 관리 → 기기별 바로가기</b>에서 화면별 링크를 복사해요. 교직원에게는 <b>교직원 주문</b> 링크만 보내 주세요.</p>`
 :DEMO?`<p>체험판은 <b>화면 전환</b>에서 모두 열 수 있어요. 실제 운영 시 교직원에게는 주문 링크만 보내 주세요.</p>`
 :`<p>교직원에게는 <b>/exec</b>로 끝나는 주문 링크만 보내 주세요. 수업용 기기에서는 <b>화면 전환</b>에서 원하는 화면을 선택해요.</p>`
 return [
  ['Store','주문 접수하기',`<p><b>영업 설정</b>에서 수업일, 배달·픽업 교시, 접수 시간을 정하고 <b>주문 열기</b>를 눌러요. 설정한 시간에만 주문을 받아요.</p>
   <dl><dt>예약 주문</dt><dd>미리 주문을 받고 수업 시간에 한꺼번에 만들어요.</dd>
   <dt>실시간 주문</dt><dd>주문이 들어오는 대로 만들어요.</dd>
   <dt>행사 모드</dt><dd>영업 설정에서 행사 모드를 고르고 ‘실시간 주문 · 픽업만 선택’을 눌러 저장해요. 하루 최대 잔 수와 대기 한도도 확인해요.</dd>
   <dt>일시 중지</dt><dd>새 주문을 잠시 멈춰요. 다시 받으려면 <b>주문 열기</b>를 눌러요.</dd>
   <dt>주문 마감</dt><dd>접수를 끝내도 이미 받은 주문은 계속 처리할 수 있어요.</dd></dl>`],
  ['Coffee','메뉴 및 수량 관리하기',`<p><b>메뉴·사진</b>에서 메뉴를 추가하고 사진, 가격, 품절 여부를 바꿔요. 가격을 보여 주려면 <b>영업 설정 → 가격 표시</b>에서 ‘메뉴별 가격 표시’를 선택해요.</p>
   <p><b>영업 설정 → 주문 수량 제한</b>에서 한 번에 주문할 수 있는 잔 수와 하루 최대 수량을 정해요. 하루 한도에 도달하면 접수가 멈춰요.</p>
   <p>실시간 주문은 제조 대기 잔 수가 한도 아래로 줄면 영업시간 안에 다시 열려요.</p>`],
  ['Bike','주문 및 배달 관리하기',`<ol class="guideSteps" aria-label="학생 태블릿에서 누르는 순서">${['주문 확인','만들기 완료','배달 출발','배달 완료'].map((x,i)=>`<li><span>${i+1}</span>${x}</li>`).join('')}</ol>
   <p>태블릿은 교실에 두고 배달을 다녀온 뒤 <b>배달 완료</b>를 눌러요. 픽업 주문은 음료를 건네고 <b>전달 완료</b>를 눌러요.</p>
   <p>행사 때 바로 건넨 음료는 <b>만들고 전달 완료</b>를 눌러요. 아직 건네지 않은 음료는 <b>픽업 대기</b>로 보내요. 저장 중에도 다음 주문을 처리하고, 화면을 닫기 전 ‘저장 완료’를 확인해요.</p>
   <p>여러 주문을 선택해 만들기나 픽업을 처리할 수 있어요. 같은 곳으로 함께 배달하면 출발과 완료를 묶어 눌러요. 전자칠판의 <b>메뉴별</b>에서 남은 잔 수를 확인해요.</p>
   <p><b>주문 관리 → 미완료 주문 정리</b>에서 실제로 전달한 건만 선택하고 사후 완료를 눌러요. 잘못 처리하면 <b>사후 완료 되돌리기</b>로 복구해요.</p>
   <p>예약 배달에서 수령 시점을 물으면 교시 중에 받을 분이 먼저 떠요. 전자칠판은 장소와 수령 시점이 같은 주문을 묶어 보여 줘요.</p>
   <p><b>주문 관리 → 순서 조정</b>에서 대기 순서를 바꿔요. 단계를 잘못 눌렀다면 <b>한 단계 되돌리기</b>를 눌러요.</p>`],
  ['ClipboardCheck','연습 모드 사용하기',`<p><b>연습 모드 → 연습 모드 켜기</b>를 누르고 연습 주문을 추가해요. 무작위 주문 3건으로도 연습할 수 있어요.</p>
   <p>연습 중에는 실제 주문 접수가 멈춰요. 연습 주문은 판매 수량과 수업 기록에 포함되지 않아요.</p>
   <p class="guideNote">연습이 끝나면 <b>연습 마치고 실제 주문으로 돌아가기</b>를 눌러 주세요.</p>`],
  ['ListOrdered','수업 활동 기록 확인하기',`<p><b>수업 기록</b>에서 수업일을 선택하면 주문·제조 수량, 배달·픽업 완료 건수, 컵 종류별 사용량을 확인할 수 있어요.</p>
   <p>참여 학생과 수업 메모를 적고 <b>기록 저장</b>을 눌러요. <b>CSV</b>를 누르면 수업 기록을 파일로 내려받을 수 있어요.</p>`],
  ['LockKeyhole','접속 주소 및 입장 코드 관리하기',`${access}
   <dl><dt>교직원 주문</dt><dd>음료 주문과 내 주문 확인</dd>
   <dt>학생 태블릿</dt><dd>주문 확인과 제조·배달 처리</dd>
   <dt>전자칠판</dt><dd>전체 주문과 배달 현황 보기</dd>
   <dt>교사 관리</dt><dd>영업 설정과 수업 기록 관리</dd></dl>
   <p>실제 입장 코드는 <b>외동_시작</b> 시트에서 확인해요. <b>접근 관리 → 화면별 입장 코드</b>에서 바꿀 칸만 입력하고 <b>입장 코드 변경</b>을 눌러요. 각 코드는 영문 또는 숫자 8~32자로 서로 다르게 정해요.</p>`]
 ]
}
function guideProgress(guide,save=false){
 const values=Array.from(guide.querySelectorAll('input'),box=>box.checked)
 const count=values.filter(Boolean).length
 guide.querySelector('output').textContent=count+' / '+values.length+' 확인'
 guide.querySelector('progress').value=count
 guide.querySelector('button').disabled=!count
 if(save)putStore('sessionStorage',guideStorageKey,JSON.stringify({date:guide.dataset.date,values}))
}
function createAdminGuide(){
 const guide=document.createElement('details')
 guide.id='adminGuide'
 const book='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/></svg>'
 guide.innerHTML=`<summary class="guideHead"><span class="guideBook">${book}</span><strong>외동 카페 운영 설명서</strong><span class="guideSwitch"><span>펼치기</span><span>접기</span>${icon('ChevronDown')}</span></summary>
 <div class="guideBody">
 <section class="guideChecks" aria-label="수업 전 확인사항">
 <div class="guideCheckTitle"><h3>수업 전 확인사항</h3>${mascot(1)}</div>
 <div class="guideMeter"><progress aria-label="수업 전 확인 진도" max="${guideChecks.length}" value="0"></progress><output aria-live="polite"></output></div>
 <div class="guideList">${guideChecks.map((v,i)=>`<label><input type="checkbox"><span>${v}</span>${i===0?'<small hidden>연습 중</small>':''}</label>`).join('')}</div>
 <div class="guideReset"><small>이 탭에서 수업일별로 확인해요.</small><button type="button">체크 지우기</button></div>
 </section>
 <div class="guideTopics">${guideTopics().map(([symbol,name,body])=>`<details name="cafeHelp"><summary><span>${icon(symbol)}</span><b>${name}</b>${icon('ChevronDown')}</summary><div class="guideText">${body}</div></details>`).join('')}</div>
 </div>`
 guide.addEventListener('change',()=>guideProgress(guide,true))
 guide.querySelector('button').addEventListener('click',()=>{
   guide.querySelectorAll('input').forEach(el=>el.checked=false)
   guideProgress(guide,true)
 })
 guide.addEventListener('toggle',e=>{
   if(e.target.open&&guide.open&&guide.isConnected){
     if(e.target===guide)guide.scrollIntoView({block:'start'})
     else e.target.scrollIntoView({block:'nearest'})
   }
 },true)
 return guide
}
function mountAdminGuide(existing,focused){
 // Reuse the native disclosure elements to keep reading position during order refreshes.
 const guide=existing||createAdminGuide()
 const boxes=guide.querySelectorAll('input'),changedDate=guide.dataset.date!==s.c.date
 if(changedDate){
   guide.dataset.date=s.c.date
   let stored
   try{stored=JSON.parse(inStore('sessionStorage',guideStorageKey))}catch{}
   boxes.forEach((box,i)=>{box.checked=stored?.date===s.c.date&&stored.values?.[i]===true})
 }
 const resetPractice=s.training&&boxes[0].checked
 if(resetPractice)boxes[0].checked=false
 boxes[0].disabled=s.training
 guide.querySelector('.guideList small').hidden=!s.training
 if(changedDate||resetPractice)guideProgress(guide,true)
 $('main.admin').appendChild(guide)
 if(focused&&focused.isConnected&&!focused.disabled)focused.focus({preventScroll:true})
}
