const pending=o=>!['done','cancel'].includes(o.stage), isDone=o=>o.stage==='done'
const stageGroups={make:['new','making'],delivery:['ready','out','hold'],pick:['pickup'],complete:['done']}
const listAt=k=>k==='make'?plan().make.slice():k==='delivery'?plan().delivery.slice():s.orders.filter(o=>stageGroups[k].includes(o.stage))
const tiles=arr=>`<div class="tilegrid">${arr.map(([k,v])=>`<div class="tile">${k}<b class="num">${v}</b></div>`).join('')}</div>`
function title(text,desc,actions=''){return `<div class="screen-head between"><div><h1>${text}</h1>${desc?`<p>${desc}</p>`:''}</div><div class="row gap">${actions}</div></div>`}
const syncBtn=()=>btn('refresh',icon('RefreshCw')+'새로고침','secondary btnsmall')
function student(){
 const names={make:'주문 확인',delivery:'배달',pick:'픽업',complete:'완료'}
 let arr=listAt(studentTab);if(studentTab==='complete')arr.reverse()
 return title(festivalOn()?'행사 모드':'오늘 할 일',kDate(config().date)+' · '+config().period+'교시 · '+service(),'<div id="saveState">'+writeStatus()+'</div>'+(studentTab==='make'?adjustButton():'')+syncBtn())+
 `<div class="worktabs tabs">${Object.keys(stageGroups).map((k,i)=>btn('work:'+k,icon(['Coffee','Bike','ShoppingBag','CircleCheck'][i])+names[k]+' <b>'+listAt(k).length+'</b>','tab'+(studentTab===k?' on':''))).join('')}</div>`+
 batchTools(arr)+(arr.length?`<div class="tickets ${studentTab==='make'?'workQueue':''}">${arr.map(ticket).join('')}</div>`:empty(({make:'확인할 주문이 없어요.',delivery:'배달할 음료가 없어요.',pick:'픽업을 기다리는 음료가 없어요.',complete:'아직 완료한 주문이 없어요.'})[studentTab],studentTab==='make'&&listAt('delivery').length?'배달 탭을 눌러 주세요.':studentTab==='make'&&listAt('pick').length?'픽업 탭을 눌러 주세요.':'','',studentTab==='make'?0:1))
}
function ticket(o,index){
 if(festivalOn()&&studentTab==='make')return quickTicket(o,index)
 const st=o.stage,dl=o.method==='delivery',dest=dl?o.place:'개별학습반 픽업'
 const labels={new:'주문 확인',making:'만들기 완료',ready:'배달 출발',out:'배달 완료',hold:'다시 배달 출발',pickup:'전달 완료'}
 const guide={new:'메뉴와 잔 수를 확인해요.',making:'주문한 음료를 모두 만들어요.',ready:'음료와 장소를 확인하고 출발해요.',out:'전달하고 교실로 돌아온 뒤 눌러요.',hold:'선생님이 계실 때 다시 배달해요.',pickup:'이름을 확인하고 음료를 건네요.'}
 const key=o.id+':'+o.rev, big=dl&&['ready','out','hold'].includes(st)
 const t=st==='ready'?forTicket(o):null
 if(t)guide.ready=tripHint(t)
 const wait=t&&t.total>t.prepared
 const position=studentTab==='make'?`<b class="position">${index+1}</b>`:''
 return `<article class="ticket" data-number="${no(o)}"><div class="orderHeading stack">
 <div class="row wrap gap">${position}<span class="num">주문 ${no(o)}번</span>${pill(o)}</div>
 <div><div class="${big?'place':'muted'}">${icon(dl?'MapPin':'ShoppingBag')} ${esc(dest)}</div><h3>${esc(o.name)} 선생님</h3></div>
 ${timeBadge(o)}</div>
 ${itemList(o)}<div class="ticketActions stack">${pending(o)?`<p class="callout ${big?'green':''}">${guide[st]}</p>
 ${wait?btn('work:make',icon('Coffee')+'다음 음료 확인','primary mainact full')+btn('step:'+key,'이 주문만 먼저 출발','link'):btn('step:'+key,icon(({new:'ClipboardCheck',making:'CupSoda',ready:'Bike',out:'CircleCheck',hold:'Bike',pickup:'CircleCheck'})[st])+labels[st],'primary mainact full '+(big?'readyBtn':''))}
 ${st==='out'?btn('miss:'+key,'선생님이 자리에 안 계세요','secondary'):''}`:`<small>${o.times.after?'교사가 사후 정리했어요.':stamp(o.times.done)+'에 전달했어요.'}</small>`}</div></article>`
}
function boardRows(arr,ordered=false){
 return `<div class="card"><div class="tableRow thead"><span>${ordered?'순서':'번호'}</span><span>선생님</span><span>메뉴와 요청사항</span><span>배달 장소 / 픽업</span><span>진행 상황</span></div>
 ${arr.map((o,i)=>`<div class="tableRow"><div>${ordered?`<b class="position">${i+1}</b> <small>주문 ${no(o)}</small>`:no(o)}</div><span>${esc(o.name)}</span>${itemList(o)}<span class="dest">${icon(o.place?'MapPin':'ShoppingBag')} ${esc(o.place||'직접 픽업')}${timeBadge(o)}</span><span>${pill(o)}</span></div>`).join('')}</div>`
}
function boardHeading(){
 const all=s.orders.filter(pending)
 return `<div class="boardHeading"><h1>${boardMenu?'메뉴별 제조 현황':'오늘 만들어야 할 음료'}</h1>
 <div class="boardMeta">${s.training?'<strong class="rehearsal">연습 모드</strong>':DEMO?'<strong class="rehearsal">체험판</strong>':''}<span>${config().date} · ${config().period}교시</span><b>남은 주문 ${all.length}건 · ${sumCups(all)}잔</b></div></div>`
}
function board(){
 const all=s.orders.filter(pending),done=s.orders.filter(isDone).reverse()
 const count=stage=>s.orders.filter(o=>o.stage===stage).length
 const stats=[['주문 대기',count('new')],['만드는 중',count('making')],['배달 준비',count('ready')],['배달 중',count('out')]]
 if(count('hold'))stats.push(['미전달',count('hold')])
 stats.push(['픽업 대기',count('pickup')],['전달 완료',done.length])
 return (boardMenu?menuBoard():tiles(stats.map(([k,v])=>[k,v+'건']))+activeBoard(all))+
 btn('fold',`<span>${icon('CircleCheck')} 완료한 주문 ${done.length}건</span><span>${unfold?'접기':'펼치기'} ${icon(unfold?'ChevronUp':'ChevronDown')}</span>`,'secondary fold','aria-expanded="'+unfold+'"')+
 (unfold?(done.length?boardRows(done):empty('아직 완료한 주문이 없어요.')):'')
}
const field=(key,title,value,type='text',more='',cl='')=>`<label class="field ${cl}"><span>${title}</span><input id="${key}" type="${type}" value="${esc(value)}" ${more}></label>`
const numberField=(key,title,value,min=1,max=999)=>field(key,title,value,'number',`min="${min}" max="${max}" step="1" inputmode="numeric" required`)
const selectField=(key,title,value,arr)=>`<label class="field"><span>${title}</span><select id="${key}">${arr.map(([k,n])=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`
const check=(key,title,value)=>`<label class="check"><input id="${key}" type="checkbox" ${value?'checked':''}>${title}</label>`
const adminTabs=[['open','영업 설정'],['products','메뉴·사진'],['places','배달 장소'],['orders','주문 관리'],['practice','연습 모드'],['history','수업 기록'],['security','접근 관리']]
function admin(){
 const open=gate()==='open'
 const content=({open:adminOpen,products:adminMenus,places:adminPlaces,orders:adminOrders,practice:adminPractice,history:adminHistory,security:adminSecurity})[admTab]
 return title('카페 관리',`<span class="status ${open?'':'off'}">${open?'주문 접수 중':gateText_(gate())}</span>`,btn('refresh',icon('RefreshCw')+'새로고침','secondary btnsmall'))+
 (s.warning?'<div class="callout warn">스프레드시트 요약 탭을 확인해 주세요. 원본 주문은 앱에서 확인할 수 있어요.</div>':'')+
 `<nav class="tabs">${adminTabs.map(([k,n])=>btn('adm:'+k,n,'tab '+(admTab===k?'on':''))).join('')}</nav>`+content()
}
function saveBar(label='변경사항 저장'){return `<div class="formbuttons bar">${btn('discard','변경 취소','secondary')}${btn('save',icon('Check')+label,'primary')}</div>`}
function adminOpen(){
 const c=adminDraft
 return `<div class="admincols"><form id="settings" class="stack">
 <div class="card stack"><h3>수업 운영</h3><div class="fields">
  ${eventSettings(c)}
 ${field('date','수업일',c.date,'date','required')+numberField('period','배달·픽업 교시',c.period,1,20)}
 ${selectField('mode','주문 접수 방식',c.mode,[['reserve','예약 주문'],['live','실시간 주문']])}
 ${selectField('service','수령 방법',c.service,[['both','배달 + 픽업'],['delivery','배달만'],['pickup','픽업만']])}
 ${field('start','접수 시작',c.start,'datetime-local','required','datewide')+field('end','접수 마감',c.end,'datetime-local','required','datewide')}
 </div><div class="callout" id="settingTime">한국 시간 기준으로 주문을 받아요. 마감 후에도 접수한 주문을 처리할 수 있어요.</div>
 <div class="fields">${selectField('gate','접수 상태',c.gate,[['open','시간에 맞춰 열기'],['paused','일시 중지'],['closed','주문 마감']])}${selectField('pricing','가격 표시',c.free?'free':'paid',[['free','무료 · 가격 숨김'],['paid','메뉴별 가격 표시']])}</div>
 </div>
 <div class="card stack"><h3>주문 수량 제한</h3><div class="fields limits">
 ${numberField('each','한 번에 최대 (잔)',c.each)+numberField('daily','하루 최대 (잔)',c.daily)+numberField('queue','실시간 제조 대기 (잔)',c.queue)}</div>
 <p class="muted">실시간 주문은 제조 대기 수량이 한도에 이르면 잠시 멈추고, 한도 아래로 줄면 자동으로 다시 열려요.</p>
 <h3>컵 선택</h3><div class="wrap">${check('cup','개인컵 허용',c.cup)+check('disposable','일회용컵 허용',c.disposable)}</div>
 <p class="muted">기본은 다회용컵이에요. 개인컵은 지정한 교시 전에 개별학습반으로 가져오도록 안내해요.</p></div>
 <div class="card stack"><h3>배달 순서</h3>
 ${check('askTime','수령 시점 질문 사용',c.askTime)}
 <p class="muted">예약 배달을 선택하면 교시 중에 받을지, 끝날 무렵에 받을지 물어요.</p>
 ${numberField('trip','한 번에 배달할 수 있는 잔 수',c.trip,1,99)}
 <p class="muted">같은 장소와 수령 시점끼리 배달해요. 한 분의 주문이 이 수량보다 많으면 여러 번 나눠 가도록 표시해요.</p></div>
 <div class="card stack"><h3>주문 화면 상단 안내</h3>
 ${field('headline','제목',c.headline,'text','maxlength="36" required')}
 <label class="field"><span>안내 문구</span><textarea id="message" maxlength="180" rows="4">${esc(c.message)}</textarea></label>
 <div>${btn('restoreBanner','처음 문구로 되돌리기','link')}</div></div>
 ${saveBar('영업 설정 저장')}</form>
 <div class="stack"><section class="card stack"><div><h3>접수 상태 바로 변경</h3><p class="muted">설정한 시간 내에만 주문을 받을 수 있어요.</p></div>
 <div class="between"><b>${config().date}</b><span class="pill">${({open:'시간에 맞춰 열기',paused:'일시 중지',closed:'마감'})[config().gate]}</span></div>
 ${tiles([['주문',s.used.n+' / '+config().daily+'잔'],['제조 남음',s.used.q+'잔']])}
 ${btn('gate:open',icon('Store')+'주문 열기','primary full')}
 <div class="bar">${btn('gate:paused','일시 중지','secondary')+btn('gate:closed','주문 마감','danger')}</div></section>
 <div class="card"><h3>개인컵 안내 미리보기</h3><div id="ownPreview">${ownNotice()}</div></div>
 <div class="card stack"><h3>수업 전 점검</h3><p class="muted">연습 모드를 켜면 실제 주문을 받지 않아요. 연습이 끝나면 모드를 꺼 주세요.</p>${btn('adm:practice','연습 모드 관리','secondary')}</div></div></div>`
}
function adminMenus(){return `<div class="stack"><div class="between wrap"><h2>판매 메뉴</h2>${btn('newMenu',icon('Plus')+'메뉴 추가','secondary btnsmall')}</div><div class="callout">무료 운영 중에는 가격이 표시되지 않아요. 메뉴별 한도를 0으로 두면 하루 최대 수량만 적용해요.</div>
 ${adminDraft.menu.map((m,i)=>`<div class="card menu-edit"><div class="between mb"><h3>${esc(m.name)}</h3>${btn('removeMenu:'+i,icon('Trash2')+'삭제','danger btnsmall')}</div>
 <div class="admincols"><div class="stack"><div class="fields">
 ${field('title'+i,'메뉴 이름',m.name,'text','maxlength="30" required')}
 ${numberField('price'+i,'가격 (원)',m.price,0,999999)+numberField('limit'+i,'메뉴별 한도 (잔)',m.limit,0)}
 </div><div class="wrap">${check('cold'+i,'차게',m.cold)+check('hot'+i,'따뜻하게',m.hot)+check('sold'+i,'품절 처리',m.sold)}</div></div>
 <div class="fields">${['cold','hot'].map(t=>`<div class="upl stack center"><strong>${t==='cold'?'차게':'따뜻하게'}</strong><img alt="" class="thumb" src="${drinkPic(m,t)}"><label class="file secondary btnsmall">사진 변경<input data-index="${i}" data-temp="${t}" type="file" aria-label="${esc(m.name)} ${t==='cold'?'차게':'따뜻하게'} 사진 변경" accept="image/png,image/jpeg,image/webp"></label>${btn('resetPhoto:'+i+':'+t,'기본 사진','link')}</div>`).join('')}</div></div></div>`).join('')}
 ${saveBar('메뉴와 사진 저장')}</div>`}
