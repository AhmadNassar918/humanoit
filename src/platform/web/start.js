import {editorName} from '../../app/nixie/brand.js'
import {packFetch,usePageReader} from '../pack-reader.js'
import {attr,button,div,h,icon,span} from '../../app/ui.js'
import {editorFrame,sections} from '../../app/frame.js'
import {bodyGroups} from '../../epic/ranges.js'
import {controlPack} from './pack-control.js'
import {handles,workspaceLock} from './handles.js'
import {setPackVersion} from '../host.js'
import {digest} from './projects.js'
import {missingCharacter} from '../../../services/character-catalog.mjs'
import {mountPackages} from '../packages.js'
import {nativeFiles,servePack,packClientId} from './pack-bridge.js'
import '../../app/editor.css'
import '../../app/companion-access.css'
import './start.css'

function showFrame(entry){
  const loading=document.getElementById('loading')
  if(entry==='editor'){
    const {root,header,nav,editor,presetPane,stage,layout}=editorFrame()
    root.classList.add('opening')
    const brand=div('brand',attr(h('img'),{src:'./humanoit.png',alt:'',width:24,height:24}),
      editorName())
    const open=button('Open',()=>location.assign('./'),'FolderOpen','pg-app-btn','Open project')
    header.append(div('pg-app-tabs',brand,div('pg-app-actions',open)))
    sections(nav,'epic')
    presetPane.hidden=true
    editor.append(div('rail-title pg-panel-chrome',h('h2','',icon('UserRound'),'Body')),
      ...Object.keys(bodyGroups).map(label=>div('pg-module-head opening-group',icon('ChevronRight'),span('section-title',label))))
    stage.append(div('stage-top pg-scene-head',icon('Box'),span('','Viewport')),div('viewport'))
    root.replaceChildren(header,layout,loading)
  }
  const progress=loading.querySelector('progress'),message=loading.querySelector('[role=status]')
  const retry=button('Try again',null,'RefreshCw','primary')
  retry.hidden=true
  loading.append(retry)
  return {
    status(text){message.textContent=text},
    wait(text,label){
      retry.lastElementChild.textContent=label
      message.textContent=text
      progress.hidden=true
      retry.hidden=false
      retry.focus()
      return new Promise(resolve=>{
        retry.onclick=()=>{
          retry.hidden=true
          progress.hidden=false
          resolve()
        }
      })
    },
    ready(){retry.remove()}
  }
}

async function characterFiles(report){
  let present=await nativeFiles(report)
  if(!present)return
  if(missingCharacter(present).length){
    const {characterSetup}=await import('../../app/character-setup.js')
    if(!(await characterSetup({startup:true}))?.coreReady)return
    present=await nativeFiles()
    if(!present||missingCharacter(present).length)throw Error('Check the local character installation and reconnect.')
  }
  return present
}

async function mount(present,sw){
  if(sw){
    const client=await packClientId()
    await handles(store=>store.put({native:true,name:'Companion',client,present},'pack'),'readwrite')
  }
  const bridge=servePack(sw)
  let direct
  function release(){
    bridge.release()
    direct?.close()
  }
  try{
    if(!sw){
      // Browser policy can disable service workers. Keep the grant in this
      // tab and reuse the exact same allowlist, hashes and package decoder.
      const {pagePack}=await import('./page-pack.js')
      direct=pagePack(present,bridge.read)
      usePageReader(direct)
    }
    const check=await packFetch('/api/humanoit/epic-tables',{cache:'no-store'})
    if(!check.ok||!check.headers.get('content-type')?.includes('application/json'))
      throw Error('Cannot read the character tables. Check Companion and try again.')
    const bytes=await check.arrayBuffer()
    if(direct)await direct.prepare(bytes)
    setPackVersion(await digest(bytes))
    mountPackages(present,true)
    return release
  }catch(error){
    release()
    usePageReader(null)
    throw error
  }
}

// Only a character workspace needs exclusive access. The project launcher
// can list local files without starting the service or acquiring this lock.
function activate(view){
  return new Promise((resolve,reject)=>{
    navigator.locks.request(workspaceLock,{ifAvailable:true},async lock=>{
      if(!lock)throw Error('Another Humanoit tab is using the editor. Close it and try again.')
      const sw=await controlPack()
      const present=await characterFiles(view.status)
      if(!present)return resolve(false)
      view.status('Loading character files…')
      const release=await mount(present,sw)
      window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()},{once:true})
      const hidden=new Promise(done=>window.addEventListener('pagehide',done,{once:true}))
      resolve(true)
      try{await hidden}finally{release()}
    }).catch(reject)
  })
}

export async function openWebWorkspace(entry){
  const view=showFrame(entry)
  for(;;){
    try{
      if(!isSecureContext||!navigator.locks)
        throw Error('Use a secure address or localhost in a browser with Web Locks support.')
      view.status('Checking character files…')
      if(await activate(view)){
        view.ready()
        return
      }
      await view.wait('The editor needs character files to open.','Review editor files')
    }catch(error){
      await view.wait(error.message||'Could not open the editor.','Try again')
    }
  }
}
