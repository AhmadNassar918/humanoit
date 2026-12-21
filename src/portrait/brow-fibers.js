import {groomSites} from './groom-regions.js'
import * as T from 'three'
import {normals} from '../math/mesh.js'
import {sat,smooth,lerp,random} from './surface.js'
import {browSection} from './brows.js'
import {fidelitySettings} from './fidelity-settings.js'
import {createGroomSampler} from './face-groom.js'
import {samplePhoto} from './photo-field.js'
import {ribbonGeometry} from './fiber-ribbon.js'
import {follicleMesh,tintFollicle,poseFollicle,showFollicles} from './fiber-contact.js'
import {fiberColor,lightFibers,updateFiberFrame} from './fiber-light.js'

const guides=640,neighbors=4,segments=6,stations=segments+1
const {sin,cos,PI,abs}=Math

function interpolate(dst,src,{j,k,l,u,v}){
  const w=1-u-v
  return dst.set(src[j]*w+src[k]*u+src[l]*v,
    src[j+1]*w+src[k+1]*u+src[l+1]*v,src[j+2]*w+src[k+2]*u+src[l+2]*v)
}

// Stratify along the arch and across its width. Nearby hairs share a
// direction and parting, but their roots are individually bound and ranked.
// Reserve half the candidates for local density paint and photo matching.
function follicles(style,anchor,probe,paint){
  const candidates=[],p=new T.Vector3()
  for(const side of [-1,1]){
    const a=style.sides[+(side>0)]
    const rand=random(side<0?76318:14304),noise=()=>rand()-.5
    const clump=.32+.68*a.tuft
    for(let i=0;i<guides;i++){
      const center=.004+.95*(i+rand())/guides
      const band=2*((i*.618034+rand()*.23)%1)-1
      const phase=PI*2*(center*17+.18*sin(26*center+side))
      const part=sin(phase)
      const wave=sin(52*center+side)+.55*sin(88*center+band)
      const inner=smooth(.24,.02,center),outer=smooth(.57,.99,center)
      const row=band-.22*(1+band)*inner*(1-.7*a.spread)+.11*wave
      const tilt=noise(),reach=noise()
      // Some guides grow in close pairs. Give the shorter companion its
      // own root (and its own density test), separated by a few diameters.
      const pair=abs(tilt)<.14+.13*clump
      let firstT,firstY
      for(let f=0;f<neighbors;f++){
        const id=((side>0?guides:0)+i)*neighbors+f
        const group=f===neighbors-1?0:clump
        const twin=pair&&f===1
        const t=twin?firstT+.006*noise():center+noise()*.036*(1-.56*group)-.008*group*part
        const y=twin?firstY+.067*Math.sign(reach)+noise()*.04:row+noise()*(.51+.31*style.soft+.24*inner)*(1-.46*group)
        if(f===0){firstT=t;firstY=y}
        const rank=(f+rand())/neighbors
        if(t<0||t>=1||abs(y)>1.3)continue
        const section=browSection(t,side,style)
        const binding=probe(.001*side*section.x,1.6+.001*(section.y+section.radius*y))
        if(!binding)continue
        const root={...binding,id}
        const position=interpolate(p,anchor,root).toArray()
        if(paint.guides)paint.candidate(position,id)
        const edge=smooth(.72,1.28,abs(y))
        const gap=smooth(.25,1,-cos(phase))*Math.max(0,group)*(.56+.27*inner)
        const coverage=(1-.78*edge)*(1-.59*outer)*(.35+.65*smooth(0,.12,t))*(1-gap)
        candidates.push({root,position,t,y,a,side,section,group,wave,tilt,reach,inner,outer,edge,rank,coverage,
          twin,paired:pair&&f<2})
      }
    }
  }
  return candidates
}