function adminPlaces(){return `<div class="card stack"><h2>배달받을 장소</h2><p class="muted">기본 장소와 주문 내역에서 모은 장소입니다. 자주 쓰는 장소부터 추천해요. 수정하면 이후 추천 목록에 반영됩니다.</p>
 <div class="fields">${adminDraft.places.map((p,i)=>`<div class="row gap"><input aria-label="장소 ${i+1}" maxlength="40" id="loc${i}" value="${esc(p)}">${ib('delPlace:'+i,'X','장소 삭제')}</div>`).join('')}</div>
 ${btn('newPlace',icon('Plus')+'장소 추가','secondary')+saveBar('장소 저장')}</div>`}
function adminOrders(){
 return `<div class="stack"><div class="between"><h2>${config().date} 주문</h2><div class="actions">${adjustButton()}<span>${s.training?'연습':s.used.n+'잔'}</span></div></div>${staffTools()}
 ${s.orders.length?[...plan().make,...plan().delivery,...listAt('pick'),...s.orders.filter(o=>!pending(o))].map(o=>`<section class="card stack"><div class="between wrap"><h3>${no(o)}번 · ${esc(o.name)} · ${esc(o.place||'픽업')} ${timeBadge(o)}</h3>${pill(o)}</div>${itemList(o,false)}<div class="wrap"><span class="muted grow">${stamp(o.times.new)} 접수</span>
 ${o.stage!=='new'?btn('undo:'+o.id+':'+o.rev,icon('Undo2')+'한 단계 되돌리기','secondary btnsmall'):''}
 ${pending(o)?btn('cancel:'+o.id+':'+o.rev,'주문 취소','danger btnsmall'):''}</div></section>`).join(''):empty('받은 주문이 없어요.')}</div>`
}
function adminPractice(){
 const c=config()
 return `<div class="narrow stack"><div class="card stack"><h2>연습 모드</h2><p>실제 주문은 그대로 보관되고, 교직원 주문 접수는 잠시 멈춰요. 연습 주문은 수업 기록과 장소 추천에 들어가지 않아요.</p>
 ${btn('training',s.training?'연습 마치고 실제 주문으로 돌아가기':'연습 모드 켜기',s.training?'danger':'primary')}</div>
 ${s.training?`<div class="card stack"><h3>연습 주문 추가</h3><div class="fields">
 ${selectField('sampleMenu','메뉴','random',[['random','무작위'],...c.menu.map(m=>[m.id,m.name])])}
 ${selectField('sampleTemp','온도','random',[['random','무작위'],['hot','따뜻하게'],['cold','차게']])}
 ${selectField('sampleMethod','수령 방법','random',[['random','무작위'],...['delivery','pickup'].filter(x=>c.service==='both'||c.service===x).map(x=>[x,x==='delivery'?'배달':'픽업'])])}
 ${numberField('sampleQty','잔 수',1,1,c.each)}
 ${selectField('samplePlace','배달 장소','random',[['random','무작위'],...c.places.map((x,i)=>[i,x])])}
 ${asks_(c,'delivery')?selectField('sampleSlot','예약 배달 시점','random',[['random','무작위'],['now',c.period+'교시 중'],['later',c.period+'교시 끝날 무렵']]):''}</div>
 ${!s.orders.length&&asks_(c,'delivery')&&c.service!=='pickup'?`<div class="callout"><b>같은 교무실로 배달하는 연습</b><p class="sp mb">1학년실 B·C, 2학년실 E가 먼저 받고 A와 D는 끝날 무렵에 받아요.</p>${btn('roomPractice','1·2학년실 예시 5건 넣기','secondary full')}</div>`:''}
 ${btn('sample','연습 주문 1건 추가','primary')+btn('random','무작위 주문 3건 추가','secondary')}
 <div class="between wrap"><b>등록한 주문 ${s.orders.length}건</b>${btn('clear','연습 기록 초기화','danger btnsmall')}</div>${btn('role:student','학생 태블릿 열기','secondary')}</div>`:''}
 ${DEMO?`<div class="card stack"><h3>체험판 초기화</h3><p class="muted">이 기기에 저장한 설정과 주문을 샘플 상태로 되돌립니다.</p>${btn('resetDemo','처음 상태로 되돌리기','secondary')}</div>`:''}</div>`
}
function secs(n){return n===null?'—':(n>=60?Math.floor(n/60)+'분 ':'')+n%60+'초'}
function adminHistory(){
 const h=s.history.find(o=>o.date===recDate)||s.history.find(o=>o.date===config().date)||s.history[0]
 if(!h)return empty('아직 수업 기록이 없어요.','영업 설정을 저장하면 날짜별 기록이 생겨요.')
 recDate=h.date
 return `<div class="stack"><div class="between wrap"><h2>수업 활동 기록</h2><div class="row">${selectField('historyDate','수업일',h.date,s.history.map(o=>[o.date,o.date]))}${btn('csv',icon('Download')+'CSV','secondary btnsmall')}</div></div>
 <p class="muted">${esc(h.from.replace('T',' '))} ~ ${esc(h.to.replace('T',' '))} 접수 설정 · ${h.period||'-'}교시 · 실제 주문만 집계</p>
 ${tiles([['주문',h.count+'건'],['제조',h.made+' / '+h.n+'잔'],['배달 완료',h.del+'건'],['픽업 완료',h.pick+'건'],['미완료',h.left+'건']])}
 <div class="admincols"><div class="card stack"><div class="between"><h3>메뉴별 수량</h3><small>제조 / 주문</small></div>
 ${Object.entries(h.breakdown).map(([k,v])=>`<div class="between"><span>${esc(k)}</span><b>${v.made} / ${v.total}잔</b></div>`).join('')||'<small>주문이 없습니다.</small>'}
 <div class="line"></div><b>다회용컵 ${h.shared}잔 · 개인컵 ${h.own}잔 · 일회용컵 ${h.single}잔</b><p>평균 제조 시간 ${secs(h.makeSecs)}<br>평균 배달 시간 ${secs(h.deliverSecs)}</p>
  <small>사후 완료 ${h.after||0}건 · 사후 정리와 시작 시각이 없는 제조 건은 평균 시간에서 제외해요.</small></div>
 <div class="card stack"><h3>교사 관찰 기록</h3>${field('people','참여 학생 (선택)',h.people,'text','maxlength="100" placeholder="인원 또는 별칭"')}
 <label class="field"><span>수업 메모</span><textarea id="memo" rows="5" maxlength="800" placeholder="예) 주문표를 보고 스스로 컵을 준비함.">${esc(h.memo)}</textarea></label>${btn('notes','기록 저장','primary')}</div></div></div>`
}
function adminSecurity(){return `<div class="${PAGES?'screenAccess':'narrow stack'}">${PAGES?schoolAccess():''}<div class="card stack"><h2>화면별 입장 코드</h2><p>교직원은 로그인 없이 주문할 수 있어요. 수업용 화면은 각각 다른 코드를 사용합니다.</p>
 ${DEMO?'<div class="callout">체험판은 모든 화면을 바로 확인할 수 있어요. Google 설치본에서는 설치할 때 입장 코드가 생성되고, 이곳에서 변경할 수 있습니다.</div>':`<p class="muted">변경할 코드만 입력하세요. 영문 또는 숫자 8~32자입니다. ‘외동_시작’ 시트에도 반영돼요.</p>${['student','board','admin'].map(k=>field(k+'Code',roleMap[k][1],'','password','autocomplete="new-password" maxlength="32"')).join('')}${btn('codes','입장 코드 변경','primary')}`}
 </div>${DEMO?installSection():''}</div>`}
