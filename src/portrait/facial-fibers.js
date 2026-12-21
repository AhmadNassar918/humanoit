import {groomSites} from './groom-regions.js'
import * as T from 'three'
import {follicleMesh,tintFollicle,poseFollicle,showFollicles} from './fiber-contact.js'
import {ribbonGeometry} from './fiber-ribbon.js'
import {smooth} from './surface.js'
import {fidelitySettings} from './fidelity-settings.js'
import {gpuPose} from './fiber-pose.js'
import {fiberState,fiberColor,lightFibers,updateFiberFrame} from './fiber-light.js'
import {createFacialRootUpdater,plantFacialRoots} from './facial-roots.js'

const names={beard:'Beard',mustache:'Mustache',fuzz:'Peach fuzz'}

// Integrate a varying unit heading at segment midpoints so bending keeps
// the requested arc length. Cache the center and both components of the
// transverse radius in the root frame. No trig or noise during playback.
function localPaths(roots,segments,taper,state){
  const stride=(segments+1)*6,path=new Float32Array(roots.length*stride)
  const prior=state.segments===segments&&state.taper===taper?state.path:null
  let k=0
  for(let i=0;i<roots.length;i++){
    const r=roots[i]
    // A local edit retains the objects outside the stroke. Copy contiguous
    // runs even if preceding roots were shaved or restored. No curve data
    // from the prior pose or an earlier segment resolution is reused.
    const index=r.pathIndex
    if(prior&&index!==undefined&&state.all[index]===r){
      let n=1
      while(i+n<roots.length&&state.all[index+n]===roots[i+n])n++
      path.set(prior.subarray(index*stride,(index+n)*stride),k)
      if(index!==i)for(let j=0;j<n;j++)roots[i+j].pathIndex=i+j
      k+=n*stride
      i+=n-1
      continue
    }
    r.pathIndex=i
    const step=r.reach*.001/segments
    let x=0,y=0,z=0
    for(let j=0;j<=segments;j++){
      const t=j/segments,m=(j-.5)/segments
      if(j){
        const yaw=r.yaw+r.turn*m+r.wave*Math.sin(2*Math.PI*m)+(r.flow.guide?.(m)??0)
        const angle=Math.max(.055,Math.min(1.49,r.pitch+r.bend*m+r.wave*Math.sin(1.5*Math.PI*m)))
        let u=Math.cos(angle)*Math.cos(yaw),v=Math.cos(angle)*Math.sin(yaw),w=Math.sin(angle)
        let stride=step
        if(r.flow.fall){
          const fall=r.flow.fall,take=fall[3]*(.42+.36*smooth(0,.72,m))
          u+=(fall[0]-u)*take
          v+=(fall[1]-v)*take
          w+=(fall[2]-w)*take
          const ripple=r.ripple*Math.sin(2*Math.PI*(r.seed+1.08*m))
          v+=ripple
          w+=.38*ripple
          stride/=Math.sqrt(u*u+v*v+w*w)
        }
        x+=stride*u
        y+=stride*v
        z+=stride*w
      }
      const width=.001*r.diameter*(1-taper*smooth(.61,1,t))
      const turn=r.yaw+r.turn*t+r.wave*Math.sin(2*Math.PI*t)+(r.flow.guide?.(t)??0)
      path[k++]=x;path[k++]=y;path[k++]=z
      path[k++]=-.5*width*Math.sin(turn);path[k++]=.5*width*Math.cos(turn);path[k++]=width
    }
  }
  state.segments=segments
  state.taper=taper
  return path
}

function binding({id,j,k,l,u,v,guide,diameter}){return {id,j,k,l,u,v,guide,diameter}}