// Hairs at the head rise before turning out. A sparser upper row grows
// down into the main sweep. Followers bend together toward a shared lock,
// leaving a few shorter wisps across it. Angles are in the skin tangent
// basis, measured from the outward-going horizontal on either side.
function shape(style,look,c,edit){
  const {a,t,y,side,section,inner,outer,group,wave,tilt,reach,edge}=c
  // Mix the ordinal so neighboring follicles don't advance the RNG by
  // a fixed amount. Every edit consumes exactly the same random samples.
  const hash=Math.imul(c.root.id+1,0x9e3779b9)
  const r=random(hash^(hash>>>16)),noise=()=>r()-.5
  const variation=look.browVariation*.01
  // Keep the underlying sweep even in a very unkempt brow.
  const scatter=variation/(.72+1.12*variation)*(c.paired ? .38 : 1)
  const stray=r()<.036+(.19+.23*inner+.23*edge)*scatter
  const span=style.span+a.end-a.start
  const ahead=browSection(t+5/span,side,style)
  const slope=Math.atan2(ahead.y-section.y,5)
  const brush=a.brush*smooth(.63,.04,t)
  const counter=r()<.4*(1-inner)&&y>.48
  const aim=.14*group*wave+.12*outer*a.fan*y
  const across=Math.atan2((aim-y)*section.radius,9.6)
  const lay=lerp(slope+across*(1-.44*outer)-(counter ? .29 : 0),.98-.32*y,inner)
  const drift=group*(.42*tilt+.15*wave)+scatter*noise()*(stray?3.5:1.34+.63*inner)
  const heading=lay+drift+(.72-.29*inner)*brush+look.browDirection*PI/180
  const bend=.24*inner+.09*(1-y)+look.browCurl*.009+scatter*noise()*(1.05+.8*inner)
  const hook=scatter*noise()*(stray?4.3:1.86)
  const ripple=scatter*noise()*(stray?1.72:.79)
  const v=1+scatter*(.55*reach+1.61*noise())
  const natural=look.browLengthMm*edit.length*(1-.28*outer-.18*inner-.09*edge)*(stray ? .73 : c.twin ? .86 : 1)*v
  const length=look.browLengthMm===0 ? 0 : edit.guideLengthMm??natural
  const diameter=look.browDiameterMm*edit.diameter*(1+.82*a.gauge)*(1+.17*a.fan*outer)*
    (1-.25*edge-.19*outer)*(stray ? .64 : 1)*Math.max(.25,1+variation*(2.15*noise()+.42*reach))
  const lift=.038+look.browLift*.014+edit.elevation+(stray ? .19 : 0)+variation*.78*noise()
  const shade=Math.exp(Math.min(.84,variation*(3.86*noise()+.42*tilt)))
  const seed=r(),warmth=scatter*1.65*noise(),ash=scatter*1.6*r()**5
  return {heading,bend,ripple,hook,length:Math.min(24,length)*.001,diameter:diameter*.001,shade,
    lift:Math.max(.014,Math.min(1.5,lift)),seed,warmth,ash,gray:edit.gray,alpha:(.97-.19*style.soft)*(stray ? .74 : 1)}
}

// Walk the neutral skin in equal-length steps. Sample the surface below
// the shaft as well as the follicle so a curved temple doesn't leave tips
// floating. Only signed distance above skin travels along the moving normal.
function trace(c,shape,edit,anchor,normal,probe,knots){
  const {root,side}=c
  const n=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),point=new T.Vector3()
  const d=new T.Vector3(),edge=new T.Vector3()
  const step=shape.length/segments
  let binding=root,height=0,free
  knots.push({binding,height})
  for(let i=1;i<=segments;i++){
    interpolate(n,normal,binding).normalize()
    x.set(n.z,0,-n.x).normalize()
    y.crossVectors(n,x)
    const t=(i-.5)/segments
    let angle=shape.heading+shape.bend*(1-2*t)+shape.ripple*cos(2*PI*t)+shape.hook*smooth(.48,1,t)
    const direction=edit.guideDirection?.(t)??edit.direction
    if(direction){
      d.fromArray(direction)
      const u=side*d.dot(x),v=d.dot(y)
      if(Math.hypot(u,v)>1e-7){
        const delta=Math.atan2(v,u)-angle
        angle+=edit.weight*Math.atan2(sin(delta),cos(delta))
      }
    }
    const elevation=shape.lift*(.22+.78*cos(PI*t))
    const travel=step*cos(elevation)
    height+=step*sin(elevation)
    interpolate(point,anchor,binding)
    d.copy(x).multiplyScalar(side*cos(angle)*travel).addScaledVector(y,sin(angle)*travel)
    const next=!free&&probe(point.x+d.x,point.y+d.y)
    // A long comb stroke can continue past the forehead patch. Extend
    // those free ends from the last moving tangent instead of snapping to
    // the opposite side or to an unrelated surface.
    if(!next||interpolate(x,anchor,next).distanceTo(point)>1.7*step){
      free??=new T.Vector3()
      free.add(d)
      edge.fromArray(anchor,binding.k).sub(x.fromArray(anchor,binding.j)).projectOnPlane(n).normalize()
      knots.push({binding,height,along:free.dot(edge),across:free.dot(y.crossVectors(n,edge))})
    }else{
      binding=next
      knots.push({binding,height})
    }
  }
}

