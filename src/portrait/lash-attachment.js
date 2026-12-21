import {Matrix4,Vector3} from 'three'
import {lids,lidRims} from './cornea.js'
import {lerp,sat} from './surface.js'

// A coupled body can reposition local facial landmarks after the head
// solve. Read just the rendered margins back into portrait space so that
// roots and exported skin bindings coincide at every head scale.
export function movingLids(){
  const inverse=new Matrix4(),v=new Vector3()
  const ids=[...new Set([...lids.flat(2),...lidRims.flat()])]
  const rim=new Float32Array(3*(Math.max(...ids)+1))
  return (positions,matrix)=>{
    inverse.copy(matrix).invert()
    for(const id of ids)v.fromArray(positions,id*3).applyMatrix4(inverse).toArray(rim,id*3)
    return rim
  }
}

// Bind in the neutral frame. Looking up the nearest eyelid by animated X
// makes follicles slide sideways and can switch rows near a closed eye.
export function lashBinding({anchor,triangles},{strips,lashBase}){
  const edges=new Map()
  for(const row of lids.flat())for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i]
    edges.set(Math.min(a,b)*anchor.length+Math.max(a,b),-1)
  }
  // The third vertex has zero weight but supplies a local frame for rig
  // export. Prefer the outer face of the lid to the inner wet margin.
  for(let i=0;i<triangles.length;i+=3)for(let k=0;k<3;k++){
    const a=triangles[i+k],b=triangles[i+(k+1)%3],c=triangles[i+(k+2)%3]
    const key=Math.min(a,b)*anchor.length+Math.max(a,b),prev=edges.get(key)
    if(prev!==undefined&&(prev===-1||anchor[c*3+2]>anchor[prev*3+2]))edges.set(key,c)
  }
  return ({cursor,across,top},id)=>{
    const x=lerp(lashBase[3*strips[cursor]],lashBase[3*strips[cursor+1]],across)
    const row=lids[x<0?0:1][top?0:1],side=x<0?-1:1
    let i=1
    while(i<row.length-1&&side*(x-anchor[3*row[i]])>0)i++
    const a=row[i-1],b=row[i],j=3*a,k=3*b
    const c=edges.get(Math.min(a,b)*anchor.length+Math.max(a,b))
    const u=sat((x-anchor[j])*side/Math.max(.00001,side*(anchor[k]-anchor[j])))
    const distance=side*(x-anchor[3*row[0]])
    const span=side*(anchor[3*row.at(-1)]-anchor[3*row[0]])
    return {j,k,l:c<0?k:3*c,u,v:0,id,side,top:!!top,along:sat(distance/Math.max(.001,span))}
  }
}

// Keep both edges of each card attached independently, retaining the
// authored curl and motion relative to its root. Never modify rig buffers.
export function fitLashCards(layout,data){
  const {stripCounts,stripTop,strips,lashBase}=layout
  const bind=lashBinding(data,layout),columns=[],byVertex=[],out=new Float32Array(lashBase.length)
  let offset=0
  for(let i=0;i<stripCounts.length;i++){
    const count=stripCounts[i]
    for(let across=0;across<2;across++){
      const root=bind({cursor:offset,across,top:stripTop[i]},columns.length)
      const col={...root,guide:strips[offset+across],offset:offset+across,count}
      columns.push(col)
      for(let k=0;k<count;k++)byVertex[strips[col.offset+k*2]]=col
    }
    offset+=count*2
  }
  const fit=({lashes,anchor:local},anchor=local)=>{
    for(const {offset,count,j,k,u} of columns){
      for(let axis=0;axis<3;axis++){
        const root=lerp(anchor[j+axis],anchor[k+axis],u)
        const displacement=root-lashes[3*strips[offset]+axis]
        for(let i=0;i<count;i++){
          const p=3*strips[offset+i*2]+axis
          out[p]=lashes[p]+displacement
        }
      }
    }
    return out
  }
  // A UV seam can duplicate a source vertex. Carry each copy's column
  // through geometry.clone() for the portable rig and expression targets.
  fit.bindings=Array.from(layout.lashAtlas.vertex,id=>byVertex[id])
  return fit
}
