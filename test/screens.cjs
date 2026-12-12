const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const init=require('./rules.cjs'),fs=require('node:fs'),path=require('node:path'),http=require('node:http')
;(async()=>{
 const {ctx,call,codes}=init()
 const server=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://localhost/')
   if(u.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
   if(u.pathname==='/rpc'){
     let buf='';req.on('data',c=>buf+=c);req.on('end',()=>{res.setHeader('Content-Type','application/json')
      try{res.end(JSON.stringify({result:call(JSON.parse(buf))}))}catch(e){res.end(JSON.stringify({err:e.message}))}});return
   }
   res.setHeader('Content-Type','text/html; charset=UTF-8')
   res.end(u.pathname==='/demo'?fs.readFileSync(path.join(__dirname,'..','index.html')):ctx.doGet({parameter:{view:u.searchParams.get('view')}}))
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const home='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({channel:process.env.PW_BROWSER||'chrome',headless:true})
 const errors=[]
 const btn=(page,key)=>page.locator('[data-act="'+key+'"]').first()
 const click=async(p,k)=>{await btn(p,k).click()}
 const see=(p,t)=>p.getByText(t,{exact:false}).first().waitFor({state:'visible'})
 const hide=(p,t)=>p.getByText(t,{exact:false}).first().waitFor({state:'hidden'})
 const screen=async(role,w,h=820)=>{
   const p=await browser.newPage({viewport:{width:w,height:h},locale:'ko-KR'})
   p.setDefaultTimeout(8000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{
    window.google={script:{run:{withSuccessHandler(success){
      return {withFailureHandler(failure){return {rpc:async r=>{
       const v=await fetch('/rpc',{method:'POST',body:JSON.stringify(r)}).then(x=>x.json())
       if(v.err)failure(new Error(v.err));else success(v.result)
      }}}}
    }}}}
   })
   await p.goto(home+(role==='demo'?'/demo':'/?view='+role))
   if(!['order','demo'].includes(role)){
    await p.fill('#pin',codes()[role]);await p.click('#login button')
   }
   await p.waitForSelector(role==='demo'?'.products':'main.'+(role==='board'?'boards':role))
   return p
 }
 const checkWidth=async p=>{const wide=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert(!wide,'horizontal overflow at '+p.viewportSize().width)}
 try{
   let teacher=await screen('admin',1050),student=await screen('student',970),board=await screen('board',1366),order=await screen('order',390)
   await see(order,'주문 접수가 마감')
   await teacher.fill('#headline','함께 만드는 카페');await click(teacher,'restoreBanner')
   assert.equal(await teacher.inputValue('#headline'),'한 잔의 쉬는 시간')
   await teacher.fill('#trip','2');await teacher.fill('#period','5');await teacher.fill('#daily','10')
   await click(teacher,'gate:open');await see(teacher,'주문 접수 중')
   assert.equal(await teacher.inputValue('#trip'),'2')
   await order.reload();await see(order,'5교시 배달')
   await see(order,'한 잔의 쉬는 시간');await see(order,'잘 마셨어!')
   assert.doesNotMatch(await order.locator('.products').innerText(),/Americano|Latte|Vanilla/i)
   await click(order,'drink:ame')
   assert.doesNotMatch(await order.locator('#panel').innerText(),/최대|한도|Americano/i)
   for(let n=0;n<3;n++)await click(order,'plus:new')
   await see(order,'주문 가능한 수량을 초과했습니다.')
   assert.equal(await order.locator('.stepper b').innerText(),'3')
   await click(order,'minus:new');await click(order,'minus:new')
   await click(order,'cup:own');await see(order,'5교시 전에 개별학습반')
   await order.locator('#request').focus()
   assert.equal(await order.locator('#request').evaluate(el=>getComputedStyle(el,'::placeholder').color),'rgba(0, 0, 0, 0)')
   await order.fill('#request','얼음은 빼고 주세요.');await click(order,'add')
   await order.getByText('더 담기',{exact:true}).click();await click(order,'filter:hot');await click(order,'drink:van');await click(order,'add')
   await see(order,'5교시 끝날 무렵에 받을게요')
   await click(order,'submit');await see(order,'음료를 받을 시간을 선택해 주세요.')
   await click(order,'plus:0');await click(order,'plus:1');await see(order,'주문 가능한 수량을 초과했습니다.')
   assert.deepEqual(await order.locator('.stepper b').allInnerTexts(),['2','1'])
   await click(order,'minus:0')
   await click(order,'slot:now');await order.fill('#who','가상고객');await order.fill('#place','미술준비실');await click(order,'submit')
   await see(order,'주문을 받았어요');await click(order,'close');await see(order,'미술준비실')
   await click(board,'refresh');await see(board,'가상고객');await see(board,'얼음은 빼고');await see(board,'미술준비실')
   await click(student,'refresh');await see(student,'가상고객')
   const step=async txt=>{await student.getByRole('button',{name:txt,exact:true}).click()}
   await step('주문 확인');await step('만들기 완료');await see(student,'배달 준비')
   await step('배달 출발');await step('선생님이 자리에 안 계세요');await step('다시 배달 출발');await step('배달 완료')
   await see(student,'확인할 주문이 없어요')
   await click(board,'refresh');await see(board,'완료한 주문 1건');await hide(board,'가상고객')
   await click(board,'fold');await see(board,'가상고객');await click(board,'fold');await hide(board,'가상고객')
   await click(order,'home');await click(order,'drink:lat');await click(order,'add')
   await order.fill('#place','미술');await see(order,'미술준비실')
   await click(order,'method:pickup');assert.equal(await order.locator('#timing').count(),0);assert.equal(await order.locator('#place').count(),0)
   await order.fill('#who','픽업연습');await click(order,'submit');await see(order,'주문을 받았어요')
   await click(student,'refresh');await see(student,'픽업연습')
   await step('주문 확인');await step('만들기 완료');await step('전달 완료')
   await click(teacher,'refresh');await click(teacher,'adm:history');await see(teacher,'개인컵 1잔')
   await teacher.fill('#people','2명');await teacher.fill('#memo','수업 연습 확인');await click(teacher,'notes');await see(teacher,'기록을 저장했어요')
   await click(teacher,'adm:practice');await click(teacher,'training');await see(teacher,'연습 주문 추가')
   await click(teacher,'roomPractice');await see(teacher,'등록한 주문 5건')
   async function expectQueue(numbers){
    await student.waitForFunction(order=>Array.from(document.querySelectorAll('.workQueue .ticket'),card=>card.dataset.number).join(',')===order,numbers)
   }
   const normal='002,003,005,001,004'
   await click(student,'refresh');await expectQueue(normal)
   assert.equal(await student.locator('[data-grip]').count(),0)
   await click(student,'adjust')
   const grip=async n=>student.locator('[data-grip="'+n+'"]').boundingBox()
   const g0=await grip(0),g1=await grip(1)
   await student.mouse.move(g0.x+12,g0.y+15);await student.mouse.down()
   await student.mouse.move(g1.x+12,g1.y+g1.height/2,{steps:8});await student.mouse.up()
   assert.match(await student.locator('.sortRow').first().innerText(),/C/)
   await click(student,'raise:1');assert.match(await student.locator('.sortRow').first().innerText(),/B/)
   await click(student,'lower:0');await click(student,'saveQueue');await expectQueue('003,002,005,001,004')
   await click(board,'refresh');await see(board,'주문 003')
   await board.waitForFunction(()=>document.querySelector('.tableRow:not(.thead)>span').textContent==='C')
   await click(teacher,'refresh');await click(teacher,'adm:orders');await click(teacher,'adjust')
   await click(teacher,'restoreQueue');await click(teacher,'saveQueue');await see(teacher,'자동 정렬로 돌아왔어요.')
   await click(student,'refresh');await expectQueue(normal)
   const tapTicket=async(n,label)=>student.locator('[data-number="'+n+'"]').getByRole('button',{name:label,exact:true}).click()
   await tapTicket('002','주문 확인');await see(student,'만들기 완료')
   await click(student,'adjust');assert.equal(await student.locator('.sortRow').count(),4);await click(student,'close')
   await tapTicket('002','만들기 완료');await expectQueue('003,005,001,004')
   await click(board,'refresh');await see(board,'1/2잔')
   assert.equal(await board.locator('.tripCard .batchOrder').count(),1)
   await click(student,'work:delivery');await see(student,'같이 갈 음료 1잔을 기다려요.')
   await student.getByRole('button',{name:'다음 음료 확인',exact:true}).click();await expectQueue('003,005,001,004')
   await tapTicket('003','주문 확인');await tapTicket('003','만들기 완료')
   await student.locator('[data-number="003"] .readyBtn').waitFor()
   assert.equal(await student.locator('.ticket').count(),2)
   assert.equal(await student.locator('.tripCard').count(),0)
   await click(board,'refresh');await see(board,'2/2잔')
   assert.equal(await board.locator('.tripCard').count(),1)
   assert.deepEqual(await board.locator('.tripCard .batchOrder b:first-of-type').allInnerTexts().then(names=>names.filter(n=>n.endsWith(' 선생님'))),['B 선생님','C 선생님'])
   await tapTicket('002','배달 출발');await tapTicket('003','배달 출발')
   await tapTicket('002','배달 완료');await tapTicket('003','배달 완료')
   await expectQueue('005,001,004')
   await click(board,'refresh');await see(board,'완료한 주문 2건')
   assert.equal(await board.locator('.tripCard').count(),0)
   await click(teacher,'adm:practice');await click(teacher,'clear');await click(teacher,'clear:ok');await see(teacher,'등록한 주문 0건')
   await click(teacher,'random');await see(teacher,'등록한 주문 3건')
   await click(teacher,'training');await see(teacher,'실제 주문으로 돌아왔어요')
   await click(teacher,'adm:products')
   await teacher.fill('#price0','1200');await teacher.locator('input[type=file]').first().setInputFiles({name:'test.webp',mimeType:'image/webp',buffer:Buffer.from(require('../src/assets.json').latcold.split(',')[1],'base64')})
   await see(teacher,'사진을 불러왔어요');await click(teacher,'save');await see(teacher,'설정을 저장했어요')
   await click(teacher,'adm:open');await teacher.selectOption('#pricing','paid');await teacher.selectOption('#mode','live');await teacher.selectOption('#service','pickup')
   await teacher.fill('#queue','1');await click(teacher,'save');await see(teacher,'설정을 저장했어요')
   await order.reload();await see(order,'1,200원')
   await click(order,'drink:ame');await click(order,'add')
   assert.equal(await order.locator('#place').count(),0)
   await order.fill('#who','다른고객');await click(order,'submit');await see(order,'주문을 받았어요');await click(order,'close');await click(order,'home');await see(order,'지금 주문이 어려워요.')
   const p=await screen('demo',320,700)
   for(let w of [320,375,390,460,540,720,768,820,1024,1366]){
     await p.setViewportSize({width:w,height:780});await checkWidth(p)
   }
   await p.setViewportSize({width:375,height:812})
   await click(p,'roles');await click(p,'role:admin');await see(p,'수업 운영')
   for(let k of ['open','products','places','orders','practice','history','security']){
     await click(p,'adm:'+k);await checkWidth(p)
   }
   for(let pg of [teacher,board,student,order])await checkWidth(pg)
   assert.deepEqual(errors,[])
   console.log('PASS: drag & arrow reorder, reset, sample, partial & ready trips, slot, limits, full four-screen delivery and pickup, note, tumbler, board, autocomplete, fold, training, price, photo upload, live limit, 10 viewport widths')
 }finally{
    if(errors.length)console.error(errors)
    server.closeAllConnections();server.close();await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
