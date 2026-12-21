import {BufferAttribute,BufferGeometry,DoubleSide,Matrix4,Mesh,MeshStandardMaterial,Quaternion,SkinnedMesh,Vector3} from 'three'
import {fiberState} from '../portrait/fiber-light.js'
import {faceRootLookup} from './fiber-roots.js'

export function fiberOutput(look){
  if(!look?.faceFidelity)return null
  return ['bake','both','none'].includes(look.fiberOutput)?look.fiberOutput:'strands'
}

// The GLB and the editable curves share an attachment on the UV-split body.
// A missing UV can still have a valid welded skin binding. Keep that binding
// and report the missing coordinate instead of sampling the atlas corner.
export function fiberBindings(body){
  const lookup=faceRootLookup(body),split=[]
  body.baseIndex.forEach((id,i)=>{split[id]??=i})
  return ({j,k,l,u,v,id})=>{
    const ref=lookup({j,k,l,u,v})
    const indices=ref?.indices??[split[j/3],split[k/3],split[l/3]]
    if(indices.some(index=>index==null)||!Number.isFinite(u+v)||Math.min(u,v,1-u-v)<-1e-5)
      throw Error('Invalid facial hair attachment. Refit the portrait and try again.')
    return {id,indices,weights:[1-u-v,u,v],uv:ref?[ref.u,ref.v]:null}
  }
}

// Copy the physical ribbon only. Viewport widening, diagnostic overlays,
// shader-only attributes and unused capacity must stay out of glTF and OBJ.
function ribbonGeometry(source,count,segments,matrix){
  const vertices=count*2*(segments+1),indices=count*segments*6
  if(!(segments>0)||source.index?.count<indices||!source.index)throw Error('Invalid facial hair ribbon.')
  const geometry=new BufferGeometry()
  geometry.setIndex(new BufferAttribute(source.index.array.slice(0,indices),1))
  for(const key of ['position','normal','color','uv']){
    const attr=source.attributes[key]
    if(!attr||attr.count<vertices)throw Error('Incomplete facial hair attribute '+key+'.')
    const array=attr.array.slice(0,vertices*attr.itemSize)
    if(key==='color')for(let i=0;i<array.length;i++)array[i]=Math.min(1,Math.max(0,array[i]))
    geometry.setAttribute(key,new BufferAttribute(array,attr.itemSize,attr.normalized))
  }
  return geometry.applyMatrix4(matrix)
}

// Interpolate the *exported* body weights (including the motion fit). Both
// edges and every point of a strand use the same palette. Extra weight sets
// are retained in multi-weight exports, within the body's attribute budget.
export function bindRoots(geometry,skin,bindings,stride){
  const palettes=[[skin.skinIndex,skin.skinWeight]]
  for(let i=1;skin['weights_'+i];i++)palettes.push([skin['joints_'+i],skin['weights_'+i]])
  const n=geometry.attributes.position.count,sets=[]
  let maximum=0
  for(const [r,{indices,weights}] of bindings.entries()){
    const blended=new Map()
    for(let i=0;i<3;i++){
      if(weights[i]<=0)continue
      for(const [joints,values] of palettes){
        for(let k=4*indices[i],end=k+4;k<end;k++){
          const w=values.array[k]*weights[i],bone=joints.array[k]
          if(w>0)blended.set(bone,(blended.get(bone)??0)+w)
        }
      }
    }
    const row=[...blended].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,palettes.length*4)
    const sum=row.reduce((s,pair)=>s+pair[1],0)
    if(!(sum>0))throw Error('No skin support for a facial hair root.')
    maximum=Math.max(maximum,row.length)
    for(let i=0;i<row.length;i++){
      const set=i>>2
      sets[set]??={ids:new Uint16Array(4*n),values:new Float32Array(4*n)}
      const {ids,values}=sets[set]
      for(let k=r*stride*4+i%4,end=(r+1)*stride*4;k<end;k+=4){
        ids[k]=row[i][0];values[k]=row[i][1]/sum
      }
    }
  }
  sets.forEach(({ids,values},i)=>{
    geometry.setAttribute(i?'joints_'+i:'skinIndex',new BufferAttribute(ids,4))
    geometry.setAttribute(i?'weights_'+i:'skinWeight',new BufferAttribute(values,4))
  })
  // A card may already have a wider joint palette from the generic rig.
  // Remove any unused tail so its old weights cannot survive rebinding.
  for(let i=Math.max(1,sets.length);geometry.attributes['weights_'+i];i++){
    geometry.deleteAttribute('joints_'+i)
    geometry.deleteAttribute('weights_'+i)
  }
  return maximum
}

