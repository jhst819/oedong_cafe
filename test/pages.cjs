// Only loopback servers and a new, synthetic deployment ID. No Google requests.
const {chromium}=require('playwright')
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const init=require('./rules.cjs')
const uid=()=>randomUUID().replace(/-/g,'')
const key=uid()+uid()
const {ctx,codes,read,call}=init()
ctx.ContentService={MimeType:{JSON:'application/json'},createTextOutput(text){return {setMimeType(m){assert.equal(m,'application/json');return text}}}}
const invoke=body=>ctx.doPost({postData:{type:'text/plain;charset=UTF-8',contents:body}})
const post=x=>JSON.parse(invoke(JSON.stringify({api:'oedong.1',request:{data:{},guest:uid(),...x}})))
assert(!post({role:'board',action:'sync'}).result)
assert(!post({role:'order',action:'settings'}).result)
assert(!post({role:'student',action:'codes'}).result)
assert(!post({role:'order',action:'order',data:{guest:uid()}}).result)
assert(!JSON.parse(invoke('oops')).result)
assert(!JSON.parse(ctx.doPost({postData:{type:'text/html',contents:'hello'}})).result)
assert(post({role:'order',action:'sync'}).result.c)
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r('http://127.0.0.1:'+s.address().port)))
const close=s=>{s.closeAllConnections();s.close()}
const origin={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
let pageScript,base,apiBase,dataBase,legacy=false,dropNext=false,requests=0,orderWrites=0
const slugs=require('../src/routes.json')
const data=new Map(),errors=[]
const output=http.createServer((req,res)=>{
 if(req.method!=='GET'||!data.has(req.url))errors.push('bad redirect')
 res.writeHead(200,{...origin,'Content-Type':'application/json'})
 res.end(data.get(req.url));data.delete(req.url)
})
const api=http.createServer((req,res)=>{
 if(req.method!=='POST'||req.url!=='/macros/s/'+key+'/exec'||req.headers.cookie||req.headers.referer||!/^text\/plain/i.test(req.headers['content-type'])){
   errors.push('unexpected request '+req.method);res.writeHead(403);res.end();return
 }
 let raw='';req.on('data',chunk=>raw+=chunk);req.on('end',()=>{
   requests++
   if(legacy){res.writeHead(200,{...origin,'Content-Type':'text/html'});res.end('<h1>old deployment</h1>');return}
   const request=JSON.parse(raw).request,body=invoke(raw)
   if(request.action==='order'){
    orderWrites++
    if(dropNext){dropNext=false;if(process.env.CAFE_DROP)return res.destroy();res.writeHead(502,origin);res.end('');return}
   }
   const p='/result/'+uid();data.set(p,body)
   res.writeHead(302,{...origin,Location:dataBase+p});res.end()
 })
})
const website=http.createServer((req,res)=>{
 if(req.url.includes(key))errors.push('fragment sent to host')
 if(req.url==='/oedong_cafe/Code.gs'){
  res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'})
  res.end(fs.readFileSync(path.resolve(__dirname,'../Code.gs')));return
 }
 if(req.url.includes('favicon.ico')){res.writeHead(204);res.end();return}
 const here=new URL(req.url,'http://localhost').pathname
 if(['/oedong_cafe/favicon.png','/oedong_cafe/apple-touch-icon.png'].includes(here)){
   res.writeHead(200,{'Content-Type':'image/png'});res.end(fs.readFileSync(path.resolve(__dirname,'..',path.basename(here))));return
 }
 if(here==='/oedong_cafe/cafe.js'){
   res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(pageScript);return
 }
 if(here==='/oedong_cafe/src/ui.css'){
   res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});res.end(fs.readFileSync(path.resolve(__dirname,'../src/ui.css')));return
 }
 const dir=['',...Object.values(slugs).map(x=>x+'/')].find(s=>['/oedong_cafe/'+s,'/oedong_cafe/'+s+'index.html'].includes(here))
 if(dir===undefined){errors.push('unexpected path '+here);res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync(path.resolve(__dirname,'..',dir,'index.html')))
})
;(async()=>{
 const browser=await chromium.launch({channel:process.env.PW_BROWSER||'chrome',headless:true})
 try{
   dataBase=await listen(output);apiBase=await listen(api);base=(await listen(website))+'/oedong_cafe/'
   const pageFile=fs.readFileSync(path.resolve(__dirname,'../cafe.js'),'utf8')
   assert(!/\/macros\/s\/[a-zA-Z0-9_-]{32}/.test(pageFile))
   assert(pageFile.includes('DEMO=false, PAGES=true'))
   pageScript=pageFile.replace('https://jhst819.github.io/oedong_cafe/',base)
     .replace(/const orderDeployment='[^']*'/,"const orderDeployment='"+key+"'")
     .replace('https://script.google.com/macros/s/',apiBase+'/macros/s/')
   const url=(role='order')=>base+slugs[role]+'/'+(role==='order'?'':'#c='+key)
   const original=base+'#c='+key
   assert(url().length<original.length)
   assert(pageScript.includes("const orderDeployment='"+key+"'"))
   assert.equal(url(),base+'order/')
   const labels={order:'교직원 주문',student:'학생 태블릿',board:'전자칠판',admin:'교사 관리'}
   const tap=async(p,act)=>p.locator('[data-act="'+act+'"]').first().click()
   const see=async(p,text)=>p.getByText(text,{exact:false}).first().waitFor({state:'visible'})
   const picture=async(p,id)=>{if(process.env.CAFE_CHECK)await p.screenshot({path:path.join(process.env.CAFE_CHECK,id+'.png'),fullPage:true})}
   async function open(link,width,kakao=false){
    const p=await browser.newPage({viewport:{width,height:width>1100?900:820},locale:'ko-KR',...kakao&&{userAgent:'Mobile Safari KAKAOTALK/26'}})
    p.setDefaultTimeout(9000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(link)
    return p
   }
   const noOverflow=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)
   async function checkIcons(p){
    for(const [rel,file,size] of [['icon','favicon.png',64],['apple-touch-icon','apple-touch-icon.png',180]]){
     const result=await p.locator('head link[rel="'+rel+'"]').evaluate(async link=>{
      const img=new Image();img.src=link.href;await img.decode()
      return [link.href.split('?')[0],link.sizes.value,img.naturalWidth,img.naturalHeight]
     })
     assert.deepEqual(result,[base+file,size+'x'+size,size,size])
    }
   }
   const guide=await open(base+'?install=1',1120)
   await guide.context().grantPermissions(['clipboard-read','clipboard-write'])
   await guide.bringToFront();await tap(guide,'copycode');await see(guide,'복사했어요.')
   assert.equal(await guide.evaluate(()=>navigator.clipboard.readText().then(x=>x.replaceAll('\r',''))),fs.readFileSync(path.resolve(__dirname,'../Code.gs'),'utf8').replaceAll('\r',''))
   await picture(guide,'guide');await guide.setViewportSize({width:320,height:750});assert(await noOverflow(guide));await guide.close()
   const root=await open(base+'#c='+uid(),375,true)
   await root.waitForSelector('#schoolAddress');await picture(root,'entry')
   await root.fill('#schoolAddress',base+'#c='+uid())
   await root.click('#schoolLink button');await see(root,'링크 전체를 다시 확인')
   assert(await noOverflow(root));assert.equal(requests,0)
   const wrong=await open(base+'?view=admin#c='+uid(),340)
   await see(wrong,'일치하지 않아요');assert.equal(await wrong.locator('#pin').count(),0)
   assert.equal(requests,0);await wrong.close()
   const shortBase=base+slugs.order+'/'
   const shortBare=await open(shortBase+'#c=invalid',360)
   await shortBare.waitForSelector('#schoolAddress')
   await checkIcons(shortBare)
   assert.equal(await shortBare.locator('meta[property="og:title"]').getAttribute('content'),'외동 카페 · 교직원 음료 주문')
   assert((await shortBare.title()).startsWith(labels.order));await shortBare.close()
   for(const badLink of [shortBase+'#invalid',shortBase+'#c='+uid()]){
    const bad=await open(badLink,360)
    await see(bad,'일치하지 않아요');assert.equal(requests,0);await bad.close()
   }
   for(const [role,slug] of Object.entries(slugs)){
    if(role==='order')continue
    const short=base+slug+'/'
    const bare=await open(short,375)
    await checkIcons(bare)
    await see(bare,labels[role]+' 연결하기');assert(await noOverflow(bare))
    await bare.fill('#schoolAddress',url());await bare.click('#schoolLink button')
    await bare.waitForSelector('#pin')
    assert.equal(bare.url(),url(role));assert((await bare.title()).startsWith(labels[role]))
    await bare.reload();await bare.waitForSelector('#pin')
    for(const alias of [role,slug]){
     await bare.goto(base+'?view='+alias+'#c='+key);await bare.waitForSelector('#pin')
     assert.equal(bare.url(),url(role));assert((await bare.title()).startsWith(labels[role]))
    }
    await bare.close()
   }
   assert.equal(requests,0)
   const home=await open(base,1366)
   await checkIcons(home)
   const choices=home.getByRole('navigation',{name:'사용할 화면을 선택해 주세요'})
   const linkFor=k=>choices.getByRole('link',{name:new RegExp('^'+labels[k])})
   await choices.waitFor()
   assert.equal(home.url(),base)
   assert.equal(await home.title(),'화면 선택 · 외동 카페')
   assert.equal(await choices.getByRole('link').count(),4)
   assert.equal(await home.locator('#schoolAddress,#pin,.product').count(),0)
   assert.deepEqual(await choices.locator('a').evaluateAll(links=>links.map(a=>a.href)),[url(),...['student','board','admin'].map(k=>base+'?view='+k)])
   assert.equal(await home.locator('script[src]').count(),0)
   assert(!fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').includes(pageFile.match(/const orderDeployment='([^']+)'/)[1]))
   for(const [w,h] of [[1366,768],[768,1024],[1024,600],[600,800],[390,844],[360,640],[320,568],[844,390]]){
    await home.setViewportSize({width:w,height:h})
    assert(await noOverflow(home))
    if([1366,390,320,600].includes(w))await picture(home,'home-'+w)
    assert(await choices.locator('a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().height>=64&&a.scrollWidth<=a.clientWidth+1)))
    const last=await linkFor('admin').boundingBox()
    if(h>=600)assert(last.y+last.height<=h)
   }
   await home.setViewportSize({width:390,height:844})
   for(const k of ['student','board','admin']){
    if(k==='student')await linkFor(k).press('Enter')
    else await linkFor(k).click()
    await home.waitForSelector('#pin')
    assert.equal(home.url(),url(k))
    assert.equal(await home.locator('#schoolAddress,main.student,main.boards,main.admin').count(),0)
    await home.goBack();await choices.waitFor();assert.equal(home.url(),base)
   }
   await home.reload();await choices.waitFor()
   assert.equal(requests,0)
   await linkFor('order').click();await see(home,'주문표 연결됨')
   assert.equal(home.url(),url())
   assert.equal(await home.locator('#schoolAddress,#pin').count(),0)
   await home.goBack();await choices.waitFor();assert.equal(home.url(),base)
   await home.goto(base+'index.html');await choices.waitFor()
   await home.goto(base+'?via=kakao');await choices.waitFor()
   await home.close();assert.equal(orderWrites,0)
   console.log('PASS: four home links, direct guest menu, protected logins, no data request on home, back, reload, keyboard, eight sizes')
   legacy=true
   await root.fill('#schoolAddress',url());await root.click('#schoolLink button')
   await see(root,'주문표에 연결하지 못했어요')
   assert.equal(await root.locator('.product').count(),0);assert(await noOverflow(root))
   await picture(root,'legacy')
   legacy=false;await tap(root,'retry');await see(root,'주문 접수가 마감')
   await see(root,'카카오톡에서 열었어요');await see(root,'주문표 연결됨')
   assert.equal(root.url(),url())
   await root.context().grantPermissions(['clipboard-write','clipboard-read'])
   await root.bringToFront();await tap(root,'copySchool:order')
   assert.equal(await root.evaluate(()=>navigator.clipboard.readText()),url())
   for(const alias of [original,base+'?view=order',shortBase+'?via=kakao',base+'?view=order#c='+key,shortBase+'#c='+key,url()]){
    const order=await open(alias,390)
    await see(order,'주문표 연결됨')
    assert.equal(order.url(),url())
    assert.equal(await order.locator('#pin').count(),0)
    assert((await order.title()).startsWith(labels.order))
    await order.reload();await see(order,'주문표 연결됨')
    await order.close()
   }
   async function station(role,w){
    const p=await open(url(role),w)
    await p.fill('#pin',codes()[role]);await p.click('#login button')
    await p.waitForSelector('main.'+(role==='board'?'boards':role))
    return p
   }
   await tap(root,'roles');await tap(root,'role:student');await root.waitForSelector('#pin')
   assert.equal(root.url(),url('student'));await tap(root,'roles');await root.locator('#panel [data-act="role:order"]').click();await see(root,'주문표 연결됨');assert.equal(root.url(),url())
   const admin=await station('admin',1366)
   const handbook=admin.locator('main.admin > #adminGuide:last-child'),heading=handbook.locator('summary.guideHead')
   const chapters=handbook.locator('.guideTopics details'),checks=handbook.getByRole('checkbox')
   const guideShot=async file=>{if(process.env.CAFE_CHECK)await handbook.screenshot({path:path.join(process.env.CAFE_CHECK,file+'.png')})}
   assert.equal(await handbook.count(),1)
   assert.equal(await handbook.getAttribute('open'),null)
   await heading.focus();await heading.press('Enter')
   assert.equal(await chapters.count(),6);assert.equal(await checks.count(),5)
   assert.equal(await handbook.locator('.guideText:visible').count(),0)
   const before=JSON.stringify(read())
   await checks.nth(0).check();await checks.nth(1).check()
   assert.equal(await handbook.locator('output').innerText(),'2 / 5 확인')
   for(const menu of ['products','places','practice','history','security','orders','open']){
    await tap(admin,'adm:'+menu)
    assert.equal(await handbook.count(),1)
    assert(await checks.nth(1).isChecked())
    assert.equal(await admin.locator('dialog[open]').count(),0)
   }
   assert.equal(JSON.stringify(read()),before)
   await chapters.first().locator('summary').click()
   await guideShot('help-order')
   for(let n=1;n<6;n++){
    await chapters.nth(n).locator('summary').click()
    assert(await chapters.nth(n).locator('.guideText').isVisible())
    assert.equal(await handbook.locator('.guideText:visible').count(),1)
   }
   await chapters.nth(2).locator('summary').click()
   await guideShot('help-delivery')
   for(const width of [320,375,540,768,960,1366]){
    await admin.setViewportSize({width,height:850})
    assert(await noOverflow(admin))
    if(width===375)await guideShot('help-mobile')
   }
   await tap(admin,'refresh');await see(admin,'최신 주문을 확인했어요')
   assert(await chapters.nth(2).locator('.guideText').isVisible())
   assert(await checks.nth(0).isChecked())
   await admin.reload();await heading.click()
   assert.equal(await handbook.locator('output').innerText(),'2 / 5 확인')
   await tap(admin,'adm:practice');await tap(admin,'training')
   await see(admin,'연습 주문 추가')
   assert(await checks.first().isDisabled());assert(!await checks.first().isChecked())
   assert.equal(await handbook.locator('output').innerText(),'1 / 5 확인')
   await tap(admin,'training');await see(admin,'실제 주문으로 돌아왔어요')
   assert(await checks.first().isEnabled())
   await handbook.getByRole('button',{name:'체크 지우기'}).click()
   assert.equal(await handbook.locator('output').innerText(),'0 / 5 확인')
   await heading.click();assert.equal(await handbook.getAttribute('open'),null)
   await admin.setViewportSize({width:1366,height:900})
   await tap(admin,'adm:security');await see(admin,'기기별 바로가기')
   await admin.context().grantPermissions(['clipboard-write','clipboard-read'])
   await admin.bringToFront();await picture(admin,'links')
   for(const w of [320,414,768,1024,1280,1440]){
    await admin.setViewportSize({width:w,height:820})
    assert(await noOverflow(admin))
    assert(await admin.locator('.deviceLabel').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)))
   }
   for(const [role,label] of Object.entries(labels)){
     const a=admin.getByRole('link',{name:label+' 새 탭에서 열기'})
     assert.equal(await a.getAttribute('href'),url(role))
     assert.equal(await a.getAttribute('rel'),'noopener noreferrer')
     await admin.getByRole('button',{name:label+' 링크 복사'}).click()
     await see(admin,label+' 링크를 복사했어요.')
     assert.equal(await admin.evaluate(()=>navigator.clipboard.readText()),url(role))
   }
   await admin.setViewportSize({width:375,height:820});assert(await noOverflow(admin));await picture(admin,'links-small')
   await admin.setViewportSize({width:1366,height:900})
   await tap(admin,'adm:open');await tap(admin,'gate:open');await see(admin,'주문 접수 중')
   const student=await station('student',800),board=await station('board',1600)
   for(const page of [student,board,root])assert.equal(await page.locator('#adminGuide').count(),0)
   await root.bringToFront();await root.reload();await see(root,'한 잔의 쉬는 시간');await picture(root,'order')
   for(const w of [320,375,390,540,1280]){
    await root.setViewportSize({width:w,height:820});assert(await noOverflow(root))
   }
   await root.setViewportSize({width:375,height:820})
   await tap(root,'drink:lat');await tap(root,'add');await tap(root,'slot:now')
   await root.fill('#who','연결시험');await root.fill('#place','개별학습반')
   dropNext=true
   await tap(root,'submit')
   if(!process.env.CAFE_DROP){
    await see(root,'주문 접수를 확인하고 있어요')
    assert.equal(await root.getByText('주문을 받았어요!').count(),0)
   }
   await see(root,'주문을 받았어요!');await tap(root,'close')
   if(!process.env.CAFE_DROP)assert.equal(orderWrites,1)
   const d=read();assert.equal(d.days[d.c.date].orders.length,1)
   await tap(student,'refresh');await see(student,'연결시험')
   await tap(board,'refresh');await see(board,'연결시험')
   const other=await open(url(),390)
   await see(other,'주문표 연결됨');await tap(other,'mine');await see(other,'아직 주문이 없어요')
   const clickStep=name=>student.getByRole('button',{name,exact:true}).click()
   await clickStep('주문 확인');await clickStep('만들기 완료')
   await clickStep('배달 출발');await clickStep('배달 완료');await see(student,'확인할 주문이 없어요')
   await student.waitForFunction(()=>document.querySelector('#saveState')?.innerText.includes('저장 완료'))
   await tap(board,'refresh');await see(board,'완료한 주문 1건')
   await tap(root,'refresh');await see(root,'배달 완료')
   const direct=call({role:'admin',action:'login',data:{code:codes().admin}})
   assert.equal(direct.orders[0].stage,'done');assert.equal(direct.orders.length,1)
   await admin.bringToFront();await tap(admin,'refresh');await see(admin,'최신 주문을 확인했어요');await heading.click()
   await checks.last().check();await chapters.nth(1).locator('summary').click()
   await admin.fill('#date','2026-12-16');await admin.locator('#date').blur()
   await tap(admin,'save')
   try{await see(admin,'설정을 저장했어요')}catch(e){
    console.error('on save:',await admin.locator('dialog').innerText(),read().c.date,await admin.locator('#date').inputValue())
    throw e
   }
   assert.equal(await handbook.locator('output').innerText(),'0 / 5 확인')
   assert(await chapters.nth(1).locator('.guideText').isVisible())
   console.log('PASS: handbook in seven admin tabs only, six keyboard disclosures, no data changes from checklist, state on sync and reload, practice guard, date reset, responsive widths')
   assert.deepEqual(errors,[])
   console.log('PASS: public short order link, protected role links, order preview label, old links, copy, reload, invalid fragments')
   console.log('PASS: four distinct paths, protected screens, aliases, refresh, tab titles, all link copies, isolated Pages link, wrong hash, legacy server, CORS POST & redirect, admin link copy, lost reply recovery, no duplicates, guest separation, all four roles, direct RPC, classroom delivery')
 }finally{await browser.close();[website,api,output].forEach(close)}
})().catch(e=>{console.error(e,errors);process.exitCode=1})
