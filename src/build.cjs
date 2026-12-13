// Run with Node.js 18 or later. The installable Google version always uses the server.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const get=f=>fs.readFileSync(path.join(__dirname,f),'utf8'), put=(f,data)=>fs.writeFileSync(path.resolve(__dirname,'..',f),data)
const shell=get('shell.html'),model=get('shared.js')
const routes=JSON.parse(get('routes.json')),slugs=Object.values(routes)
if(Object.keys(routes).sort().join(',')!=='admin,board,order,student'||new Set(slugs).size!==4||
   !slugs.every(x=>typeof x==='string'&&/^[a-z][a-z0-9_-]{1,47}$/.test(x)&&!['src','test'].includes(x)&&(!Object.hasOwn(routes,x)||routes[x]===x)))throw Error('Invalid or duplicate screen paths')
const app=['app.js','panels.js','guide.js','workflow.js','events.js'].map(get).join('\n')
const html=shell.replace('__CSS__',()=>get('ui.css')).replace('__ART__',()=>get('assets.json')).replace('__ICONS__',()=>get('icons.json')).replace('__SHARED__',()=>model).replace('__APP__',()=>app)
const standalone=html.replace('__PAGES__','false').replace('__LINK__','')
const preview=standalone.replace('__DEMO__','true').replace('__INITIAL_VIEW__','order')
const install=standalone.replace('__DEMO__','false')
const pages=html.replace('__PAGES__','true').replace('__DEMO__','false').replace('__INITIAL_VIEW__','order').replace('__LINK__',()=>get('pages.js').replace('__SCHOOL_PATHS__',JSON.stringify(routes)))
const client='function clientHtml_(){return [\n'+(install.match(/[\s\S]{1,3500}/gu)||[]).map(a=>JSON.stringify(a)).join(',\n')+'\n].join("")}\n'
const code=[get('server.gs'),model,client,'/* 외동 카페 | GitHub 연결판 2.0 끝 */\n'].join('\n')
for(const source of [preview,install,pages])new vm.Script(source.split('<script>')[1].split('</script>')[0])
new vm.Script(code)
// The four screen paths and the original root share one script. Keep Google and demo self-contained.
const bundle=pages.split('<script>')[1].split('</script>')[0].trim()+'\n'
const rev=source=>require('node:crypto').createHash('sha256').update(source).digest('hex').slice(0,12)
const entry=prefix=>shell.replace('<style>__CSS__</style>',()=>`<link rel="stylesheet" href="${prefix}src/ui.css?v=${rev(get('ui.css'))}">\n<style>${get('pages.css')}</style>`)
 .replace(/<script>[\s\S]*?<\/script>/,()=>`<script src="${prefix}cafe.js?v=${rev(bundle)}"></script>`)
const orderPage=entry('../').replace('<title>외동 카페</title>',[
 '<title>교직원 주문 · 외동 카페</title>',
 '<meta name="description" content="외동 카페에서 음료를 주문하고 내 주문을 확인하세요.">',
 '<meta property="og:title" content="외동 카페 · 교직원 음료 주문">',
 '<meta property="og:description" content="메뉴를 고르고 배달 또는 픽업을 신청해 주세요.">',
 '<meta property="og:type" content="website">'
].join('\n'))
put('cafe.js',bundle)
put('index.html',entry('./'))
for(const slug of slugs){
 fs.mkdirSync(path.resolve(__dirname,'..',slug),{recursive:true})
 put(slug+'/index.html',slug===routes.order?orderPage:entry('../'))
}
put('demo.html',preview);put('Code.gs',code)
console.log('Built the root and four Pages entries, the shared cafe.js, demo and Code.gs')