function installSection(){
 return `<div class="card stack"><h2>학교 기기 연결하기</h2>
 <p>이 화면은 체험판이에요. 실제 주문은 교사용 구글 스프레드시트에 웹 앱을 설치하면 여러 기기에서 함께 볼 수 있어요.</p>
 <ol class="stack" style="padding-left:22px;margin:0">
 <li>새 비공개 스프레드시트에서 <b>확장 프로그램 › Apps Script</b>를 열어요.</li>
 <li>아래 코드 전체를 복사해 기본 코드를 교체하고 저장해요.</li>
 <li><b>setupCafe</b>를 한 번 실행하고 권한을 확인해요. 스프레드시트의 <b>외동_시작</b>에 입장 코드 3개가 생겨요.</li>
 <li><b>배포 › 새 배포 › 웹 앱</b>에서 실행 사용자는 본인으로, 접근 권한은 로그인이 필요 없는 모든 사용자로 설정해요. 학교 정책에 따라 선택지가 다를 수 있어요.</li>
 <li>배포 주소 끝이 <b>/exec</b>인 웹 앱에 들어가 교사 관리에서 시간과 수량을 설정한 뒤 주문을 열어요. 주문 주소는 교직원에게만 알려 주세요.</li>
 </ol>
 ${location.protocol.startsWith('http')?btn('copycode',icon('ClipboardCheck')+'설치 코드 전체 복사','primary'):''}
 <a href="https://github.com/jhst819/oedong_cafe/blob/main/Code.gs" rel="noopener" target="_blank">GitHub에서 설치 코드 열기</a>
 <a href="https://github.com/jhst819/oedong_cafe#readme" target="_blank" rel="noopener">자세한 설치 및 수업 안내</a>
 </div>`
}
function collectSettings(){
 let a=adminDraft, val=k=>$('#'+k).value, int=k=>$('#'+k).valueAsNumber, on=k=>$('#'+k).checked
 if(admTab==='open'){
  for(let k of ['gate','mode','service','start','end','date'])a[k]=val(k)
  if($('#sessionMode')){a.festival=val('sessionMode')==='event';a.autoAccept=on('autoAccept')}
  for(let k of ['period','each','daily','queue'])a[k]=int(k)
  a.headline=val('headline');a.message=val('message');a.askTime=on('askTime');a.trip=int('trip')
  a.cup=on('cup');a.disposable=on('disposable');a.free=val('pricing')==='free'
 }else if(admTab==='products'){
  a.menu.forEach((m,i)=>Object.assign(m,{name:val('title'+i),price:int('price'+i),limit:int('limit'+i),hot:on('hot'+i),cold:on('cold'+i),sold:on('sold'+i)}))
 }else if(admTab==='places')a.places=a.places.map((_,i)=>val('loc'+i)).filter(s=>s.trim())
}
async function photoUpload(input){
 const f=input.files[0];if(!f)return
 const m=adminDraft.menu[+input.dataset.index],k=input.dataset.temp
 try{
   ok_(f.size<16000000,'16MB보다 작은 이미지를 골라 주세요.')
   const im=await createImageBitmap(f),canvas=document.createElement('canvas')
   let w=480,src=''
   do{
    const ratio=Math.min(w/Math.max(im.width,im.height),1)
    canvas.width=Math.max(1,Math.round(im.width*ratio));canvas.height=Math.max(1,Math.round(im.height*ratio))
    canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height)
    src=canvas.toDataURL('image/webp',.84);w-=60
   }while(src.length>159000&&w>=120)
   im.close();ok_(src.length<160000,'용량이 작은 이미지를 선택해 주세요.')
   if(input.isConnected){m.pics[k]=src;input.closest('.upl').querySelector('img').src=src;dirty=true;toast('사진을 불러왔어요. 아래에서 저장해 주세요.')}
 }catch(e){toast('사진을 불러올 수 없어요. PNG 또는 JPG로 다시 선택해 주세요.')}
}
function downloadRecords(){
 const headers=['수업일','접수 시작 설정','접수 마감 설정','제공 교시','주문 건','주문 잔','제조 잔','배달 완료 건','픽업 완료 건','미완료 건','다회용컵','개인컵','일회용컵','제조 평균(초)','배달 평균(초)','메뉴별 제조/주문','참여','메모']
 const a=[headers,...s.history.map(h=>[h.date,h.from,h.to,h.period,h.count,h.n,h.made,h.del,h.pick,h.left,h.shared,h.own,h.single,h.makeSecs,h.deliverSecs,Object.keys(h.breakdown).map(k=>k+' '+h.breakdown[k].made+'/'+h.breakdown[k].total).join(' · '),h.people,h.memo])]
 const csv=a.map(row=>row.map(v=>'"'+String(v??'').replace(/^[\s=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}));link.download='외동카페_수업기록.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
