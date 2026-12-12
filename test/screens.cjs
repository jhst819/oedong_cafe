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
   await teacher.fill('#period','5');await teacher.fill('#daily','10')
   await click(teacher,'gate:open');await see(teacher,'주문 접수 중')
   await order.reload();await see(order,'5교시 배달')
   await click(order,'drink:ame');await click(order,'cup:own');await see(order,'5교시 전에 개별학습반')
   await order.locator('#request').focus()
   assert.equal(await order.locator('#request').evaluate(el=>getComputedStyle(el,'::placeholder').color),'rgba(0, 0, 0, 0)')
   await order.fill('#request','얼음은 빼고 주세요.');await click(order,'add')
   await order.getByText('더 담기',{exact:true}).click();await click(order,'filter:hot');await click(order,'drink:van');await click(order,'add')
   await order.fill('#who','가상고객');await order.fill('#place','미술준비실');await click(order,'submit')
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
   await click(order,'method:pickup');assert.equal(await order.locator('#place').count(),0)
   await order.fill('#who','픽업연습');await click(order,'submit');await see(order,'주문을 받았어요')
   await click(student,'refresh');await see(student,'픽업연습')
   await step('주문 확인');await step('만들기 완료');await step('전달 완료')
   await click(teacher,'refresh');await click(teacher,'adm:history');await see(teacher,'개인컵 1잔')
   await teacher.fill('#people','2명');await teacher.fill('#memo','수업 연습 확인');await click(teacher,'notes');await see(teacher,'기록을 저장했어요')
   await click(teacher,'adm:practice');await click(teacher,'training');await see(teacher,'연습 주문 추가')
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
   console.log('PASS: full four-screen delivery and pickup, note, tumbler, board, autocomplete, fold, training, price, photo upload, live limit, 10 viewport widths')
 }finally{
    if(errors.length)console.error(errors)
    server.closeAllConnections();server.close();await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
