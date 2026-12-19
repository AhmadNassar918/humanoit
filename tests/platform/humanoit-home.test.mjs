import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,win32} from 'node:path'
import {fileURLToPath} from 'node:url'
import {zipSync,strToU8} from 'fflate'
import {absoluteRoot,companionPaths,humanoitPaths} from '../../services/humanoit-home.mjs'
import {nativeRuntime} from '../../companion/native.mjs'

async function home(t){
  const dir=await mkdtemp(join(tmpdir(),'Humanoit home '))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  return dir
}
const mac=(dir,env={})=>humanoitPaths({home:dir,env,platform:'darwin',arch:'arm64'})
// Saved projects and provider keys belong to the user, not the installation.
const personal=['projects','settings']
const installed=paths=>Object.entries(paths).filter(([key])=>!personal.includes(key))
const file=path=>fileURLToPath(new URL(path,import.meta.url))

test('everything Companion installs defaults to ~/Humanoit',async t=>{
  const dir=await home(t),root=join(dir,'Humanoit'),p=mac(dir)
  assert.equal(p.root,root)
  for(const [key,value] of installed(p))assert(value.startsWith(root),key+' is outside the root: '+value)
  assert.equal(p.releases,join(root,'Companion'))
  assert.equal(p.connections,join(root,'PrivateAssets/Companion/connections.json'))
  assert.equal(p.projects,join(root,'Projects'))
  assert.equal(p.settings,join(dir,'Library/Application Support/Humanoit'))
  assert.equal(p.safeHair,join(root,'Runtimes/safe-hair/v1-arm64'))
  assert.equal(p.cloth,join(root,'Runtimes/cloth-bake'))
  assert.deepEqual(companionPaths(dir,{}),{pack:join(root,'PrivateAssets/Companion/Imported'),
    root:join(root,'PrivateAssets/Companion/Packages'),source:join(root,'PrivateAssets/Epic')})
})

test('HUMANOIT_HOME moves every installed location and never falls back to older folders',async t=>{
  const dir=await home(t),custom=join(dir,'Elsewhere')
  mkdirSync(join(dir,'Library/Application Support/Humanoit/safe-hair'),{recursive:true})
  mkdirSync(join(dir,'.local/share/ultrahuman/cloth-bake'),{recursive:true})
  const p=mac(dir,{HUMANOIT_HOME:custom})
  for(const [key,value] of installed(p))assert(value.startsWith(custom),key+' is outside the root: '+value)
  assert.equal(companionPaths(dir,{HUMANOIT_HOME:custom}).root,join(custom,'PrivateAssets/Companion/Packages'))
})

test('projects and provider keys stay put whatever HUMANOIT_HOME says',async t=>{
  const dir=await home(t)
  const places={
    darwin:{env:{},settings:join(dir,'Library/Application Support/Humanoit')},
    linux:{env:{},settings:join(dir,'.config/humanoit')},
    win32:{env:{LOCALAPPDATA:'C:\\Users\\Test\\AppData\\Local'},home:'C:\\Users\\Test',
      settings:'C:\\Users\\Test\\AppData\\Local\\Humanoit',moved:'D:\\Apps\\Humanoit'}
  }
  for(const [platform,{env,settings,home:base=dir,moved=join(dir,'Elsewhere')}] of Object.entries(places)){
    const path=platform==='win32'?win32:{join}
    const at=extra=>humanoitPaths({home:base,env:{...env,...extra},platform,arch:'x64',exists:()=>false})
    for(const p of [at({}),at({HUMANOIT_HOME:moved}),at({HUMANOIT_HOME:path.join(moved,'Again')})]){
      assert.equal(p.projects,path.join(base,'Humanoit','Projects'),platform)
      assert.equal(p.settings,settings,platform)
    }
  }
})