function plant(style,look,anchor,normal,probe){
  const paint=createGroomSampler(look,'brows')
  const roots=[],shavedRoots=[],knots=[],hairs=[],shaved=[],sites=[]
  const density=sat(style.density*.01)
  if(density)for(const c of follicles(style,anchor,probe,paint)){
    const {root,position,t,y,side,rank,coverage}=c
    const photo=samplePhoto(look,'brow',side,t,y)
    const edit=paint(position,root.id,photo&&{density:photo.density,
      direction:[side*photo.dx,photo.dy,0],weight:photo.confidence})
    if(edit.guide||rank<density*coverage*Math.max(1,edit.density)*.5)sites.push(position)
    if(!edit.density||!edit.guide&&rank>=density*coverage*edit.density*.5)continue
    if(edit.guide)root.guide=true
    const hair=shape(style,look,c,edit)
    root.diameter=hair.diameter*1000 // Contact and export use millimetres.
    if(hair.length<=0){
      shavedRoots.push(root)
      shaved.push(hair)
      continue
    }
    roots.push(root)
    hairs.push(hair)
    trace(c,hair,edit,anchor,normal,probe,knots)
  }
  const fibers={layer:'brows',segments,verticesPerStrand:2*stations,roots,shavedRoots,
    shaved:!roots.length&&!!shavedRoots.length,shavedColors:new Float32Array(3*shaved.length),
    colors:new Float32Array(3*roots.length),points:new Float32Array(3*knots.length),widths:new Float32Array(knots.length)}
  return {fibers,hairs,shaved,sites,contacts:roots.concat(shavedRoots),knots,taper:look.browTaper*.01}
}

function pigment(mesh,dots,look,{fibers,hairs,shaved}){
  const color=mesh.geometry.attributes.color,c=new T.Color()
  const {attenuation}=dots.geometry.attributes
  function tint({seed,gray,shade,warmth,ash},t){
    fiberColor(look,'brow',seed,t,c,gray)
    // Warm and cooler neighbors around the chosen pigment. Occasional
    // desaturated tips retain their base tone, separate from white hairs.
    const natural=1-.01*(look.browDye??0)
    const red=warmth*natural*(c.r-c.b),fade=ash*natural*(.76+.24*t)
    const light=.41*c.r+.81*c.g+.18*c.b
    c.r=lerp(c.r+red,light,fade)
    c.g=lerp(c.g-.32*red,light,fade)
    c.b=lerp(c.b-.6*red,light,fade)
    return c.setRGB(sat(c.r*shade),sat(c.g*shade),sat(c.b*shade))
  }
  shaved.forEach((hair,i)=>{
    tint(hair,0).toArray(fibers.shavedColors,i*3)
    tintFollicle(attenuation,hairs.length+i,c,fibers.shavedRoots[i].diameter,true)
  })
  hairs.forEach((hair,i)=>{
    for(let k=0;k<=segments;k++){
      const v=2*(stations*i+k)
      const alpha=hair.alpha*(k===0 ? .68 : 1)
      tint(hair,k/segments)
      if(k===0){
        c.toArray(fibers.colors,i*3)
        tintFollicle(attenuation,i,c,fibers.roots[i].diameter,false)
      }
      color.setXYZW(v,c.r,c.g,c.b,alpha).setXYZW(v+1,c.r,c.g,c.b,alpha)
    }
  })
  color.needsUpdate=attenuation.needsUpdate=true
}

