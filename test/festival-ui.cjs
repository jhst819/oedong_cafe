// Synthetic Apps Script, including a lost reply and a slow connection.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
const http=require('node:http'),path=require('node:path')
const {call,codes,ctx}=require('./rules.cjs')()
const uid=()=>randomUUID().replaceAll('-','')
const token=call({role:'admin',action:'login',data:{code:codes().admin}}).token
const snapshot=()=>call({role:'admin',action:'sync',token})
const initial=snapshot()
call({role:'admin',action:'settings',token,data:{cv:initial.cv,c:{...initial.c,daily:80,queue:60,mode:'live',service:'pickup',gate:'open'}}})
const add=()=>{const s=snapshot(),g=uid(),n=s.orders.length+1
 call({role:'order',action:'order',guest:g,data:{id:uid(),name:'예시'+n,guest:g,cv:s.cv,date:s.c.date,method:'pickup',
 items:[{id:n%2?'lat':'ame',temp:n%2?'hot':'cold',cup:n===2?'own':'shared',note:n===2?'얼음은 빼고 주세요.':'',qty:n<=5?2:1}]}})
}
for(let i=0;i<39;i++)add()
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(ctx.doGet({parameter:{view:req.url.slice(1)}}))})
;(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const browser=await chromium.launch({channel:process.env.PW_BROWSER||'chrome',headless:true}),errors=[]
 let drop=true,writes=0,release
 const slow=new Promise(resolve=>release=resolve)
 const tap=(p,k)=>p.locator('[data-act="'+k+'"]').first().click()
 const see=(p,k)=>p.getByText(k,{exact:false}).first().waitFor()
 const shot=async(p,k)=>{if(process.env.CAFE_CHECK)await p.screenshot({path:path.join(process.env.CAFE_CHECK,k+'.png')})}
 const open=async role=>{
  const p=await browser.newPage({viewport:{width:1280,height:820},locale:'ko-KR'})
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14000)
  await p.exposeFunction('mockRPC',async r=>{
   try{
    if(r.role==='student'&&r.action==='batch'){
     writes++;await slow
     if(drop){drop=false;call(r);return {err:'저장 응답 유실'}}
    }
    return {result:call(r)}
   }catch(e){return {err:e.message}}
  })
  await p.addInitScript(()=>{window.google={script:{run:{withSuccessHandler(success){return {withFailureHandler(failure){return {rpc:async r=>{
   const a=await window.mockRPC(r);a.err?failure(new Error(a.err)):success(a.result)
  }}}}}}}}})
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+role)
  await p.fill('#pin',codes()[role]);await p.locator('#login button').click();await p.locator('main.'+(role==='board'?'boards':role)).waitFor()
  return p
 }
 try{
  const admin=await open('admin')
  await admin.selectOption('#sessionMode','event');await tap(admin,'eventPreset');await tap(admin,'save')
  await see(admin,'설정을 저장했어요');assert(snapshot().c.festival)
  const student=await open('student'),board=await open('board')
  await tap(board,'boardMenu');await see(board,'남은 음료');assert.match(await board.locator('.cupStats').innerText(),/44잔/)
  await shot(board,'menu')
  for(const [width,height] of [[375,812],[820,1180],[1024,768],[1180,820]]){
   await student.setViewportSize({width,height})
   assert(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await shot(student,'event'+width)
  }
  const hand=student.locator('.giveNow').first()
  await hand.click();await student.waitForFunction(()=>document.querySelector('.fastTicket').dataset.number==='002')
  await see(student,'저장 중')
  await hand.click();await hand.click()
  assert.equal(snapshot().history[0].pick,0)
  assert.equal(await student.locator('.fastTicket').count(),36)
  release();await see(student,'저장 완료');assert.equal(snapshot().history[0].pick,3)
  assert(writes<=3)
  await tap(student,'pack:made')
  for(const el of (await student.locator('#batchRows input').all()).slice(0,4))await el.check()
  await tap(student,'reviewPack');await see(student,'저장 완료')
  assert.equal(snapshot().orders.filter(o=>o.stage==='pickup').length,4)
  await tap(admin,'adm:orders');await tap(admin,'refresh');await see(admin,'미완료 36건')
  await shot(admin,'catchup');await tap(admin,'pack:after');await tap(admin,'mark:all');await tap(admin,'reviewPack')
  await see(admin,'36건 · 38잔');await shot(admin,'confirm');await tap(admin,'commitPack');await see(admin,'미완료 0건')
  const h=snapshot().history[0];assert.deepEqual([h.pick,h.made,h.left,h.after],[39,44,0,36])
  await tap(admin,'pack:undoAfter');await admin.locator('#batchRows input').first().check();await tap(admin,'reviewPack')
  await tap(admin,'commitPack');await see(admin,'미완료 1건')
  assert.equal(snapshot().history[0].pick,38)
  assert.deepEqual(errors,[]);console.log('PASS: immediate taps, lost reply, menu board, multi-select, admin confirmation and undo')
 }finally{await browser.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
