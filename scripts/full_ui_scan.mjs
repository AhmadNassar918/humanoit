import {readFileSync,readdirSync,statSync} from 'node:fs'
import {join,extname,relative} from 'node:path'
import {execSync} from 'node:child_process'

const ROOT='D:/projects/Humanoit'
const JS_GLOBS=['src/**/*.js','src/**/*.mjs','scripts/**/*.mjs']
const JS_FILES=[]
for(const g of JS_GLOBS){
  execSync(`git ls-files '${g}'`,{cwd:ROOT,encoding:'utf8'}).splitlines().forEach(f=>JS_FILES.push(ROOT+'/'+f))
}

// 1. String literal collector (same literals as scan_pass3, but expanded scope)
const lit_re=/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g
const ALL=new Map()          // raw string -> [files...]
const UI=new Map()           // UI-candidate: has letter+length check
for(const file of JS_FILES){
  const text=readFileSync(file,'utf8')
  for(const m of text.matchAll(lit_re)){
    const raw=(m[1]??m[2]??'').replace(/\\(.)/g,'$1')
    if(raw.length<2||raw.length>60)continue
    // collect ALL for dedup
    if(!ALL.has(raw))ALL.set(raw,new Set())
    ALL.get(raw).add(relative(ROOT,file).replace(/\\/g,'/'))
    // UI heuristics
    const upper=raw.toUpperCase()
    if(raw===upper)continue          // all-caps = likely internal
    if(raw.match(/^[A-Z][A-Z0-9_\-\.]+$/))continue  // SCREAMING_SNAKE
    if(raw.match(/^(https?|file|data:|npm:|@|#[0-9])/))continue
    if(raw.match(/^(\d|[{}()[\],;:])/))continue
    if(raw.includes('\n'))continue
    if(!/[a-zA-Z]/.test(raw))continue
    if(ALL.get(raw).size===1){
      if(!UI.has(raw))UI.set(raw,new Set())
      UI.get(raw).add(relative(ROOT,file).replace(/\\/g,'/'))
    }
  }
}
console.log('ALL literals:',ALL.size,'UI candidates:',UI.size)

// 2. Load catalog
const CATALOG=JSON.parse(readFileSync(ROOT+'/src/app/i18n/zh-CN.json','utf8'))
console.log('catalog entries:',Object.keys(CATALOG).length)

// 3. Categorize UI candidates
const MISSING=[]    // not in catalog, plausible UI text
const MATCHED=[]    // in catalog
const CODE=[]       // internal
const SKIP_MARKERS=[' to starting point',' group',' tools',' value',' joint relief',' lightness',' pad lightness',' warmth']
for(const [text,files] of [...UI.entries()].sort()){
  if(Object.hasOwn(CATALOG,text)){MATCHED.push(text);continue}
  if(SKIP_MARKERS.some(s=>text.endsWith(s))){MISSING.push({text,why:'suffix-rule'});continue}
  if(text.match(/^(Pin |Release |Reset |Apply |Save |Load |Export |Import |New |Open |Close |Cancel |Delete |Copy |Paste |Cut |Select |Set |Get |Make |Create |Add |Remove |Edit |View |Show |Hide |Lock |Unlock |Enable |Disable |Toggle |Switch |Use |Apply |Cancel |OK )/i)){MISSING.push({text,why:'action'});continue}
  if(text.match(/^(The |A |An |In |On |At |To |By |For |With |Without |From |Into |Over |Under |Above |Below |Behind |In front of |Next to |Near |Far |Close |Far |Inside |Outside )/i)){MISSING.push({text,why:'phrase'});continue}
  if(text.match(/^.+ing$/i)&&!text.match(/^(Loading|Saving|Exporting|Importing|Building|Compiling|Rendering|Processing|Updating|Installing|Downloading|Uploading|Connecting|Disconnecting|Initializing|Creating|Opening|Closing|Starting|Stopping|Running|Waiting|Publishing|Sharing|Syncing|Backing|Restoring|Merging|Pulling|Pushing|Fetching|Cloning|Formatting|Scanning|Searching|Filtering|Sorting|Grouping|Arranging|Aligning|Distributing|Measuring|Calculating|Estimating|Predicting|Generating|Producing|Building)$/i)){MISSING.push({text,why:'gerund'});continue}
  CODE.push(text)
}
console.log('matched:',MATCHED.length,'missing (plausible UI):',MISSING.length,'code/internal:',CODE.length)
if(MISSING.length>0){
  console.log('--- plausible missing UI strings (first 60) ---')
  MISSING.slice(0,60).forEach(x=>console.log(`  ${JSON.stringify(x.text).padEnd(36)} [${x.why}] [${[...ALL.get(x.text)??[]].join(',')}]`))
  console.log('... total missing:',MISSING.length)
}
