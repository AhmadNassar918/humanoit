import * as T from 'three'
import {lightFibers,updateFiberFrame} from './fiber-light.js'
import {ribbonGeometry} from './fiber-ribbon.js'
import {lashDefaults} from './head-properties.js'
import {lashPigment} from './head-material.js'
import {lashBinding} from './lash-attachment.js'
import {random,smooth,lerp} from './surface.js'

// Use the current rigged shape as a guide, but originate on the paired
// skin edge. Integrating heading angles preserves arc length as curl changes.
// Unrolling the upper lid turns its shafts down without moving the roots.
export function lashStrands(refs,layout,data,segments,clusters){
  const bind=lashBinding(data,layout),rand=random(8149)
  // Adjacent follicles on a strip share a loose sweep, with a smaller
  // independent deviation. Keep the pigment sequence separate from shape.
  const shape=random(4913)
  let cursor,bundle
  const guides=refs.map((ref,id)=>{
    if(cursor!==ref.cursor){
      cursor=ref.cursor
      bundle={fan:(shape()-.5)*.29,lift:(shape()-.5)*.27,length:.88+.22*shape()}
    }
    return {...ref,root:bind(ref,id),bundle,seed:rand(),tone:.79+.34*rand(),density:rand()}
  }).filter(({root})=>root.along>.055&&root.along<1)
  const {strips}=layout
  const mesh=new T.Mesh(new T.BufferGeometry(),null)
  mesh.name='Articulated lashes'
  let active,cluster,sparse
  function prepare(isSparse){
    sparse=isSparse
    active=sparse?guides.filter(g=>g.density<.59):guides
    cluster=clusters(active,layout,segments)
    const n=active.length*(segments+1)
    mesh.geometry.dispose()
    mesh.geometry=ribbonGeometry(active.length,segments)
    mesh.userData.faceFibers={
      layer:'lashes',segments,verticesPerStrand:2*(segments+1),
      roots:active.map(g=>g.root),points:new Float32Array(n*3),
      widths:new Float32Array(n),colors:new Float32Array(active.length*3)
    }
  }

  const origin=new T.Vector3(),end=origin.clone(),scratch=origin.clone(),normal=origin.clone()
  const rootPoint=origin.clone(),middle=origin.clone(),color=new T.Color()
  function update(current,opts,anchor=current.anchor){
    const {lashes,raw,lashStyle}=current
    if(sparse!==(lashStyle==='ShortSparse'))prepare(lashStyle==='ShortSparse')
    const s={...lashDefaults,...opts.creatorLashes}
    const pigment=lashPigment(s,opts)
    const {points,widths,colors}=mesh.userData.faceFibers
    const g=mesh.geometry,attr=g.attributes,dst=attr.position.array
    const fineness=lashStyle==='ShortFine'?.69:lashStyle==='ShortThin'?.57:lashStyle==='LongThickCurl'?1.33:1
    function read(out,offset,u){
      return out.fromArray(lashes,3*strips[offset]).lerp(scratch.fromArray(lashes,3*strips[offset+1]),u)
    }
    let station=0
    for(let i=0;i<active.length;i++){
      const {root,cursor,steps,across,drift,top,length,radius,curl,seed,tone,bundle}=active[i]
      const {j,k,u,side,along}=root
      rootPoint.fromArray(anchor,j).lerp(scratch.fromArray(anchor,k),u)
      // Outward normal in the local eye frame. Limit roll at the corners
      // where a short or nearly vertical lid edge has noisy depth slope.
      const depth=(anchor[j+2]-anchor[k+2])/Math.max(.0001,side*(anchor[k]-anchor[j]))
      normal.set(side*T.MathUtils.clamp(depth,-1,1),top?.16:-.15,1).normalize()
      read(origin,cursor,across)
      read(end,cursor+2*(steps-1),across+drift).sub(origin)
      // Two styles may have the same tip but different curl. Estimate the
      // bend from the two halves of the animated guide, including its sag.
      read(middle,cursor+2*Math.floor((steps-1)/2),across+drift*.5).sub(origin)
      const span=middle.length()+middle.distanceTo(end)
      const departure=Math.atan2(middle.y,Math.hypot(middle.x,middle.z))
      const arrival=Math.atan2(end.y-middle.y,Math.hypot(end.x-middle.x,end.z-middle.z))
      const guideTurn=steps>2?T.MathUtils.clamp(2*(arrival-departure),-1.25,1.25):0
      const blink=top?smooth(0,1,raw?.[side>0?layout.blinkLeft:layout.blinkRight]??0):0
      const growth=smooth(.05,.21,along)
      const reach=.18+.82*growth
      const extension=(top?s.UpperLength:s.LowerLength)-.5
      const step=span*length*bundle.length*(1+extension*1.32)*reach/segments
      const sweep=(s.Fan-.5)*smooth(.12,.94,along)+bundle.fan+.16*(.5-across)
      const yaw=T.MathUtils.clamp(Math.atan2(end.x,Math.max(span*.28,end.z))+side*sweep,-1.3,1.3)
      const pitch=Math.atan2(end.y,Math.hypot(end.x,end.z))
      const lift=top?lerp(T.MathUtils.clamp(pitch+.07+.16*curl,-.12,.93),-.41+.13*curl,blink):
        T.MathUtils.clamp(pitch,-.95,-.34)
      const bend=(top?1:-1)*(s.Curl-.5)
      const arc=(top?.42+.33*curl:-.29-.26*curl)+.35*guideTurn+bend*.8
      const width=radius*(.32+1.36*s.FibreWidth)*fineness*Math.sqrt(reach)
      color.copy(seed<pigment.fraction?pigment.white:pigment.color).multiplyScalar(tone)
      color.setRGB(Math.min(1,color.r),Math.min(1,color.g),Math.min(1,color.b))
      color.toArray(colors,i*3)
      let {x,y,z}=rootPoint
      for(let k=0;k<=segments;k++,station++){
        const t=k/segments,v=station*2
        const azimuth=yaw+drift*(t+.2)
        const turn=T.MathUtils.clamp(lift+bundle.lift+bend*.76+arc*((k-.5)/segments-.5),-1.43,1.43)
        const dx=Math.sin(azimuth),dz=Math.cos(azimuth)
        if(k){
          x+=step*dx*Math.cos(turn)
          y+=step*Math.sin(turn)
          z+=step*dz*Math.cos(turn)
        }
        const r=width*(1-.955*t*t)
        widths[station]=2*r
        attr.position.setXYZ(v,x-r*dz,y,z+r*dx).setXYZ(v+1,x+r*dz,y,z-r*dx)
        const alpha=(top?.94:.8)*(.73+.27*growth)*(1-.56*smooth(.66,1,t))
        for(let edge=v;edge<=v+1;edge++){
          attr.normal.setXYZ(edge,normal.x,normal.y,normal.z)
          attr.color.setXYZW(edge,color.r,color.g,color.b,alpha)
        }
      }
    }
    cluster(dst,s.Clumping)
    // The curve export and baker see the same final, clumped guides.
    for(let i=0;i<points.length;i+=3)for(let k=0;k<3;k++)points[i+k]=.5*(dst[2*i+k]+dst[2*i+k+3])
    attr.position.needsUpdate=attr.normal.needsUpdate=attr.color.needsUpdate=true
    g.computeBoundingSphere()
    if(g.boundingBox)g.computeBoundingBox()
    lightFibers(mesh,opts,'lash')
    updateFiberFrame(mesh)
  }
  return {mesh,update,dispose(){
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material?.dispose()
  }}
}
