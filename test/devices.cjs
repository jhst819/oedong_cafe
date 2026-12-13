const assert=require('node:assert/strict')
const path=require('node:path'),{pathToFileURL}=require('node:url'),{randomUUID}=require('node:crypto')
const {chromium}=require('playwright')
const {ctx}=require('./rules.cjs')()
const time=Date.parse('2026-12-15T00:05:00Z'),uid=()=>randomUUID().replaceAll('-','')
const base=pathToFileURL(path.resolve(__dirname,'../index.html')).href
function fixture(mode){
 const db=ctx.first_(time,true),c=db.c,day=ctx.day_()
 db.days[c.date]=day;day.from=c.start;day.to=c.end;day.period=c.period
 const names=['김지연','이지민','박예린','최나래','한수연','정은아','홍길동','김가람','이은우','이나연']
 const places=['1학년실','1학년실','2학년실','본교무실','본교무실','본교무실','행정실','배움터 지킴이실','교육복지실','급식실']
 for(let i=0;i<(mode==='empty'?0:10);i++){
  const item={id:c.menu[(i+2)%3].id,cup:i%3===0?'own':'shared',temp:i%2===0?'cold':'hot',qty:1,note:[0,3].includes(i)?'얼음은 빼고 주세요.':''}
  const rec=ctx.take_(db,day,{id:uid(),name:names[i],guest:uid(),cv:db.cv,date:c.date,place:places[i],slot:i>=6?'later':'now',method:mode==='other'&&i===9?'pickup':'delivery',items:[item]},time-600000+5000*i,false)
  const steps=mode==='other'?[3,3,1,2,2,2,0,0,0,2][i]:i<mode?2:i===mode&&mode===3?1:0
  for(let v=0;v<steps;v++)ctx.process_(rec,'advance',time-50000+5000*v)
  if(mode==='other'&&i===1)ctx.process_(rec,'miss',time-1000)
 }
 return db
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.PW_BROWSER||'chrome',headless:true})
 const errors=[]
 try{
 const page=await b.newPage({hasTouch:true,locale:'ko-KR'})
 page.setDefaultTimeout(5500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.clock.setFixedTime(new Date(time))
 const seeds=Object.fromEntries(['empty','other',...Array.from({length:11},(_,i)=>i)].map(mode=>[mode,fixture(mode)]))
 await page.addInitScript(seeds=>localStorage.setItem('oedong.cafe.1.sample',JSON.stringify(seeds[new URL(location.href).searchParams.get('seed')])),seeds)
 const go=async (role,mode)=>{
   await page.goto(base+'?view='+role+'&seed='+mode)
   await page.waitForSelector('main.'+(role==='board'?'boards':role))
 }
 const size=async(w,h)=>{
   await page.setViewportSize({width:w,height:h})
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 }
 const button=k=>page.locator('[data-act="'+k+'"]').first()
 const tap=k=>button(k).tap()
 const widthOK=async label=>{
   const wide=await page.evaluate(()=>{
    const result=[]
    if(document.documentElement.scrollWidth>innerWidth+1)result.push('page')
    for(const el of document.querySelectorAll('.tableRow,.sortRow,.ticket,.tripCard,.tile,.worktabs,button:not(.cartbtn),.tools,#panel[open],#panel[open] .dbody,.fields,.products,.boardMeta,.topbar')){
     if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)result.push(el.className||el.tagName)
    }
    return [...new Set(result)]
   })
   assert.deepEqual(wide,[],label+' at '+JSON.stringify(page.viewportSize())+': '+wide.join(', '))
 }
 const firstView=async selector=>{
   const safe=await page.locator(selector).first().evaluate(el=>{
    const r=el.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    return r.top>=-.5&&r.bottom<=innerHeight+1&&r.left>=-.5&&r.right<=innerWidth+1&&el.contains(top)
   })
   assert(safe,selector+' not fully visible at '+JSON.stringify(page.viewportSize()))
 }
 const desk=[[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080]]
 const phones=[[320,568],[360,740],[375,812],[390,844],[412,915],[430,932],[667,375],[844,390]]
 await go('order','empty')
 for(const [w,h] of [...phones,...desk]){
  await size(w,h);await widthOK('menu')
  if(w>=1024)await firstView('.product:last-of-type .info')
  await tap('drink:van');await tap('cup:own')
  await widthOK('drink');await firstView('[data-act="add"]')
  await tap('add');await widthOK('basket');await firstView('[data-act="submit"]')
  await tap('slot:later')
  await page.fill('#who','모의주문');await page.fill('#place','행정실')
  await tap('remove:0');await tap('close')
 }
 await size(390,844);await tap('drink:ame');await tap('add');await tap('slot:now')
 await page.fill('#who','연습');await page.fill('#place','상담실');await tap('submit')
 await page.getByText('주문을 받았어요!',{exact:true}).waitFor()
 console.log('PASS: phone portrait & landscape, desktop menu and cart')
 const tablets=[[600,960],[600,1024],[720,1280],[768,1024],[800,1280],[820,1180],[834,1194],[1024,1366]]
 await go('student',3)
 for(const [x,y] of tablets){
  for(const [w,h] of [[x,y],[y,x]]){
    await size(w,h);await widthOK('prep')
    await firstView('.workQueue .mainact')
    await tap('adjust');await widthOK('adjust');await firstView('[data-act="saveQueue"]');await tap('close')
    await tap('work:delivery');await widthOK('delivery');await firstView('.readyBtn')
    await tap('work:make')
  }
 }
 await size(768,1024);await tap('adjust');await tap('lower:0')
 const after=await page.locator('.sortRow').first().textContent()
 await size(1024,768);assert.equal(await page.locator('.sortRow').first().textContent(),after)
 await tap('saveQueue');await page.locator('#panel').waitFor({state:'hidden'})
 await page.locator('.workQueue .mainact').first().tap()
 await size(768,1024)
 await tap('work:delivery');await page.locator('.readyBtn').first().tap()
 await size(1024,768);await widthOK('departed')
 await page.getByRole('button',{name:'배달 완료',exact:true}).first().tap()
 await tap('work:complete');assert.equal(await page.locator('.ticket').count(),1)
 console.log('PASS: eight tablet sizes in both directions, rotate during sorting and delivery')
 const displays=[[1024,768],[1280,720],[1280,800],[1366,768],[1920,1080],[2560,1440],[3840,2160]]
 const overflow={}
 for(const mode of [0,1,2,3,4,5,6,7,8,9,10,'other']){
   await go('board',mode)
   for(const [w,h] of displays){
    await size(w,h);await widthOK('board '+mode)
    assert.equal(await page.locator('.boardZone .tableRow:not(.thead),.boardZone .batchOrder').count(),10)
    const bottom=await page.locator('.boardZone').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom))
    if(bottom>h+1)(overflow[w+'x'+h]??=[]).push([mode,bottom-h])
   }
 }
 assert.deepEqual(overflow,{},'10 sample orders should fit the display')
 console.log('PASS: all ten sample orders on seven classroom displays in 12 different states')
 await go('admin',3)
 for(const [w,h] of desk){
  await size(w,h)
  for(const key of ['open','products','places','orders','practice','history','security']){
    await tap('adm:'+key);await widthOK('admin '+key)
    if(key==='open'){await firstView('[data-act="gate:open"]');await firstView('[data-act="save"]')}
  }
 }
 await tap('adm:open');await page.fill('#daily','12');await tap('save');await page.getByText('설정을 저장했어요.').first().waitFor()
 assert.equal(await page.inputValue('#daily'),'12')
 assert.deepEqual(errors,[])
 console.log('PASS: seven admin tabs on five desktop sizes and setting save')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