export function fittedBrows({anchor,triangles},parent,follower,probe){
  const patch=[]
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    if(Math.max(a,b,c)>=24049||anchor[3*a+1]<1.59||anchor[3*a+1]>1.68||anchor[3*a+2]<.03)continue
    patch.push(a,b,c)
  }
  const rest=normals(anchor,patch,new Float32Array(Math.min(24049*3,anchor.length)))
  const moving=rest.slice(),local=new T.Matrix4()
  const offsets=Uint32Array.from(new Set(patch),i=>3*i),coords=new Float64Array(rest.length)
  const p=new T.Vector3(),n=p.clone(),delta=p.clone(),across=p.clone()
  const mesh=new T.Mesh(new T.BufferGeometry(),null)
  mesh.name='Fitted brow fibers'
  parent.add(mesh)
  const dots=follicleMesh(parent,'Brow')
  let previous,tint,model

  function pose(head,positions){
    if(!model.contacts.length)return
    const {fibers:{points,widths},knots,hairs,taper,contacts}=model
    const {position,normal}=mesh.geometry.attributes
    const src=positions??head?.anchor??anchor,scale=head?.scale??1
    if(positions)local.copy(follower).invert()
    else local.identity()
    // The player reuses its vertex buffers. Compare the actual patch in
    // portrait space so a blink or material edit need not redraw the groom.
    let changed=model.scale!==scale
    for(const i of offsets){
      p.fromArray(src,i).applyMatrix4(local)
      if(!Number.isFinite(p.x+p.y+p.z))p.fromArray(anchor,i)
      if(p.x!==coords[i]||p.y!==coords[i+1]||p.z!==coords[i+2]){
        p.toArray(coords,i)
        changed=true
      }
    }
    if(!changed)return
    model.scale=scale
    // A cut still has a follicle. Follow its exact welded triangle even
    // when the entire brow is shaved and there are no curves to pose.
    const quad=dots.geometry.attributes.position
    for(let i=0;i<contacts.length;i++){
      const root=contacts[i]
      p.fromArray(coords,root.j)
      delta.fromArray(coords,root.k).sub(p).normalize()
      across.fromArray(coords,root.l).sub(p).projectOnPlane(delta).normalize()
      interpolate(p,coords,root)
      poseFollicle(quad,i,p,delta,across,.00085*scale)
    }
    quad.needsUpdate=true
    if(!hairs.length)return
    normals(coords,patch,moving)
    for(let i=0;i<knots.length;i++){
      const {binding,height,along}=knots[i],k=i%stations
      interpolate(n,moving,binding)
      if(n.lengthSq()<1e-12)interpolate(n,rest,binding)
      n.normalize()
      interpolate(p,coords,binding).addScaledVector(n,height*scale)
      if(along!==undefined){
        delta.fromArray(coords,binding.k).sub(across.fromArray(coords,binding.j)).projectOnPlane(n).normalize()
        p.addScaledVector(delta,along*scale).addScaledVector(across.crossVectors(n,delta),knots[i].across*scale)
      }
      p.toArray(points,3*i)
      normal.setXYZ(i*2,n.x,n.y,n.z).setXYZ(i*2+1,n.x,n.y,n.z)
      widths[i]=scale*hairs[(i-k)/stations].diameter*(1-taper*smooth(.53,1,k/segments))
    }
    for(let i=0;i<knots.length;i++){
      const k=i%stations,v=i*2
      n.fromBufferAttribute(normal,v)
      p.fromArray(points,3*i)
      delta.fromArray(points,3*(k===segments?i:i+1)).sub(across.fromArray(points,3*(k?i-1:i)))
      across.crossVectors(n,delta).setLength(widths[i]*.5)
      position.setXYZ(v,p.x-across.x,p.y-across.y,p.z-across.z)
      position.setXYZ(v+1,p.x+across.x,p.y+across.y,p.z+across.z)
    }
    normal.needsUpdate=position.needsUpdate=true
    mesh.geometry.computeBoundingSphere()
    updateFiberFrame(mesh)
  }

  function update(style,head,positions){
    const s=fidelitySettings(style.fidelity),look={...style.fidelity,...s}
    const key=JSON.stringify([style.key,s.browLengthMm,s.browDiameterMm,s.browLift,s.browDirection,
      s.browTaper,s.browVariation,s.browCurl,look.faceGroomPhoto?.brow,look.faceGroom?.filter(c=>c.region==='brows')??[]])
    const color=[look.browColor,s.browMelanin,s.browRedness,s.browGray,s.browDyeColor,s.browDye].join('/')
    if(previous!==key){
      model=plant(style,look,anchor,rest,probe)
      groomSites(mesh,'brows',model.sites)
      const count=model.hairs.length
      if(mesh.geometry.attributes.position?.count!==count*2*stations){
        mesh.geometry.dispose()
        mesh.geometry=ribbonGeometry(count,segments)
      }
      if(dots.geometry.attributes.position?.count!==model.contacts.length*4){
        dots.geometry.dispose()
        dots.geometry=ribbonGeometry(model.contacts.length,1,true)
      }
      mesh.userData.faceFibers=model.fibers
      mesh.visible=count>0||model.fibers.shaved
      previous=key
      tint=null
    }
    lightFibers(mesh,look,'brow')
    if(tint!==color){
      pigment(mesh,dots,look,model)
      tint=color
    }
    showFollicles(dots,look,'brow',model.fibers)
    pose(head,positions)
  }
  function dispose(){
    for(const obj of [mesh,dots]){
      obj.removeFromParent()
      obj.geometry.dispose()
      obj.material.dispose()
    }
  }
  return {pose,update,dispose}
}
