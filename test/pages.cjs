// Only loopback servers and a new, synthetic deployment ID. No Google requests.
const {chromium}=require('playwright')
const {randomUUID,createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const init=require('./rules.cjs')
const uid=()=>randomUUID().replace(/-/g,'')
const key=uid()+uid(),digest=createHash('sha256').update(key).digest('hex')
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
let pageHtml,base,apiBase,dataBase,legacy=false,dropNext=false,requests=0,orderWrites=0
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
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(pageHtml)
})
;(async()=>{
 const browser=await chromium.launch({channel:process.env.PW_BROWSER||'chrome',headless:true})
 try{
   dataBase=await listen(output);apiBase=await listen(api);base=(await listen(website))+'/oedong_cafe/'
   const pageFile=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8')
   assert(!/\/macros\/s\/[a-zA-Z0-9_-]{32}/.test(pageFile))
   assert(pageFile.includes('DEMO=false, PAGES=true'))
   pageHtml=pageFile.replace('https://jhst819.github.io/oedong_cafe/',base)
     .replace(/const classDigest='[0-9a-f]{64}'/,"const classDigest='"+digest+"'")
     .replace('https://script.google.com/macros/s/',apiBase+'/macros/s/')
   const url=(role='order')=>base+(role==='order'?'':'?view='+role)+'#c='+key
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
   const guide=await open(base+'?install=1',1120)
   await guide.context().grantPermissions(['clipboard-read','clipboard-write'])
   await guide.bringToFront();await tap(guide,'copycode');await see(guide,'복사했어요.')
   assert.equal(await guide.evaluate(()=>navigator.clipboard.readText().then(x=>x.replaceAll('\r',''))),fs.readFileSync(path.resolve(__dirname,'../Code.gs'),'utf8').replaceAll('\r',''))
   await picture(guide,'guide');await guide.setViewportSize({width:320,height:750});assert(await noOverflow(guide));await guide.close()
   const root=await open(base,375,true)
   await root.waitForSelector('#schoolAddress');await picture(root,'entry')
   await root.fill('#schoolAddress',base+'#c='+uid())
   await root.click('#schoolLink button');await see(root,'링크 전체를 다시 확인')
   assert(await noOverflow(root));assert.equal(requests,0)
   const wrong=await open(base+'?view=admin#c='+uid(),340)
   await see(wrong,'일치하지 않아요');assert.equal(await wrong.locator('#pin').count(),0)
   assert.equal(requests,0);await wrong.close()
   legacy=true
   await root.fill('#schoolAddress',url());await root.click('#schoolLink button')
   await see(root,'주문표에 연결하지 못했어요')
   assert.equal(await root.locator('.product').count(),0);assert(await noOverflow(root))
   await picture(root,'legacy')
   legacy=false;await tap(root,'retry');await see(root,'주문 접수가 마감')
   await see(root,'카카오톡에서 열었어요');await see(root,'주문표 연결됨')
   async function station(role,w){
    const p=await open(url(role),w)
    await p.fill('#pin',codes()[role]);await p.click('#login button')
    await p.waitForSelector('main.'+(role==='board'?'boards':role))
    return p
   }
   const admin=await station('admin',1366)
   await tap(admin,'adm:security');await see(admin,'교직원 주문 링크 복사')
   await admin.context().grantPermissions(['clipboard-write','clipboard-read'])
   await admin.bringToFront();await tap(admin,'copySchool:order')
   assert.equal(await admin.evaluate(()=>navigator.clipboard.readText()),url())
   await tap(admin,'adm:open');await tap(admin,'gate:open');await see(admin,'주문 접수 중')
   const student=await station('student',800),board=await station('board',1600)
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
   await tap(board,'refresh');await see(board,'완료한 주문 1건')
   await tap(root,'refresh');await see(root,'배달 완료')
   const direct=call({role:'admin',action:'login',data:{code:codes().admin}})
   assert.equal(direct.orders[0].stage,'done');assert.equal(direct.orders.length,1)
   assert.deepEqual(errors,[])
   console.log('PASS: isolated Pages link, wrong hash, legacy server, CORS POST & redirect, admin link copy, lost reply recovery, no duplicates, guest separation, all four roles, direct RPC, classroom delivery')
 }finally{await browser.close();[website,api,output].forEach(close)}
})().catch(e=>{console.error(e,errors);process.exitCode=1})
