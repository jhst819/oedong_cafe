// Run with Node.js 18 or later. The installable Google version always uses the server.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const get=f=>fs.readFileSync(path.join(__dirname,f),'utf8'), put=(f,data)=>fs.writeFileSync(path.resolve(__dirname,'..',f),data)
const shell=get('shell.html'),model=get('shared.js')
const app=['app.js','panels.js','workflow.js','events.js'].map(get).join('\n')
const html=shell.replace('__CSS__',()=>get('ui.css')).replace('__ART__',()=>get('assets.json')).replace('__ICONS__',()=>get('icons.json')).replace('__SHARED__',()=>model).replace('__APP__',()=>app)
const preview=html.replace('__DEMO__','true').replace('__INITIAL_VIEW__','order')
const install=html.replace('__DEMO__','false')
const client='function clientHtml_(){return [\n'+(install.match(/[\s\S]{1,3500}/gu)||[]).map(a=>JSON.stringify(a)).join(',\n')+'\n].join("")}\n'
const code=[get('server.gs'),model,client].join('\n')
new vm.Script(preview.split('<script>')[1].split('</script>')[0])
new vm.Script(code)
put('index.html',preview);put('Code.gs',code)
console.log('Built preview and Code.gs',preview.length,code.length)
