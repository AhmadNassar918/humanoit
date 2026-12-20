// Verify immutable spans against a small schema before passing views of the
// user's own document to the body and face readers. The schema contains
// lengths and hashes, never an executable behavior layer or source mesh.
import {Reader,requireDNA} from './format.js'
import {fingerprint} from '../state/source.js'
import {converted} from '../character/compatibility.js'
import {visitGroups} from './rig.js'

async function match(data,pin){
  return pin?.length===data.length&&pin.hash===await fingerprint(data)
}
async function check(data,pin){
  requireDNA(await match(data,pin),'Incompatible rig or mesh layout.')
  return data
}
function layersFor(t,layers,keys){
  return Promise.all(keys.map(async key=>{
    const layer=layers.get(key)
    requireDNA(layer?.revision===t.parts[key],'Unsupported '+key+' revision.')
    if(key==='jbmd'&&t.shortJbmd&&await match(layer.payload,t.shortJbmd))t.shortJbmd=layer.payload
    else t[key]=await check(layer.payload,t[key])
  }))
}
function geometry(t,layers,variant,fixed){
  const r=new Reader(layers.get('geom').payload),face=variant==='face',checks=[]
  const count=face?t.meshes.length:4
  r.expect(count,'mesh')
  for(let i=0;i<count;i++){
    const part=new Reader(r.take(r.u32()))
    const n=face?t.meshes[i].count:variant==='body'?t.bodyCounts[i]:t.counts[i]
    for(const key of face?['uv'+i,'topology'+i]:[variant+i+'UV',variant+i+'Topology']){
      part.take(12+12*n)
      const pin=t[key],data=part.take(pin.length)
      if(!fixed)checks.push(check(data,pin))
      t[key]=data
    }
  }
  r.done()
  return Promise.all(checks)
}
export async function faceImportLayout(layers){
  const t={...await converted('face-schema')}
  const bytes=layers.get('defn').payload
  const prefix=bytes.subarray(0,bytes.length-6*(870*4+4))
  const key=prefix.length===t.definition.length?'definition':'originalPrefix'
  t[key]=await check(prefix,t[key])
  await Promise.all([geometry(t,layers,'face'),layersFor(t,layers,['bhvr','mlbh','rbfb','rbfe','jbmd','twsw'])])
  return t
}
export async function bodyImportLayout(layers,schema,fixed){
  const t={...schema}
  const bytes=layers.get('defn').payload,prefix=bytes.subarray(0,bytes.length-6*(342*4+4))
  let variant=fixed?'combined':null
  if(!fixed){
    const hash=await fingerprint(prefix)
    for(const [id,options] of Object.entries(t.prefixes))
      if(options.some(p=>p.length===prefix.length&&p.hash===hash))variant=id
    requireDNA(variant,'Unknown body definition.')
    await layersFor(t,layers,['mlbh','rbfe','jbmd','twsw'])
    const behavior=layers.get('bhvr').payload
    requireDNA(behavior.length===t.behavior.length,'Invalid behavior length.')
    const shape=behavior.slice()
    visitGroups(shape,(_r,_c,k)=>shape.fill(0,k,k+4))
    await check(shape,t.behavior)
    t.bhvr=behavior
    const rbf=layers.get('rbfb').payload
    if(await match(rbf,t.rbfb))t.rbfb=rbf
    else{
      // A posed body may have rotated the joint targets. Rebuild only those
      // spans using the active rig before checking the reference digest.
      const {drivers}=await import('../posing/solver-data.js')
      const base=rbf.slice(),view=new DataView(base.buffer)
      requireDNA(t.targets?.length===drivers.length&&base.length===t.rbfb.length,'Unknown pose mapping.')
      for(const [i,row] of t.targets.entries()){
        const values=drivers[i][6]
        requireDNA(values.length===row.samples*4,'Unsupported driver.')
        for(let j=0;j<values.length;j++)view.setFloat32(row.offset+4*j,values[j])
      }
      t.rbfb=await check(base,t.rbfb)
    }
  }
  t.checkedVariant=variant
  for(let i=1;i<4;i++)t['bodyIndex'+i]={length:t.bodyCounts[i]}
  await geometry(t,layers,variant,fixed)
  return t
}