function build(state,anchor,candidates,look){
  const {mesh,dots,layer}=state
  const update=state.updateRoots??=createFacialRootUpdater(anchor,layer)
  const {roots,shavedRoots,longest,sites}=update(candidates,look,shapeKey(look,layer,false))
  if(sites!==state.sites){
    groomSites(mesh,layer,sites)
    state.sites=sites
  }
  const segments=longest>16?8:longest>5?5:layer==='fuzz'?2:3
  const count=roots.length*(segments+1)
  const fibers={
    layer:layer==='fuzz'?'vellus':layer,segments,verticesPerStrand:2*(segments+1),
    roots:roots.map(binding),shavedRoots:shavedRoots.map(binding),shaved:!roots.length&&!!shavedRoots.length,
    points:new Float32Array(count*3),widths:new Float32Array(count),
    colors:new Float32Array(roots.length*3),shavedColors:new Float32Array(shavedRoots.length*3)
  }
  mesh.userData.faceFibers=fibers
  mesh.geometry.dispose()
  mesh.geometry=ribbonGeometry(roots.length,segments)
  state.path=localPaths(roots,segments,look[layer+'Taper']*.01,state)
  state.all=roots.concat(shavedRoots)
  dots.geometry.dispose()
  dots.geometry=ribbonGeometry(state.all.length,1,true)
  const ids=new Set()
  for(const r of state.all)ids.add(r.j).add(r.k).add(r.l)
  state.rings=null
  if(layer!=='fuzz'&&longest>.35&&state.topology){
    // For longer cuts look ahead across a second ring to catch broad
    // folds. Cache only topology, never deformed vertex positions.
    const {offsets,neighbors}=state.topology
    const wide=longest>5
    const rings=state.rings=(wide?(state.wide??=[]):(state.narrow??=[]))
    const collect=(id,points)=>{
      const v=id/3
      for(let i=offsets[v];i<offsets[v+1];i+=2){
        const other=3*neighbors[i]
        if(other<state.coords.length)points.add(other)
      }
    }
    for(const id of Array.from(ids)){
      if(!rings[id]){
        const points=new Set()
        collect(id,points)
        if(wide)for(const other of Array.from(points))collect(other,points)
        rings[id]=Array.from(points)
      }
      for(const other of rings[id])ids.add(other)
    }
  }
  state.ids=Uint32Array.from(ids)
  state.scale=null
  const lighting=fiberState(mesh)
  lighting.pose=gpuPose(state,lighting,longest,localRise,poseCPU)
  for(const obj of [mesh,dots]){
    if(!!obj.material.defines.FIBER_POSE!==!!lighting.pose){
      if(lighting.pose)obj.material.defines.FIBER_POSE=1
      else delete obj.material.defines.FIBER_POSE
      obj.material.needsUpdate=true
    }
  }
}

function paint({mesh,dots,all,layer},look){
  const {roots,colors,shavedColors,verticesPerStrand}=mesh.userData.faceFibers
  const {color}=mesh.geometry.attributes,{attenuation}=dots.geometry.attributes
  const c=new T.Color()
  for(let i=0;i<all.length;i++){
    const r=all[i],cut=i>=roots.length
    fiberColor(look,layer,r.seed,0,c,r.gray)
    if(cut)c.toArray(shavedColors,(i-roots.length)*3)
    else c.toArray(colors,i*3)
    tintFollicle(attenuation,i,c,r.diameter,cut)
    if(cut)continue
    for(let k=0;k<verticesPerStrand;k++){
      const lift=1+.035*Math.floor(k/2)/(verticesPerStrand/2-1)
      color.setXYZW(i*verticesPerStrand+k,Math.min(1,c.r*lift),Math.min(1,c.g*lift),Math.min(1,c.b*lift),1)
    }
  }
  color.needsUpdate=attenuation.needsUpdate=true
}

// A smile can raise the next patch of skin into a cheek hair. Estimate
// the steepest rise from the triangle to its neighbours, using
// the deformed positions. Convex skin gives zero corrective rotation.
function localRise(rings,coords,r,origin,e,f,normal){
  const x=origin.x+(e.x+f.x)/3,y=origin.y+(e.y+f.y)/3,z=origin.z+(e.z+f.z)/3
  let slope=0
  for(let k=0;k<3;k++){
    const ring=rings[k===0?r.j:k===1?r.k:r.l]
    for(let i=0;i<ring.length;i++){
      const j=ring[i]
      const dx=coords[j]-x,dy=coords[j+1]-y,dz=coords[j+2]-z
      const h=dx*normal.x+dy*normal.y+dz*normal.z
      if(h>1e-6)slope=Math.max(slope,h*h/(dx*dx+dy*dy+dz*dz))
    }
  }
  return Math.min(.87,3.5*Math.sqrt(slope))
}

