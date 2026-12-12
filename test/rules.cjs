const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto')
const now=Date.parse('2026-12-15T00:05:00Z')
function makeServer(){
 let store={},cache={},rows=[],tables={},logs=[],state
 const props={getProperty:k=>store[k],setProperty(k,v){store[k]=v},setProperties(v){Object.assign(store,v)}}
 const SpreadsheetApp={flush(){},getActiveSpreadsheet(){return book},openById(){return book}}
 function makeSheet(n){
  const sh={getLastColumn(){return 12},getLastRow(){return n==='외동_데이터'?rows.length:1},appendRow(){},getMaxRows(){return 1000},
   getRange(r,c,h,w){return {setValues(v){if(n==='외동_데이터')rows=v;else if(n==='외동_주문'||n==='외동_활동')logs.push({n,v});return this},getValues(){return rows},clearContent(){},setNumberFormat(){return this},setBackground(){return this},setFontColor(){return this},setFontWeight(){return this},setFontSize(){return this}}},
   setColumnWidth(){return this},hideColumns(){return this},setFrozenRows(){},setRowHeight(){},hideSheet(){}}
  return sh
 }
 const book={getId:()=> 'fake',getSheetByName:n=>tables[n],insertSheet(n){return tables[n]=makeSheet(n)},setActiveSheet(){}}
 class Clock extends Date {static now(){return now}}
 const ctx={console,Date:Clock,PropertiesService:{getScriptProperties:()=>props},CacheService:{getScriptCache:()=>({get:k=>cache[k],put:(k,v)=>{cache[k]=v},remove:k=>delete cache[k]})},Utilities:{getUuid:randomUUID},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},SpreadsheetApp,HtmlService:{createHtmlOutput:h=>({setTitle(){return this},addMetaTag(){return h}})}}
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx)
 ctx.setupCafe();ctx.setupCafe()
 return {ctx,logs,codes:()=>JSON.parse(store.codes),call:r=>JSON.parse(JSON.stringify(ctx.rpc(JSON.parse(JSON.stringify(r))))),read:()=>ctx.readData_(book),book}
}
module.exports=makeServer
if(require.main===module){
const {ctx,call,codes,book,logs,read}=makeServer()
const uid=()=>randomUUID().replaceAll('-',''),g=uid()
const roles=['admin','student','board'],tokens={}
for(let role of roles){
 assert.throws(()=>call({role,action:'sync'}),/입장/)
 tokens[role]=call({role,action:'login',data:{code:codes()[role]}}).token
}
const run=(role,action='sync',data={})=>call({role,action,data,token:tokens[role]||'',guest:g})
const save=changes=>{const s=run('admin');return run('admin','settings',{cv:s.cv,c:{...s.c,...changes}})}
let m=run('order')
const order=(a={})=>{let v=run('order');return {cv:v.cv,date:v.c.date,id:uid(),guest:g,name:'시험',slot:'now',place:'교 육 실',items:[{id:'lat',temp:'cold',cup:'own',qty:2,note:'얼음은 빼고 주세요.'}],method:'delivery',...a}}
assert.equal(m.c.daily,10);assert.equal(m.c.places.length,13)
assert.throws(()=>run('order','order',order()),/마감/)
assert.throws(()=>run('order','settings',{}),/교사용/)
save({gate:'open',end:'2026-12-15T09:06',mode:'live',queue:2,period:6})
let p=order(),v=run('order','order',p),o=v.orders[0]
assert.equal(o.period,6);assert.equal(o.times.new,now)
assert.equal(run('order','order',p).orders.length,1)
assert.throws(()=>run('order','order',order()),/어려워요/)
const other=call({role:'order',action:'sync',guest:uid()})
assert.equal(other.orders.length,0);assert.equal(other.c.places[0],'교 육 실')
assert(!other.history);assert(!JSON.stringify(other).includes(g))
const update=()=>({date:o.date,practice:false,id:o.id,rev:o.rev})
assert.throws(()=>run('board','advance',update()),/권한/)
assert.throws(()=>run('order','advance',update()),/권한/)
let prev=update()
for(const step of ['making','ready','out','hold','out','done']){
 o=run('student',step==='hold'?'miss':'advance',update()).orders[0];assert.equal(o.stage,step)
}
assert.throws(()=>run('student','advance',prev),/이미 처리/)
assert.equal(run('admin').history[0].del,1)
o=run('admin','undo',update()).orders[0];assert.equal(o.stage,'out')
o=run('student','advance',update()).orders[0]
save({daily:4})
run('order','order',order({method:'pickup'}))
assert.throws(()=>run('order','order',order()),/소진/)
assert.equal(run('admin').history[0].n,4)
o=run('student').orders[1]
for(const st of ['making','pickup','done']){o=run('student','advance',update()).orders[1];assert.equal(o.stage,st)}
run('admin','training',{on:true})
assert.throws(()=>run('order','order',order()),/연습/)
let prior=logs.length
run('admin','practice',order({place:'연습장소'}));assert.equal(run('student').orders.length,1)
assert.equal(logs.length,prior)
run('admin','clear');run('admin','training',{on:false})
assert.equal(run('student').orders.length,2)
assert(!run('order').c.places.includes('연습장소'))
save({daily:10,end:'2026-12-15T09:05',mode:'reserve'})
assert.throws(()=>run('order','order',order()),/마감/)
assert.equal(run('admin').history[0].pick,1)
let model=read();model.c.menu[0].pics.hot='data:image/png;base64,'+'Z'.repeat(140000)
ctx.writeData_(book,model);assert.equal(JSON.stringify(read()),JSON.stringify(model))
run('admin','codes',{board:'MyScreen9876'});assert.throws(()=>run('board'),/입장/)
assert(ctx.doGet({parameter:{view:'board'}}).includes("INIT='board'"))
assert(ctx.doGet({parameter:{view:'invalid'}}).includes("INIT='order'"))
assert.equal(ctx.rawCell_('=FORMULA()'),"'=FORMULA()")
console.log('PASS: setup / permissions / closing / limits / idempotency / stock / privacy / delivery / pickup / recovery / practice / history / chunked images / role changes')
}
