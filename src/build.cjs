// Run with Node.js 18 or later. The installable Google version always uses the server.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const get=f=>fs.readFileSync(path.join(__dirname,f),'utf8'), put=(f,data)=>fs.writeFileSync(path.resolve(__dirname,'..',f),data)
const shell=get('shell.html'),model=get('shared.js')
const routes=JSON.parse(get('routes.json')),slugs=Object.values(routes)
if(Object.keys(routes).sort().join(',')!=='admin,board,order,student'||new Set(slugs).size!==4||
   !slugs.every(x=>typeof x==='string'&&/^[a-z][a-z0-9_-]{1,47}$/.test(x)&&!['src','test'].includes(x)&&(!Object.hasOwn(routes,x)||routes[x]===x)))throw Error('Invalid or duplicate screen paths')
const app=['app.js','panels.js','guide.js','workflow.js','festival.js','save-queue.js','events.js'].map(get).join('\n')
const html=shell.replace('__CSS__',()=>get('ui.css')).replace('__ART__',()=>get('assets.json')).replace('__ICONS__',()=>get('icons.json')).replace('__SHARED__',()=>model).replace('__APP__',()=>app)
const standalone=html.replace('__PAGES__','false').replace('__LINK__','')
// Use local paths for Pages and inline the same tab icon in the offline demo.
const readIcon=file=>fs.readFileSync(path.resolve(__dirname,'..',file))
const favicon=readIcon('favicon.png'),touchIcon=readIcon('apple-touch-icon.png')
const tabLink=href=>`<link rel="icon" type="image/png" sizes="64x64" href="${href}">`
const preview=standalone.replace('__DEMO__','true').replace('__INITIAL_VIEW__','order')
 .replace('</head>',()=>tabLink('data:image/png;base64,'+favicon.toString('base64'))+'\n</head>')
const install=standalone.replace('__DEMO__','false')
const pages=html.replace('__PAGES__','true').replace('__DEMO__','false').replace('__INITIAL_VIEW__','order').replace('__LINK__',()=>get('pages.js').replace('__SCHOOL_PATHS__',JSON.stringify(routes)))
const client='function clientHtml_(){return [\n'+(install.match(/[\s\S]{1,3500}/gu)||[]).map(a=>JSON.stringify(a)).join(',\n')+'\n].join("")}\n'
const code=[get('server.gs'),model,client,'/* 외동 카페 | GitHub 연결판 2.0 끝 */\n'].join('\n')
for(const source of [preview,install,pages])new vm.Script(source.split('<script>')[1].split('</script>')[0])
new vm.Script(code)
// The four screen paths and the original root share one script. Keep Google and demo self-contained.
const bundle=pages.split('<script>')[1].split('</script>')[0].trim()+'\n'
const rev=source=>require('node:crypto').createHash('sha256').update(source).digest('hex').slice(0,12)
const entry=prefix=>shell.replace('<style>__CSS__</style>',()=>[
 tabLink(`/oedong_cafe/favicon.png?v=${rev(favicon)}`),
 `<link rel="apple-touch-icon" sizes="180x180" href="/oedong_cafe/apple-touch-icon.png?v=${rev(touchIcon)}">`,
 `<link rel="stylesheet" href="${prefix}src/ui.css?v=${rev(get('ui.css'))}">`,
 `<style>${get('pages.css')}</style>`
].join('\n'))
 .replace(/<script>[\s\S]*?<\/script>/,()=>`<script src="${prefix}cafe.js?v=${rev(bundle)}"></script>`)
const orderPage=entry('../').replace('<title>외동 카페</title>',[
 '<title>교직원 주문 · 외동 카페</title>',
 '<meta name="description" content="외동 카페에서 음료를 주문하고 내 주문을 확인하세요.">',
 '<meta property="og:title" content="외동 카페 · 교직원 음료 주문">',
 '<meta property="og:description" content="메뉴를 고르고 배달 또는 픽업을 신청해 주세요.">',
 '<meta property="og:type" content="website">'
].join('\n'))
put('cafe.js',bundle)
// Render a lightweight landing page with the same role labels as the switcher.
const art=JSON.parse(get('assets.json')),icons=JSON.parse(get('icons.json'))
const roleMap=vm.runInNewContext('('+get('app.js').match(/^const roleMap=(.+)$/m)[1]+')')
const icon=name=>`<svg class="ic" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${icons[name]}</svg>`
const links=Object.entries(roleMap).map(([key,[symbol,name,about]])=>{
 const order=key==='order',href=order?'./'+routes.order+'/':'./?view='+key
 return `<a href="${href}" class="rolebtn${order?' current':''}">${icon(symbol)}<span class="grow">${name}<small>${about}</small></span>${icon(order?'Check':'ChevronRight')}</a>`
}).join('\n  ')
const home=get('home.html').replace('__LOGO__',art.logo).replace('__BEAN__',art.bean1)
 .replace('__LINKS__',()=>links).replace('__LOCK__',icon('LockKeyhole')).replace('__VERSION__',rev(bundle))
new vm.Script(home.split('<script>')[1].split('</script>')[0])
put('index.html',entry('./').replace(/<script [^>]*><\/script>/,()=>home)
 .replace('</head>',()=>'<style>'+get('home.css')+'</style></head>').replace('<title>외동 카페</title>',[
 '<title>화면 선택 · 외동 카페</title>',
 '<meta property="og:title" content="외동 카페 · 화면 선택">',
 '<meta property="og:description" content="교직원 주문, 학생 태블릿, 전자칠판, 교사 관리 화면을 선택하세요.">'
].join('\n')))
for(const slug of slugs){
 fs.mkdirSync(path.resolve(__dirname,'..',slug),{recursive:true})
 put(slug+'/index.html',slug===routes.order?orderPage:entry('../'))
}
put('demo.html',preview);put('Code.gs',code)
console.log('Built the root and four Pages entries, the shared cafe.js, demo and Code.gs')