// The real services, each in its own process, as after moving the install folder.
test('changing the install folder still finds the same projects and keys',async t=>{
  const dir=await home(t),project=join(dir,'project.humanoit')
  writeFileSync(project,zipSync({'project.json':strToU8(JSON.stringify({name:'Arpi',preset:'asian'}))}))
  const script=`
    import {createServer} from 'node:http'
    import {readFileSync} from 'node:fs'
    import {keyStore} from ${JSON.stringify(new URL('../../services/api-keys.mjs',import.meta.url).href)}
    import {projectMiddleware} from ${JSON.stringify(new URL('../../services/projects.mjs',import.meta.url).href)}
    const [save]=process.argv.slice(1),keys=keyStore()
    if(save)keys.save({gemini:'test-gemini'})
    const server=createServer(projectMiddleware())
    await new Promise(done=>server.listen(0,'127.0.0.1',done))
    const base='http://127.0.0.1:'+server.address().port,headers={'X-Humanoit':'projects',Origin:base}
    if(save){
      const r=await fetch(base+'/?file=Arpi.humanoit',{method:'POST',body:readFileSync(save),
        headers:{...headers,'Content-Type':'application/octet-stream'}})
      if(!r.ok)throw Error(await r.text())
    }
    const {projects}=await (await fetch(base+'/',{headers})).json()
    console.log(JSON.stringify({keys:keys.read(),projects:projects.map(p=>p.file)}))
    server.close()`
  const run=(extra,...args)=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',script,...args],{encoding:'utf8',
    env:{PATH:process.env.PATH,SYSTEMROOT:process.env.SYSTEMROOT,HOME:dir,USERPROFILE:dir,
      LOCALAPPDATA:join(dir,'AppData','Local'),XDG_CONFIG_HOME:join(dir,'.config'),...extra}}))
  const saved={keys:{gemini:'test-gemini'},projects:['Arpi.humanoit']}
  const first=join(dir,'Install one'),second=join(dir,'Install two')
  assert.deepEqual(run({HUMANOIT_HOME:first},project),saved)
  assert.deepEqual(run({HUMANOIT_HOME:second}),saved)
  assert.deepEqual(run({}),saved)
  // Neither install folder received them, so removing one loses nothing.
  assert(!existsSync(first)&&!existsSync(second))
  assert(existsSync(join(dir,'Humanoit','Projects','Arpi.humanoit')))
})

test('a relative HUMANOIT_HOME is rejected, never resolved against the current folder',async t=>{
  const dir=await home(t)
  for(const value of ['relative','./Humanoit','../Humanoit','~/Humanoit']){
    assert.throws(()=>mac(dir,{HUMANOIT_HOME:value}),/HUMANOIT_HOME requires an absolute path/,value)
    assert.throws(()=>companionPaths(dir,{HUMANOIT_HOME:value}),/HUMANOIT_HOME requires an absolute path/,value)
  }
  // On Windows a path without a drive or share depends on the current drive.
  for(const value of ['Humanoit','\\Humanoit','C:Humanoit','/Humanoit'])assert(!absoluteRoot(value,'win32'),value)
  for(const value of ['C:\\Humanoit','d:/Humanoit','\\\\server\\share\\Humanoit'])assert(absoluteRoot(value,'win32'),value)
  assert.throws(()=>humanoitPaths({home:'C:\\Users\\Test',env:{HUMANOIT_HOME:'\\Humanoit'},platform:'win32',exists:()=>false}),/absolute path/)
})

// Every entry point that can write stops first and leaves the folder it ran in empty.
test('setup and install entry points stop on a relative HUMANOIT_HOME before writing files',{skip:process.platform==='win32'},async t=>{
  const dir=await home(t),cwd=join(dir,'cwd')
  mkdirSync(cwd)
  const env={PATH:process.env.PATH,HOME:dir,TMPDIR:dir,HUMANOIT_HOME:'relative'}
  const entries={
    'companion/install.mjs':[process.execPath,file('../../companion/install.mjs')],
    'companion/main.mjs':[process.execPath,file('../../companion/main.mjs')],
    'scripts/cloth-bake/setup.sh':['/bin/sh',file('../../scripts/cloth-bake/setup.sh')]
  }
  for(const [name,[program,...args]] of Object.entries(entries)){
    const result=spawnSync(program,args,{cwd,env,encoding:'utf8',timeout:60000})
    assert.notEqual(result.status,0,name)
    assert.match(result.stderr,/HUMANOIT_HOME requires an absolute path/,name)
    assert.deepEqual(readdirSync(cwd),[],name)
    assert.deepEqual(readdirSync(dir),['cwd'],name)
  }
})

test('explicit overrides keep their meaning',async t=>{
  const dir=await home(t),env={HUMANOIT_PACKAGES_ROOT:'/packs',HUMANOIT_EPIC_ROOT:'/epic',FORMA_NEDO_HOME:'/nedo'}
  const p=mac(dir,env)
  assert.equal(p.models,'/packs')
  assert.equal(p.epic,'/epic')
  assert.equal(p.cloth,'/nedo')
  assert.deepEqual(companionPaths(dir,env),{pack:'/epic',root:'/packs'})
  assert.equal(companionPaths(dir,{HUMANOIT_IMPORT_ROOT:'/import'}).source,'/import')
  assert.equal(nativeRuntime({home:dir,env:{FORMA_NEDO_HOME:'/nedo'}}).root,'/nedo')
})

