const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {randomUUID}=require('node:crypto')
const {ctx,codes,call,logs,read,book}=require('./rules.cjs')()
const ui={keyPlace_:ctx.keyPlace_,qty_:ctx.qty_,panel:{addEventListener(){}}}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','src','workflow.js'),'utf8'),ui)
const id=()=>randomUUID().replaceAll('-',''),guest=id(),keys={}
for(const role of ['student','board','admin'])keys[role]=call({role,action:'login',data:{code:codes()[role]}}).token
const run=(role,action='sync',data={})=>call({role,guest,action,data,token:keys[role]||''})
const teach=(action,data)=>run('admin',action,data)
const save=changes=>{const s=teach();return teach('settings',{cv:s.cv,c:{...s.c,...changes}})}
const plan=s=>ui.tripPlan(s.orders,s.c,s.manual)
const names=os=>os.map(o=>o.name).join('')
const step=(s,id)=>run('student','advance',{practice:s.training,date:s.c.date,id,rev:s.orders.find(o=>o.id===id).rev})
const move=(s,ids)=>({practice:s.training,date:s.c.date,ver:s.ver,ids})
const item=(qty=1)=>({qty,id:'lat',cup:'shared',temp:'cold'})
function place(a={}){
 const s=run('order')
 return run('order','order',{id:id(),cv:s.cv,date:s.c.date,guest,place:'1 학년실',name:'시험',method:'delivery',items:[item()],...a})
}
const old=read()
for(const key of ['headline','message','askTime','trip'])delete old.c[key]
old.c.menu[0].en='Americano'
ctx.writeData_(book,old)
assert.equal(run('order').c.headline,'한 잔의 쉬는 시간')
assert(!('en' in run('order').c.menu[0]))
save({gate:'open',period:5,headline:'교내 카페',message:'한 줄\n두 줄',trip:2})
assert.equal(run('order').c.message,'한 줄\n두 줄')
assert.throws(()=>place(),/시간을 선택/)
assert.throws(()=>place({slot:'later',items:[item(2),item(2)]}),/수량을 초과/)
assert.equal(place({slot:'later'}).orders[0].place,'1학년실')
assert(logs.some(r=>r.n==='외동_주문'&&r.v[0][14]==='5교시 끝날 무렵'))
assert.equal(place({method:'pickup',slot:'later'}).orders.at(-1).slot,'')
save({askTime:false});assert.equal(place().orders.at(-1).slot,'')
save({askTime:true,mode:'live'});assert.equal(place({slot:'later'}).orders.at(-1).slot,'')
save({mode:'reserve'})
teach('training',{on:true})
const same=logs.length,ids=Array.from({length:5},id)
let s=teach('roomPractice',{guest,ids})
assert.equal(names(plan(s).make),'BCEAD')
assert.equal(plan(s).ready.length,0)
assert.throws(()=>teach('roomPractice',{guest,ids}),/연습 주문이 없을 때/)
assert.throws(()=>run('board','reorder',move(s,[])),/권한/)
assert.throws(()=>run('order','reorder',move(s,[])),/권한/)
assert.throws(()=>teach('reorder',move(s,[ids[0]])),/대기 주문/)
const moveBefore=move(s,ids.slice().reverse())
s=run('student','reorder',moveBefore)
assert.equal(names(plan(run('board')).make),'EDCBA')
assert.throws(()=>teach('reorder',moveBefore),/바뀌었어요/)
s=teach('reorder',move(s,[]))
assert.equal(names(plan(s).make),'BCEAD')
s=step(s,ids[1]);assert.throws(()=>teach('reorder',move(s,ids)),/대기 주문/)
s=teach('reorder',move(s,[ids[2],ids[4],ids[0],ids[3]]))
assert.equal(names(plan(s).make),'BCEAD')
s=step(s,ids[1])
let t=plan(s).ready[0]
assert.equal(names(t.ready),'B');assert.equal(t.prepared,1);assert.equal(t.total,2)
s=step(step(s,ids[2]),ids[2])
t=plan(s).ready[0]
assert.equal(names(t.ready),'BC');assert.equal(t.prepared,2);assert.equal(t.total,2)
s=step(step(s,ids[1]),ids[1])
assert.equal(names(plan(s).ready[0].ready),'C');assert.equal(names(plan(s).make),'EAD')
assert.equal(logs.length,same)
assert(!run('order').manual)
teach('training',{on:false});assert.equal(run('student').orders.length,4)
const fake=(name,no,place='1학년실',qty=1,stage='new',slot='now',period=5)=>({name,id:name+no,no,place,period,slot,stage,method:'delivery',items:[item(qty)]})
const c={mode:'reserve',trip:3}
const list=[fake('A',1,'2학년실',3),fake('B',2),fake('C',3,'1 학년실')]
assert.equal(names(ui.tripPlan(list,c).make),'BCA')
assert.equal(names(ui.tripPlan(list,{...c,mode:'live'}).make),'ABC')
list[2].name='B';assert.equal(names(ui.tripPlan(list,c).make),'ABB')
const four=[...('ABCD')].map((n,i)=>fake(n,i+1,'교무실',1,'ready'))
let trips=ui.tripPlan(four,{...c,trip:2}).ready
assert.equal(trips.map(t=>names(t.ready)).join('/'),'AB/CD')
four[0].stage='out'
assert.equal(ui.tripPlan(four,{...c,trip:2}).ready.map(t=>names(t.ready)).join('/'),'B/CD')
four[3].period=6;four[2].slot='later'
assert.equal(ui.tripPlan(four,c).ready.map(t=>names(t.ready)).join('/'),'B/D/C')
console.log('PASS: same-room trips, quantity vs recipients, periods, queue conflicts, practice isolation, sheet values, older settings')