// Cards retain their UV seams and authored shape. Each vertex uses the
// skin palette of its column root, including reduced and multi-weight rigs.
export function bindLashCards(geometry,body,skin,fit){
  const bindings=geometry.userData.lashBindings.map(fiberBindings(body))
  bindRoots(geometry,skin.attributes,bindings,1)
  fit?.add(geometry,skin.attributes,bindings,1)
  // BufferGeometry clones share userData with the live portrait.
  geometry.userData={...geometry.userData}
  delete geometry.userData.lashBindings
}

function triangleFrame(){
  const x=new Vector3(),y=new Vector3(),z=new Vector3(),basis=new Matrix4()
  return (a,b,c,q)=>{
    x.subVectors(b,a)
    z.crossVectors(x,y.subVectors(c,a))
    if(z.lengthSq()<1e-22)return false
    z.normalize();x.normalize();y.crossVectors(z,x)
    q.setFromRotationMatrix(basis.makeBasis(x,y,z))
    return true
  }
}

// A facial expression translates the follicle by its barycentric delta.
// Rotate the rest path about the follicle with the local triangle so the
// projecting tips move too. A collapsed edge can still carry translation.
function expressionDeltas(mesh,{bindings,stride,base}){
  const position=mesh.geometry.attributes.position
  const data=new Float32Array(position.count*3)
  const a=new Vector3(),b=a.clone(),c=a.clone(),da=a.clone(),db=a.clone(),dc=a.clone()
  const root=a.clone(),move=a.clone(),point=a.clone(),local=a.clone()
  const q=new Quaternion(),rest=q.clone(),frame=triangleFrame()
  return target=>{
    data.fill(0)
    for(let i=0;i<bindings.length;i++){
      const {indices:[j,k,l],weights:[s,t,u]}=bindings[i]
      da.fromBufferAttribute(target,j);db.fromBufferAttribute(target,k);dc.fromBufferAttribute(target,l)
      if(!(da.lengthSq()+db.lengthSq()+dc.lengthSq()))continue
      a.fromBufferAttribute(base,j);b.fromBufferAttribute(base,k);c.fromBufferAttribute(base,l)
      root.copy(a).multiplyScalar(s).addScaledVector(b,t).addScaledVector(c,u)
      move.copy(da).multiplyScalar(s).addScaledVector(db,t).addScaledVector(dc,u)
      if(frame(a,b,c,rest)&&frame(a.add(da),b.add(db),c.add(dc),q))q.multiply(rest.invert())
      else q.identity()
      for(let v=i*stride;v<(i+1)*stride;v++){
        point.fromBufferAttribute(position,v).sub(root)
        local.copy(point).applyQuaternion(q).sub(point).add(move)
        if(local.lengthSq()>1e-16)local.toArray(data,3*v)
      }
    }
    return data
  }
}

