import {Box3} from 'three'
import {packWardrobe} from '../clothing/wardrobe.js'
import {hasClothing} from '../clothing/visibility.js'
import {CommandError} from '../automation/errors.js'
import {isPiece,isApparel,apparelNextStep} from './apparel.js'

// Keep fingerprints in the editor. Property insertion order can change on
// reopening a project. Array order (panels, layer stack, etc.) is meaningful.
async function digest(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value,(_,v)=>{
    if(!v||typeof v!=='object'||Array.isArray(v)||ArrayBuffer.isView(v))return v
    return Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]]))
  }))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}
function surface(s,look){
  const files=['body','face','groom','outer','bottom','head'].map(k=>s.attachments?.[k]?.id)
  const lights=Object.fromEntries(Object.entries(look).filter(([k])=>
    /^(light|key|fill|rim|edge|point|ambient|backdrop|floor|polishStrip|pipeline|realisticShading|renderStyle|exposure)/.test(k)))
  return [s.engine,s.preset,s.targets,s.blend,s.custom,s.bodyDelta,s.clean,s.detail,s.layers,files,
    s.digits,s.dynamics,s.correctives,s.pose,s.amount,s.angles,s.translations,s.poseOffsets,s.poseGround,s.keepRootHeight,
    s.footContact,s.fittedArms,s.head,look.hair,look.groom,look.hairColor,look.clothing,look.shade,lights,
    look.sideArmPose,look.skirt,look.stockings,look.outer,look.bottom,look.head,look.top,look.shorts]
}

// A rigid attachment uses joint-local coordinates. A project garment uses
// absolute millimetres in the fitting pose. Compare their actual worn meshes
// in metres, never source coordinates, garment names or worker-supplied ROIs.
function wornHeights(ctx,items){
  const heights=new Map()
  const root=ctx.stage?.figure?.group
  if(!root?.isObject3D||ctx.loading||ctx.pending||ctx.motion?.active||ctx.motion?.dynamic||
    ctx.footLift?.active||ctx.clothing?.pattern||ctx.stage.reference)return heights
  for(const item of items){
    if(item.pattern||item.drape||!['projectGarment','projectProp'].includes(item.type))continue
    const group=root.children.find(g=>g.visible&&g.userData.ultrahumanGarment?.id===item.id)
    if(group?.userData.ultrahumanGarment.type!==item.type)continue
    group.updateWorldMatrix(true,false)
    const bounds=new Box3().setFromObject(group,true)
    if(!bounds.isEmpty()&&Number.isFinite(bounds.max.y-bounds.min.y))heights.set(item,bounds)
  }
  return heights
}

// During review every visible layer can obscure the subject. After approval
// the apron may be added over the dress, whose fit still depends on layers
// beneath it. The assembled outfit must then pass a fresh full-stack review.
export function apparelBindings(ctx,nodes){
  const s=ctx.s??{},look=s.look??{},items=(s.wardrobe?.items??[]).filter(i=>i.visible!==false)
  const refs=nodes.previews.outputs
  const legacyClothing=look.clothing!==false&&hasClothing({...s,look,wardrobe:undefined})
  let base
  let heights
  const keys=new Map()
  function layerKey(item){
    if(!keys.has(item)){
      const {region,name,...layer}=item
      const packed=packWardrobe({items:[layer]})
      keys.set(item,digest(item.type==='sandTop'?[packed,'measured-chest-1']:packed))
    }
    return keys.get(item)
  }
  return async function binding(node,ids=node.apparel?.layerIds){
    if(!isApparel(node.id))throw new CommandError('Choose Clothing or an apparel piece.')
    const parent=node.id==='clothing'
    const declared=ids??(parent?items.map(i=>i.id):undefined)
    if(!declared||!parent&&!declared.length)throw new CommandError('Send apparelBrief with the worn layer ID before previewing this piece.')
    const layers=items.filter(i=>declared.includes(i.id))
    if(layers.length!==declared.length||items.length&&(look.clothing===false||s.engine==='momentum')||
      parent&&layers.length!==items.length)
      throw new CommandError('Show the declared layers. Match the Clothing brief to all visible layers.')
    const layerIds=layers.map(i=>i.id)
    base??=digest([surface(s,look),refs['dressed-front'],refs['dressed-side']])
    // Snapshot the geometry and the wardrobe together, before yielding to
    // a possible pose change or an asynchronous layer replacement.
    if(!parent)heights??=wornHeights(ctx,items)
    const keys=await Promise.all(items.map(layerKey))
    const common=[await base,node.id,layerIds]
    const stamp=await digest([...common,keys])
    const first=items.indexOf(layers[0])
    const dependencyStamp=first>0?await digest([...common,keys.slice(first)]):stamp
    const result={stamp,dependencyStamp,layerIds,motion:layers.some(i=>!!i.pattern||i.type==='projectGarment'),legacyClothing:parent&&legacyClothing}
    if(parent||!layers.every(layer=>heights.get(layer)))return result
    // Only independent, widely separated project pieces can be omitted.
    // Keep a generous 15 cm margin for movement. Unknown, sewn, baked and
    // coverage-changing supports retain their original stack dependency.
    const relevant=keys.slice(first).filter((_,i)=>{
      const item=items[first+i],box=heights.get(item)
      if(!box||item.baseCoverage||layers.includes(item))return true
      return layers.some(layer=>{
        const other=heights.get(layer)
        return box.max.y+.15>=other.min.y&&other.max.y+.15>=box.min.y
      })
    })
    result.fitStamp=await digest([...common,'worn-fit-1',relevant])
    return result
  }
}

