/* 외동 카페 | GitHub 연결판 2.0
   기존 설치는 저장 후 배포 관리에서 기존 웹 앱을 새 버전으로 업데이트합니다.
   새 빈 스프레드시트에 처음 설치할 때에만 setupCafe를 한 번 실행합니다. */
function setupCafe(){
 const book=SpreadsheetApp.getActiveSpreadsheet()
 if(!book)throw Error('새 구글 스프레드시트의 확장 프로그램에서 Apps Script를 열고 실행해 주세요.')
 const lock=LockService.getScriptLock();lock.waitLock(20000)
 try{
  const prop=PropertiesService.getScriptProperties()
  if(prop.getProperty('book'))return
  const names=['외동_시작','외동_주문','외동_활동','외동_데이터']
  if(names.some(n=>book.getSheetByName(n)))throw Error('빈 스프레드시트에 설치해 주세요.')
  const codes={student:pin_(),board:pin_(),admin:pin_()}
  const tabs=names.map(n=>book.insertSheet(n))
  let start=tabs[0]
  start.getRange(1,1,7,2).setValues([['외동 카페','교사용 · 이 파일은 비공개로 보관하세요.'],['학생 태블릿',codes.student],['교실 전자칠판',codes.board],['교사 관리',codes.admin],['교직원 주문','웹 앱의 /exec 주소만 교직원에게 공유하세요.'],['처음 열 때','교사 관리에서 날짜, 마감, 배달 교시를 확인한 뒤 주문을 여세요.'],['데이터','설정과 주문은 앱 안에서 수정하세요. 비밀번호 변경도 관리자 화면에서 할 수 있습니다.']])
  start.setColumnWidth(1,165).setColumnWidth(2,680)
  start.getRange('B2:B4').setFontSize(16).setFontWeight('bold')
  tabs[1].appendRow(['수업일','번호','주문자','수령','장소','메뉴 · 온도 · 컵 · 수량 · 요청','상태','주문 시각','제조 시작','제조 완료','배달 출발','전달 완료','금액(원)','처리 키','수령 시점'])
  tabs[2].appendRow(['수업일','접수 시작 설정','마감 설정','제공 교시','주문 건','주문 잔','제조 잔','배달 완료 건','픽업 완료 건','미완료 건','다회용컵','개인컵','일회용컵','평균 제조(초)','평균 배달(초)','참여자','활동 메모','메뉴별 제조 / 주문'])
  tabs[1].setColumnWidth(6,430).hideColumns(14)
  tabs[2].setColumnWidth(17,340).setColumnWidth(18,440)
  tabs.slice(0,3).forEach(t=>{t.setFrozenRows(1);t.getRange(1,1,1,t.getLastColumn()).setBackground('#472e24').setFontColor('#fffaf3').setFontWeight('bold');t.setRowHeight(1,36)})
  tabs[3].hideSheet();book.setActiveSheet(start)
  const model=first_(Date.now(),false)
  writeData_(book,model)
  prop.setProperties({book:book.getId(),version:String(model.ver),codes:JSON.stringify(codes)})
 }finally{lock.releaseLock()}
}
function pin_(){return 'K'+Utilities.getUuid().replace(/-/g,'').slice(0,9).toUpperCase()}
function doGet(e){
 const view=String((e&&e.parameter&&e.parameter.view)||'order')
 const safe=['student','admin','board'].includes(view)?view:'order'
 return HtmlService.createHtmlOutput(clientHtml_().replace('__INITIAL_VIEW__',safe)).setTitle('외동 카페').addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover')
}
// The Pages client posts plain text so a browser can follow the ContentService
// redirect without a preflight. Authority is always checked in rpc().
function doPost(e){
 const reply=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)
 const fail=(message,recheck)=>reply({api:'oedong.1',error:message,recheck:!!recheck})
 let r
 try{
   const p=e&&e.postData
   if(!p||!/^text\/plain(?:;|$)/i.test(p.type||'')||typeof p.contents!=='string'||p.contents.length>3000000)
     return fail('요청을 확인할 수 없어요.')
   const input=JSON.parse(p.contents)
   if(!input||input.api!=='oedong.1'||!input.request)return fail('페이지를 새로 열어 주세요.')
   r=input.request
   const allowed={order:['sync','order'],board:['sync','login'],student:['sync','login','advance','miss','reorder','batch'],
    admin:['sync','login','advance','miss','undo','cancel','reorder','training','practice','clear','roomPractice','notes','settings','codes','batch']}
   if(!['order','board','student','admin'].includes(r.role)||!allowed[r.role].includes(r.action))
     return fail('이 화면에서는 할 수 없는 작업이에요.')
   if(!validGuest_(r.guest)||!r.data||typeof r.data!=='object'||Array.isArray(r.data)||
      (r.action==='order'&&r.guest!==r.data.guest))return fail('화면을 다시 열어 주세요.')
   if(r.role==='order')r.token=''
 }catch(err){return fail('요청을 읽을 수 없어요.')}
 try{
   return reply({api:'oedong.1',result:rpc(r)})
 }catch(err){
   return err.cafe?fail(err.message):fail('저장소의 응답을 확인할 수 없어요. 잠시 후 다시 확인해 주세요.',true)
 }
}
function readData_(book){
 const sh=book.getSheetByName('외동_데이터')
 const rows=sh.getRange(1,1,sh.getLastRow(),1).getValues()
 const data=rows.slice(1,Number(rows[0][0])+1).map(t=>String(t[0]).slice(1)).join('')
 return JSON.parse(data)
}
function writeData_(book,d){
 const sh=book.getSheetByName('외동_데이터'),s=JSON.stringify(d),rows=[]
 for(let i=0;i<s.length;){let j=Math.min(i+30000,s.length);if(/[\ud800-\udbff]/.test(s.charAt(j-1)))j--;rows.push(['#'+s.slice(i,j)]);i=j}
 rows.unshift([rows.length])
 if(rows.length>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),rows.length-sh.getMaxRows())
 const prev=sh.getLastRow();sh.getRange(1,1,rows.length,1).setValues(rows)
 if(prev>rows.length)sh.getRange(rows.length+1,1,prev-rows.length,1).clearContent()
 SpreadsheetApp.flush()
}
function rawCell_(s){return typeof s==='string'&&/^[\s=+\-@]/.test(s)?"'"+s:s}
function upsert_(sheet,column,key,row){
 let last=sheet.getLastRow(),target=last+1
 if(last>1){const match=sheet.getRange(2,column,last-1,1).createTextFinder(key).matchEntireCell(true).findNext();if(match)target=match.getRow()}
 if(target>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),100)
 sheet.getRange(target,1,1,row.length).setNumberFormat('@').setValues([row.map(rawCell_)])
}
function logOrders_(sheet,date,orders,resetNotes){
 if(sheet.getLastColumn()<15)sheet.getRange(1,15,1,1).setValues([['수령 시점']])
 const last=sheet.getLastRow(),positions=new Map()
 if(last>1)sheet.getRange(2,14,last-1,1).getValues().forEach(([key],i)=>positions.set(key,i+2))
 let end=last
 const records=orders.map(o=>{
   const t=o.times,h=n=>n?iso_(n).replace('T',' '):''
   const detail=o.items.map(x=>[x.name,x.temp==='hot'?'따뜻하게':'차게',({own:'개인컵',shared:'다회용컵',single:'일회용컵'})[x.cup],x.qty+'잔',x.note].filter(Boolean).join(' / ')).join('\n')
   const status=t.after?'사후 완료':({new:'접수',making:'제조 중',ready:'배달 준비',pickup:'픽업 대기',out:'배달 중',hold:'미전달',done:'전달 완료',cancel:'취소'})[o.stage]
   const row=[date,o.no,o.name,o.method==='pickup'?'픽업':'배달',o.place,detail,status,h(t.new),h(t.making),h(t.ready||t.pickup),h(t.out),t.after?'사후 정리':h(t.done),o.items.reduce((a,b)=>a+b.price*b.qty,0),o.id,o.slot?o.period+'교시 '+(o.slot==='now'?'중':'끝날 무렵'):'']
   return {at:positions.get(o.id)||++end,row:row.map(rawCell_),note:t.after?h(t.after)+' (한국 시간) 교사 확인 후 사후 정리. 실제 전달 시각 미기록.':''}
 }).sort((a,b)=>a.at-b.at)
 const max=sheet.getMaxRows()
 if(end>max)sheet.insertRowsAfter(max,end-max)
 // Write adjacent tickets in one operation without overwriting unselected rows.
 for(let i=0;i<records.length;){
  let j=i+1
  while(j<records.length&&records[j].at===records[j-1].at+1)j++
  const part=records.slice(i,j)
  sheet.getRange(part[0].at,1,part.length,15).setNumberFormat('@').setValues(part.map(x=>x.row))
  if(resetNotes||part.some(x=>x.note)){
   const range=sheet.getRange(part[0].at,12,part.length,1)
   if(range.setNotes)range.setNotes(part.map(x=>[x.note]))
  }
  i=j
 }
}
function logDay_(book,d,r,changed){
 const p=r.data||{},date=r.action==='notes'?p.date:d.c.date,day=d.days[date]
 if(!day||['practice','roomPractice','clear','training','reorder'].includes(r.action)||(d.training&&(p.id||changed)))return
 const ids=new Set(changed||(p.id?[p.id]:[])),orders=day.orders.filter(x=>ids.has(x.id))
 if(orders.length)logOrders_(book.getSheetByName('외동_주문'),date,orders,r.action==='undo'||(r.action==='batch'&&p.ops.some(op=>op.kind==='undoAfter')))
 let m=summarize_(day)
 upsert_(book.getSheetByName('외동_활동'),1,date,[date,day.from||'',day.to||'',day.period||'',m.count,m.n,m.made,m.del,m.pick,m.left,m.shared,m.own,m.single,m.makeSecs==null?'':m.makeSecs,m.deliverSecs==null?'':m.deliverSecs,m.people,m.memo,Object.keys(m.breakdown).map(k=>k+' '+m.breakdown[k].made+'/'+m.breakdown[k].total).join('\n')])
}
function rpc(r){
 const prop=PropertiesService.getScriptProperties(),cache=CacheService.getScriptCache(),now=Date.now(),role=String(r.role||'order')
 ok_(prop.getProperty('book'),'스프레드시트에서 setupCafe를 먼저 실행해 주세요.')
 ok_(['order','admin','student','board'].includes(role),'화면을 다시 열어 주세요.')
 const codes=JSON.parse(prop.getProperty('codes'))
 let token=String(r.token||'')
 if(role!=='order'){
  if(r.action==='login'){
   const key='wait:'+role,tries=Number(cache.get(key)||0)
   ok_(tries<8,'잠시 기다린 후 다시 시도해 주세요.')
   if(codes[role]!==String((r.data||{}).code||'').trim()){cache.put(key,String(tries+1),60);ok_(false,'입장 코드를 확인해 주세요.')}
   cache.remove(key)
   token=Utilities.getUuid().replace(/-/g,'')
   cache.put('session:'+token,role+'|'+codes[role],21600)
  }
  ok_(validGuest_(token)&&cache.get('session:'+token)===role+'|'+codes[role],'입장 코드가 필요해요.')
 }
 const polling=r.action==='sync'||r.action==='login'
 if(polling&&r.action!=='login'&&String(r.ver)===prop.getProperty('version'))return {same:true,now:now}
 const lock=LockService.getScriptLock()
 if(!polling)lock.waitLock(20000)
 try{
  const book=SpreadsheetApp.openById(prop.getProperty('book'))
  if(r.action==='codes'){
   ok_(role==='admin','관리자만 변경할 수 있어요.')
   const fresh=JSON.parse(prop.getProperty('codes'))
   for(const k of ['student','board','admin'])if(r.data[k]){
     let code=String(r.data[k]).trim()
     ok_(/^[A-Za-z0-9]{8,32}$/.test(code),'영문과 숫자 8~32자리로 입력해 주세요.');fresh[k]=code
   }
   ok_(new Set(Object.values(fresh)).size===3,'화면마다 다른 코드를 사용해 주세요.')
   book.getSheetByName('외동_시작').getRange('B2:B4').setNumberFormat('@').setValues([[fresh.student],[fresh.board],[fresh.admin]])
   prop.setProperty('codes',JSON.stringify(fresh));cache.put('session:'+token,role+'|'+fresh.admin,21600)
  }
  const d=readData_(book)
  if(!polling&&r.action!=='codes'){
   const changed=change_(d,r,role,Date.now())
   if(!changed||changed.length){
    writeData_(book,d);prop.setProperty('version',String(d.ver))
    try{logDay_(book,d,r,changed);SpreadsheetApp.flush()}catch(err){console.warn('요약 시트 업데이트 실패',err.message);prop.setProperty('warn','1')}
   }
  }
  const res=snapshot_(d,r,role,Date.now());res.token=token
  if(role==='admin')res.warning=prop.getProperty('warn')==='1'
  return res
 }finally{if(!polling)lock.releaseLock()}
}
