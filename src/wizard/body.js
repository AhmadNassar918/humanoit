import {pinned} from '../app/fit-targets.js'

const portrait=name=>['neck_01','neck_02','head'].includes(name)
const poseKeys=['angles','translations','poseOffsets']
const extras=['poseGround','fittedArms','footContact','keepRootHeight']

export function bodyInputs(s){
  const pins=Object.keys(s.targets??{}).filter(id=>pinned(s,id)).map(id=>'body.'+id)
  const offsets=poseKeys.flatMap(key=>Object.keys(s[key]??{}).map(name=>key+'.'+name))
  if(s.poseOffsets&&!Object.keys(s.poseOffsets).length)offsets.push('poseOffsets')
  for(const key of extras)if(s[key]!=null)offsets.push(key)
  if((s.amount??100)!==100)offsets.push('amount')
  if(!['t','relaxed',undefined].includes(s.pose))offsets.push('pose')
  return {pins,offsets,pose:s.pose??'unknown',amount:s.amount??100,
    keepPose:offsets.some(path=>!path.startsWith('angles.')||!portrait(path.slice(7)))}
}

export function bodyHints(ctx,nodes,files){
  const node=nodes.body
  if(!node||!ctx.s||!['ready','working','error'].includes(node.status))return
  const fitInputs=bodyInputs(ctx.s)
  if(files&&ctx.origin?.version&&ctx.origin.file?.endsWith('.humanoit'))
    Object.assign(fitInputs,{editToken:bodyEdit(ctx),expectedFile:ctx.origin.file})
  const constrained=fitInputs.pins.length||fitInputs.keepPose
  const nextStep=node.job?{label:'Body fit running',action:'Poll for results before editing.'}:
    ctx.supports?.size?{label:'Support locks active',action:'Ask the artist to release hand and foot support locks before fitting.'}:
    ctx.s.engine!=='epic'||ctx.fixed||ctx.s.rig?{label:'Body locked',action:'Open an editable, unrigged working copy.'}:
    node.outputs?.['fit-preview']||node.summary?.includes('artist pin')||node.summary?.includes('on working copy')?{label:'Review Body',action:'Compare the latest front and side with approved views. Check the back, wrists, fingers and feet. Correct arm angles with pose.upperarm_l.y and paired controls. Refresh fit-preview after edits.'}:
    constrained?{label:'Check inherited constraints',action:'Inspect fitInputs. Default fitPhotos keeps artist pins and custom stance. For a fresh T fit use refitOnCopy:true with fitInputs.editToken and expectedFile only on an authorized saved working copy. Enable project files and poll again if missing. This releases pins and resets body pose offsets in the active project. Preserve the original first.'}:
    {label:'Fit Body',action:'Use fitPhotos for Body in T stance. Read humanoit://body, humanoit://hands and humanoit://feet. Check signed widths and publish fit-preview with capture:{}.'}
  nodes.body={...node,fitInputs,nextStep}
}

// Only prepare the detached editor snapshot. Never reset the live project
// before landmarks, solve, cancellation and stale-state checks finish.
export function bodyCandidate(state,reset){
  const {pins,keepPose}=bodyInputs(state)
  if(keepPose&&!reset)return {poseChanged:false,released:0}
  const poseChanged=state.pose!=='t'||keepPose
  state.pose='t'
  state.amount=100
  let pinnedState
  if(reset){
    state.angles=Object.fromEntries(Object.entries(state.angles??{}).filter(([name])=>portrait(name)))
    state.translations={}
    state.poseOffsets=null
    for(const key of extras)delete state[key]
    if(pins.length)pinnedState={...state,targets:{...state.targets},fitTargets:{...state.fitTargets}}
    for(const pin of pins){
      const id=pin.slice(5)
      delete state.targets[id]
      if(state.fitTargets)delete state.fitTargets[id]
    }
    if(pins.length)state.solved=null
  }
  return {poseChanged,pinnedState,released:reset?pins.length:0}
}

export function applyStance(s,state){
  for(const key of ['pose','amount',...poseKeys,...extras]){
    if(Object.hasOwn(state,key))s[key]=state[key]
    else delete s[key]
  }
}

// Kept in this editor only. A wizard revision alone cannot distinguish
// tabs, a Save As or local changes to pins, pose and undo history.
const edits=new WeakMap()
export function bodyEdit(ctx){
  const {s,origin}=ctx,undo=ctx.undo?.at(-1)
  const signature=JSON.stringify([origin?.file,origin?.folderId,origin?.version,ctx.supports?.size,ctx.fixed,!!s.rig,
    s.engine,s.targets,s.fitTargets,s.pose,s.amount,...poseKeys.map(k=>s[k]),...extras.map(k=>s[k])])
  const old=edits.get(ctx)
  if(old?.project.deref()===s&&old.origin===origin&&old.undo?.deref()===undo&&old.signature===signature)return old.token
  const token=crypto.randomUUID()
  edits.set(ctx,{project:new WeakRef(s),origin,undo:undo&&new WeakRef(undo),signature,token})
  return token
}

export function checkBodyCopy(ctx,{nodeId,editToken,expectedFile},files,store){
  if(!files||!store||store.connected===false||ctx.origin?.folderId!==store.id)
    throw Error('Connect and authorize project files before refitting a copy.')
  if(nodeId!=='body'||!ctx.s||!ctx.origin?.version||!expectedFile?.endsWith('.humanoit')||
    expectedFile!==ctx.origin.file||editToken!==bodyEdit(ctx))
    throw Error('Working copy or body edits changed. Poll Body again and verify the saved copy before refitting.')
}
