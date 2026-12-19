import {readRuntime} from '../../epic/package-reader.js'
import {readGLB,readOBJ} from '../../conform/geometry.js'
import {readEpic} from '../../epic/archive.js'
import {prepare,register,targetSurface} from './surface.js'
import {fitSurface} from './fit.js'
import {reviewHeadFit} from './head-review.js'
import {overview} from './overview.js'
import {fingerprint} from '../../state/source.js'

let g,sha256
const say=message=>postMessage({message})
onmessage=async({data:{file,base,points,doc,turn,direct,fitBite,review}})=>{
  try{
    if(file){
      globalThis.conformRoot=base
      say('Reading triangles…')
      const bytes=new Uint8Array(await file.arrayBuffer())
      sha256=globalThis.crypto?.subtle?await fingerprint(bytes):undefined
      g=prepare(bytes[0]===103?readGLB(bytes,{scan:true}):readOBJ(bytes))
    }
    if(!points){
      if(turn){g=prepare({positions:g.attributes.position.array,triangles:g.index.array},turn)}
      const rgba=overview(g)
      postMessage({rgba,sha256},[rgba.buffer])
      return
    }
    say('Loading the face rig…')
    // The scan preview works before character packages are installed.
    const [{loadHead},{previewBody}]=await Promise.all([
      import('../../head/index.js'),import('../preview-body.js')
    ])
    const data=await readEpic({bytes:await readRuntime('epic/form-v1.bin')})
    const head=await loadHead(data,{bytes:await readRuntime('head/model-v1.bin')})
    if(!head.hasIdentity(doc.head.preset))throw Error('Select a built-in identity before fitting.')
    if(direct)await head.enableCreator()
    const positions=doc.restPositions??(doc.previewBody==='asian'?await previewBody(data):data.anchor)
    const pose=settings=>head.apply({positions},settings).positions
    // Registration is read-only. Keep the decoded mesh available for a
    // corrected mark. Once targetSurface runs the original is consumed.
    const current=pose(doc.head)
    let registration
    try{registration=await register(g,current,points)}
    catch(error){postMessage({markError:error.message});return}
    say('Indexing the aligned face…')
    const bvh=targetSurface(g,registration)
    const args={data,pose,head:doc.head,bvh,fitBite,rig:head}
    const fit=fitSurface({...args,onStep:entry=>postMessage({entry})})
    postMessage({fit:review?reviewHeadFit(args,fit,review,say):fit,rms:registration.rms})
  }catch(e){postMessage({error:e.message})}
}