// Dense expression arrays for a full beard and fuzz can reach hundreds of
// megabytes. Emit standard sparse glTF targets one at a time, retaining only
// active rows. Keep the ordinary Three.js track names and weights.
const shapes=new WeakMap()
function sparseTarget(writer,data){
  const count=data.length/3,wide=count>65535
  const min=[0,0,0],max=[0,0,0]
  let n=0
  for(let k=0;k<data.length;k+=3)if(data[k]||data[k+1]||data[k+2])n++
  if(n*(wide?16:14)>=data.byteLength)return writer.processAccessor(new BufferAttribute(data,3))
  n=Math.max(1,n)
  const ids=wide?new Uint32Array(n):new Uint16Array(n),values=new Float32Array(n*3)
  for(let k=0,i=0;k<data.length;k+=3)if(data[k]||data[k+1]||data[k+2]){
    ids[i]=k/3
    for(let j=0;j<3;j++){
      const x=data[k+j]
      min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x)
      values[3*i+j]=x
    }
    i++
  }
  const view=(array,size,type)=>writer.processBufferView(new BufferAttribute(array,size),type,0,n).id
  const componentType=wide?5125:5123
  const sparse={count:n,indices:{bufferView:view(ids,1,componentType),componentType},values:{bufferView:view(values,3,5126)}}
  return writer.json.accessors.push({count,type:'VEC3',componentType:5126,min,max,sparse})-1
}
export function writeFiberMorphs(writer,mesh,definition){
  const layout=shapes.get(mesh)
  if(!layout)return
  const deltas=expressionDeltas(mesh,layout)
  const targets=layout.targets.map(target=>({POSITION:sparseTarget(writer,deltas(target))}))
  for(const primitive of definition.primitives)primitive.targets=targets
}

export function facialHairExport(look,body,skin,skeleton,bind,fit){
  const mode=fiberOutput(look)
  if(!mode)return
  const manifest={version:1,output:mode,bind,layers:[],
    shading:'Standard PBR ribbons with linear vertex color and opacity. Fiber lighting stays in Humanoit.',
    maps:mode==='both'?'Separate Face textures export. Use the groom composite only after hiding corresponding ribbons.':undefined}
  let resolve
  function collect(obj,matrix){
    const {layer,roots,segments,verticesPerStrand,shaved,shavedRoots}=obj.userData.faceFibers
    if(mode==='none')return
    const count=shaved?0:roots.length
    // OBJ has no atlas, so retain the physical surface in that path.
    const projected=skeleton&&mode==='bake'&&layer!=='lashes'
    const retained=shavedRoots?.length??(shaved?roots.length:0)
    const info={layer,count,shaved:retained,
      representation:count?(projected?'atlas':'ribbons'):retained?'roots':'none'}
    manifest.layers.push(info)
    if(!count||projected)return
    if(verticesPerStrand!==2*(segments+1))throw Error('Facial hair binding and ribbon size disagree.')
    fiberState(obj)?.pose?.sync()
    const geometry=ribbonGeometry(obj.geometry,count,segments,matrix)
    const color=geometry.attributes.color
    const transparent=obj.material.opacity<1||color.itemSize===4&&color.array.some((v,i)=>i%4===3&&v<1)
    const material=new MeshStandardMaterial({name:obj.name,vertexColors:true,transparent,
      roughness:obj.material.roughness,opacity:obj.material.opacity,side:DoubleSide})
    const mesh=skeleton?new SkinnedMesh(geometry,material):new Mesh(geometry,material)
    mesh.name=obj.name
    mesh.userData.faceHair=info
    if(skeleton){
      resolve??=fiberBindings(body)
      const bindings=roots.map(resolve)
      info.missingUV=bindings.filter(x=>!x.uv).length
      info.maxInfluences=bindRoots(geometry,skin.attributes,bindings,verticesPerStrand)
      fit?.add(geometry,skin.attributes,bindings,verticesPerStrand)
      mesh.bind(skeleton,new Matrix4())
      const targets=skin.morphAttributes.position
      if(targets?.length){
        mesh.morphTargetDictionary=Object.fromEntries(targets.map((a,i)=>[a.name,i]))
        mesh.morphTargetInfluences=targets.map(()=>0)
        shapes.set(mesh,{bindings,stride:verticesPerStrand,base:skin.attributes.position,targets})
        info.expressions=targets.length
      }
    }
    return mesh
  }
  return {collect,manifest}
}