test('existing installations keep using older folders until the new one exists',async t=>{
  const dir=await home(t),root=join(dir,'Humanoit')
  const appData=join(dir,'Library/Application Support/Humanoit')
  const legacy={
    cloth:join(dir,'.local/share/ultrahuman/cloth-bake'),
    clothNative:join(dir,'.cache/forma/cloth'),
    hairJobs:join(dir,'.forma/hair-jobs'),
    logs:join(dir,'Library/Logs/Humanoit')
  }
  for(const path of Object.values(legacy))mkdirSync(path,{recursive:true})
  mkdirSync(join(appData,'safe-hair'),{recursive:true})
  const old=mac(dir)
  for(const [key,path] of Object.entries(legacy))assert.equal(old[key],path,key)
  assert.equal(old.safeHair,join(appData,'safe-hair/v1-arm64'))
  for(const path of ['Runtimes/cloth-bake','Runtimes/safe-hair','Caches/cloth-native',
    'PrivateAssets/Companion/hair-jobs','Logs']){
    mkdirSync(join(root,path),{recursive:true})
  }
  const current=mac(dir)
  for(const key of Object.keys(legacy))assert(current[key].startsWith(root),key)
  assert.equal(current.safeHair,join(root,'Runtimes/safe-hair/v1-arm64'))
})

test('Windows keeps its LOCALAPPDATA folders and uses the profile folder for new installs',()=>{
  const home='C:\\Users\\Test',local='C:\\Users\\Test\\AppData\\Local'
  const present=new Set([win32.join(local,'Humanoit','cloth-bake')])
  const p=humanoitPaths({home,env:{LOCALAPPDATA:local},platform:'win32',arch:'x64',exists:path=>present.has(path)})
  assert.equal(p.root,'C:\\Users\\Test\\Humanoit')
  assert.equal(p.cloth,win32.join(local,'Humanoit','cloth-bake'))
  assert.equal(p.settings,win32.join(local,'Humanoit'))
  assert.equal(p.safeHair,'C:\\Users\\Test\\Humanoit\\Runtimes\\safe-hair\\v1-x64')
  const fresh=humanoitPaths({home,env:{LOCALAPPDATA:local},platform:'win32',arch:'x64',exists:()=>false})
  assert.equal(fresh.cloth,'C:\\Users\\Test\\Humanoit\\Runtimes\\cloth-bake')
})

test('cloth processes write their caches under the data root',async t=>{
  const dir=await home(t),root=join(dir,'Humanoit')
  const {env}=nativeRuntime({home:dir,env:{},platform:'darwin',arch:'arm64'}).bakeCommand('metal').options
  assert.equal(env.HUMANOIT_HOME,root)
  assert.equal(env.WARP_CACHE_PATH,join(root,'Caches/warp'))
  assert.equal(env.HUMANOIT_CLOTH_CACHE,join(root,'Caches/cloth-native'))
})

// setup.sh sources paths.sh. It must agree with the JS in every case.
test('the cloth setup script resolves the same locations as Companion',{skip:process.platform==='win32'},async t=>{
  const dir=await home(t)
  const script=new URL('../../scripts/cloth-bake/paths.sh',import.meta.url).pathname
  const shell=env=>Object.fromEntries(execFileSync('/bin/sh',['-c','. "$0"; printf "%s\\n" "$root" "$UV_CACHE_DIR" "$UV_PYTHON_INSTALL_DIR" "$WARP_CACHE_PATH" "$HUMANOIT_CLOTH_CACHE"',script],
    {env:{PATH:process.env.PATH,HOME:dir,...env},encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim().split('\n').map((value,i)=>[i,value]))
  const check=env=>{
    const p=humanoitPaths({home:dir,env})
    assert.deepEqual(shell(env),{0:p.cloth,1:p.uvCache,2:p.python,3:p.warpCache,4:p.clothNative},JSON.stringify(env))
  }
  check({})
  check({HUMANOIT_HOME:join(dir,'custom')})
  check({FORMA_NEDO_HOME:join(dir,'nedo')})
  mkdirSync(join(dir,'.local/share/ultrahuman/cloth-bake'),{recursive:true})
  mkdirSync(join(dir,'.cache/forma/cloth'),{recursive:true})
  check({})
  check({HUMANOIT_HOME:join(dir,'custom')})
  mkdirSync(join(dir,'Humanoit/Runtimes/cloth-bake'),{recursive:true})
  check({})
  assert.throws(()=>shell({HUMANOIT_HOME:'relative'}),/HUMANOIT_HOME requires an absolute path/)
})