// Read the final welded positions, not just head.anchor. The player can
// rewrite a buffer in place. Compare actual coordinates after removing the
// skull follower, skipping whole layers when only the eyes have moved.
function pose(state,positions,local,scale){
  const {coords}=state,p=new T.Vector3()
  let changed=state.scale!==scale
  for(let j=0;j<state.ids.length;j++){
    const i=state.ids[j]
    p.fromArray(positions,i).applyMatrix4(local)
    if(!Number.isFinite(p.x+p.y+p.z))p.fromArray(state.anchor,i)
    if(Math.abs(p.x-coords[i])+Math.abs(p.y-coords[i+1])+Math.abs(p.z-coords[i+2])>1e-8){
      changed=true
      p.toArray(coords,i)
    }
  }
  if(!changed)return
  state.scale=scale
  const gpu=fiberState(state.mesh).pose
  if(gpu)gpu.update(scale)
  else poseCPU(state)
}

function poseCPU(state){
  const {mesh,dots,all,coords,path,scale}=state
  const origin=new T.Vector3(),e=new T.Vector3(),f=new T.Vector3(),normal=new T.Vector3()
  const p=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3()
  const {points,widths,roots,segments}=mesh.userData.faceFibers
  const {position,normal:out}=mesh.geometry.attributes,quad=dots.geometry.attributes.position
  let previous,k=0,rise=0
  for(let i=0;i<all.length;i++){
    const r=all[i]
    if(!previous||r.j!==previous.j||r.k!==previous.k||r.l!==previous.l){
      origin.fromArray(coords,r.j)
      e.fromArray(coords,r.k).sub(origin)
      f.fromArray(coords,r.l).sub(origin)
      normal.crossVectors(e,f)
      if(normal.lengthSq()<1e-24)normal.set(0,0,1)
      else normal.normalize()
      if(state.rings)rise=localRise(state.rings,coords,r,origin,e,f,normal)
      previous=r
    }
    p.copy(origin).addScaledVector(e,r.u).addScaledVector(f,r.v)
    forward.copy(e).multiplyScalar(r.flow.e).addScaledVector(f,r.flow.f)
    if(forward.lengthSq()<1e-16)forward.set(0,-1,0).projectOnPlane(normal)
    forward.normalize()
    side.crossVectors(normal,forward)
    const radius=(state.layer==='fuzz'?.00036:.00085)*scale
    poseFollicle(quad,i,p,forward,side,radius)
    if(i>=roots.length)continue
    // Rotate the entire curve so the trim, diameter and exact root stay
    // fixed. The transverse radius undergoes the same rotation.
    const exit=path[k*6+8]*segments*1000/r.reach
    // Both rise and exit are sines. Use the angular difference even
    // for a steep crease, where subtracting slopes underestimates lift.
    let sin=0
    if(rise>exit&&r.clearance){
      const lift=rise*Math.sqrt(Math.max(0,1-exit*exit))-exit*Math.sqrt(1-rise*rise)
      sin=r.clearance*Math.min(.87,lift)
    }
    const cos=Math.sqrt(1-sin*sin)
    for(let j=0;j<=segments;j++,k++){
      const m=k*6
      const u=(path[m]*cos-path[m+2]*sin)*scale,v=path[m+1]*scale,w=(path[m+2]*cos+path[m]*sin)*scale
      const x=p.x+u*forward.x+v*side.x+w*normal.x
      const y=p.y+u*forward.y+v*side.y+w*normal.y
      const z=p.z+u*forward.z+v*side.z+w*normal.z
      points[k*3]=x;points[k*3+1]=y;points[k*3+2]=z
      widths[k]=path[m+5]*scale
      const a=path[m+3]*scale*cos,b=path[m+4]*scale,c=path[m+3]*scale*sin
      const dx=a*forward.x+b*side.x+c*normal.x
      const dy=a*forward.y+b*side.y+c*normal.y
      const dz=a*forward.z+b*side.z+c*normal.z
      position.setXYZ(2*k,x-dx,y-dy,z-dz)
      position.setXYZ(2*k+1,x+dx,y+dy,z+dz)
      out.setXYZ(2*k,normal.x,normal.y,normal.z)
      out.setXYZ(2*k+1,normal.x,normal.y,normal.z)
    }
  }
  position.needsUpdate=out.needsUpdate=quad.needsUpdate=true
  updateFiberFrame(mesh)
}