function matches(node,live){
  if(!live)return false
  if(isPiece(node.id)&&node.status==='approved'&&node.apparel.dependencyStamp)
    return node.apparel.dependencyStamp===live.dependencyStamp||
      !!node.apparel.fitStamp&&!node.apparel.draft&&node.apparel.fitStamp===live.fitStamp
  return node.apparel.stamp===live.stamp
}

// Upgrade legacy decisions only on an existing wizard write and only while
// the entire original support stack still verifies. Never re-sign stale work.
export async function retainVerifiedFits(ctx,nodes){
  let binding
  for(const node of Object.values(nodes)){
    const a=node.apparel
    if(!isPiece(node.id)||node.status!=='approved'||!a?.dependencyStamp||a.fitStamp||a.draft||
      !ctx.s?.wardrobe?.items?.some(i=>a.layerIds?.includes(i.id)&&['projectGarment','projectProp'].includes(i.type)))continue
    binding??=apparelBindings(ctx,nodes)
    try{
      const live=await binding(node)
      if(live.fitStamp&&a.dependencyStamp===live.dependencyStamp)
        node.apparel={...a,fitStamp:live.fitStamp}
    }catch(error){if(!(error instanceof CommandError))throw error}
  }
}

export async function apparelHints(ctx,nodes){
  const binding=apparelBindings(ctx,nodes)
  for(const node of Object.values(nodes)){
    if(!isApparel(node.id))continue
    const a=node.apparel
    if(a?.stamp){
      let live
      try{live=await binding(node)}
      catch(error){if(!(error instanceof CommandError))throw error}
      if(!matches(node,live)){
        const action=['approved','review','done'].includes(node.status)?
          'Restart '+node.title+' and renew the garment evidence before proceeding.':
          'Check the visible layers and renew apparelBrief and evidence for this version.'
        nodes[node.id]={...node,nextStep:{label:'Outfit changed',action},
          apparel:{...a,verdict:a.verdict==='PASS'?'UNVERIFIED':a.verdict,proofs:a.proofs.map(p=>({...p,stale:true}))}}
        continue
      }
    }
    const nextStep=apparelNextStep(nodes,node)
    if(nextStep)nodes[node.id]={...node,nextStep}
  }
}

export async function bindApparel(ctx,nodes,event){
  const node=nodes[event.nodeId]
  const parent=node.id==='clothing'
  if(ctx.motion?.active||ctx.motion?.dynamic||ctx.clothing?.pattern||ctx.pending||ctx.loading)
    throw new CommandError('Return to the idle fitted character before checking apparel.')
  const binding=apparelBindings(ctx,nodes)
  const refresh=event.type==='apparelBrief'||parent&&event.type==='fitPreview'
  const live=await binding(node,refresh?event.layerIds:node.apparel?.layerIds)
  const deciding=event.type==='approve'||event.type==='progress'||event.type==='apparelVerdict'&&event.verdict==='PASS'
  if(parent&&(deciding||event.type==='acceptDraft'))for(const other of Object.values(nodes)){
    if(isPiece(other.id)&&other.apparel?.stamp&&other.status==='approved'&&!matches(other,await binding(other)))
      throw new CommandError(other.title+' changed after approval. Recheck the garment before reviewing Clothing.')
  }
  if(deciding)for(const id of live.layerIds){
    const item=ctx.s.wardrobe.items.find(i=>i.id===id)
    if(item.pattern&&(!item.drape||!ctx.clothing?.baked?.(id,{currentPose:true})))
      throw new CommandError('Bake the current sewn layer in this pose before signing off: '+id)
  }
  return {...event,...live}
}

// Revalidate at both downstream handoffs and at the artist's final click.
// An explicit draft is still bound to exactly what the artist accepted.
export async function ensureApprovedOutfit(ctx,nodes){
  const node=nodes.clothing
  if(node.status!=='approved'||!node.apparel?.stamp)return
  const live=await bindApparel(ctx,nodes,{type:node.apparel.draft?'acceptDraft':'approve',nodeId:node.id})
  if(!matches(node,live))throw new CommandError('Outfit changed after approval. Restart Clothing and recheck the current outfit.')
}
