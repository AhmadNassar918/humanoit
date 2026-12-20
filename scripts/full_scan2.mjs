import {readFileSync,readdirSync,statSync} from 'node:fs'
import {join,extname,relative} from 'node:path'

const ROOT='D:/projects/Humanoit'
const JS_FILES=[]
;(function walk(dir){
  for(const n of readdirSync(dir)){
    if(n.startsWith('.')||n==='node_modules'||n==='i18n'||n==='output'||n==='dist')continue
    const p=join(dir,n)
    if(statSync(p).isDirectory())walk(p)
    else if(['.js','.mjs'].includes(extname(n)))JS_FILES.push(p)
  }
})(ROOT+'/src')
;(function walk2(dir){
  for(const n of readdirSync(dir)){
    if(n.startsWith('.')||n==='node_modules')continue
    const p=join(dir,n)
    if(statSync(p).isDirectory())walk2(p)
    else if(['.mjs'].includes(extname(n)))JS_FILES.push(p)
  }
})(ROOT+'/scripts')

const lit_re=/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g
const ALL=new Map()
const UI=new Map()
for(const file of JS_FILES){
  let text
  try{text=readFileSync(file,'utf8')}catch(e){continue}
  for(const m of text.matchAll(lit_re)){
    const raw=(m[1]??m[2]??'').replace(/\\(.)/g,'$1')
    if(raw.length<2||raw.length>60)continue
    if(!ALL.has(raw))ALL.set(raw,new Set())
    ALL.get(raw).add(relative(ROOT,file).replace(/\\/g,'/'))
    const upper=raw.toUpperCase()
    if(raw===upper)continue
    if(raw.match(/^[A-Z][A-Z0-9_\-\.]+$/))continue
    if(raw.match(/^(https?|file|data:|npm:|@|#[0-9])/))continue
    if(raw.match(/^(\d|[{}()[\],;:])/))continue
    if(raw.includes('\n'))continue
    if(!/[a-zA-Z]/.test(raw))continue
    if(!UI.has(raw))UI.set(raw,new Set())
    UI.get(raw).add(relative(ROOT,file).replace(/\\/g,'/'))
  }
}
console.log('ALL literals:',ALL.size,'UI candidates:',UI.size)
const CATALOG=JSON.parse(readFileSync(ROOT+'/src/app/i18n/zh-CN.json','utf8'))
console.log('catalog entries:',Object.keys(CATALOG).length)

const MISSING=[],MATCHED=[],CODE=[]
const SKIP_SUFFIXES=[' to starting point',' group',' tools',' value',' joint relief',' lightness',' pad lightness',' warmth',' bend ',' color',' curve',' curve height',' curve width']
for(const [text,files] of [...UI.entries()].sort()){
  if(Object.hasOwn(CATALOG,text)){MATCHED.push(text);continue}
  if(SKIP_SUFFIXES.some(s=>text.endsWith(s))){MISSING.push({text,why:'suffix-rule'});continue}
  if(text.match(/^https?:\/\//)){CODE.push(text);continue}
  if(text.match(/^[a-z_]+([A-Z][a-z]+)+$/)){CODE.push(text);continue}  // camelCase
  if(text.match(/^(The |A |An |In |On |At |To |By |For |With |Without |From |Into |Over |Under |Above |Below )/i)){MISSING.push({text,why:'phrase'});continue}
  if(text.match(/^.+ing$/i)&&!text.match(/^(Loading|Saving|Exporting|Importing|Building|Compiling|Rendering|Processing|Updating|Installing|Downloading|Uploading|Connecting|Disconnecting|Initializing|Creating|Opening|Closing|Starting|Stopping|Running|Waiting|Publishing|Sharing|Syncing|Backing|Restoring|Merging|Pulling|Pushing|Fetching|Cloning|Formatting|Scanning|Searching|Filtering|Sorting|Grouping|Arranging|Aligning|Distributing|Measuring|Calculating|Estimating|Predicting|Generating|Producing)$/i)){MISSING.push({text,why:'gerund'});continue}
  MISSING.push({text,why:'unknown'})
}
console.log('matched:',MATCHED.length,'missing (plausible UI):',MISSING.length,'code/internal:',CODE.length)
if(MISSING.length>0){
  console.log('--- plausible missing UI strings (first 80) ---')
  MISSING.slice(0,80).forEach(x=>console.log(`  ${JSON.stringify(x.text).padEnd(42)} [${x.why}]`))
  console.log('... total missing:',MISSING.length)
}