function shapeKey(look,layer,withStrokes=true){
  let density
  if(layer==='fuzz')density=[look.fuzzDensity]
  else if(layer==='beard')density=[look.beardDensity,look.beardChin,look.beardCheeks,look.beardSoulPatchDensity]
  else{
    density=[look.beardMustacheDensity]
    if((look.beardMustacheDensity??-1)<0)density.push(look.beardDensity,look.beardMustache)
    if(look.mustacheLengthMm<0)density.push(look.beardLengthMm)
  }
  const values=['LengthMm','DiameterMm','Lift','Direction','Variation','Curl','Taper'].map(k=>look[layer+k])
  return JSON.stringify([density,values,withStrokes?look.faceGroom?.filter(s=>s.region===layer)??[]:null,
    look.faceGroomPhoto?.[layer],look.faceFidelity])
}

function colorKey(look,layer){
  const prefix=layer==='mustache'&&look.mustacheLinked?'beard':layer
  return ['Color','Gray','Melanin','Redness','Dye','DyeColor'].map(k=>look[prefix+k]).join('/')
}

export function facialFibers(data,face,follower){
  const states=new Map(),local=new T.Matrix4()
  let lower,fine
  function hide(){
    for(const {mesh,dots} of states.values())mesh.visible=dots.visible=false
  }
  function dispose(){
    for(const {mesh,dots} of states.values())for(const object of [mesh,dots]){
      object.removeFromParent()
      object.geometry.dispose()
      object.material.dispose()
    }
    states.clear()
  }
  function update(head,options,positions){
    if(!head||options.mode==='wire')return hide()
    const look={...options,...fidelitySettings(options)}
    local.copy(follower).invert()
    for(const layer of Object.keys(names)){
      let state=states.get(layer)
      if(!state){
        const mesh=new T.Mesh(new T.BufferGeometry(),null)
        mesh.name=names[layer]
        mesh.frustumCulled=false
        face.add(mesh)
        state={mesh,layer,dots:follicleMesh(face,names[layer]),anchor:data.anchor,topology:data.topology,
          coords:new Float64Array(Math.min(data.anchor.length,24049*3))}
        for(const obj of [mesh,state.dots]){
          obj.raycast=function(ray,hits){
            fiberState(mesh).pose?.sync()
            T.Mesh.prototype.raycast.call(this,ray,hits)
          }
        }
        states.set(layer,state)
      }
      const {mesh,dots}=state
      lightFibers(mesh,look,layer)
      const shape=shapeKey(look,layer),color=colorKey(look,layer)
      if(shape!==state.shape){
        let candidates=[]
        if(layer==='fuzz'){
          if(look.fuzzDensity>0)candidates=(fine??=plantFacialRoots(data,true)).fuzz
        }else if(look.beardDensity>0||look.beardMustacheDensity>0||look.beardSoulPatchDensity>0){
          candidates=(lower??=plantFacialRoots(data))[layer]
        }
        build(state,data.anchor,candidates,look)
      }
      if(shape!==state.shape||color!==state.color)paint(state,look)
      state.shape=shape;state.color=color
      mesh.visible=!!state.all.length
      showFollicles(dots,look,layer,mesh.userData.faceFibers)
      if(mesh.visible)pose(state,positions,local,head.scale??1)
    }
  }
  return {update,dispose}
}
