// A material frame shared by the surface response and the optional inspector.
// t = 0 at the ankle, 1 at the knee. x points out of the body, z towards the
// toes. Do not use world height to locate the calf on a posed character.
import {Quaternion,Vector3} from 'three'
import {smooth,clamp} from '../math/mesh.js'

const at=(p,i)=>new Vector3().fromArray(p,i*3)
const unit=x=>clamp(x,0,1)
const sides=['left','right']
const cache=new WeakMap()
const bell=x=>Math.exp(-x*x)
const stations=24
// Locations shared with the sectional inspector (fraction of shin length).
export const calfPeaks={medial:.67,lateral:.72,soleus:.47,anterior:.57,lateralShin:.56}

function axes({joints,rotations},ids,sign,bind){
  const ankle=at(joints,ids.foot),knee=at(joints,ids.calf)
  const up=knee.clone().sub(ankle),length=up.length()
  up.normalize()
  const toe=at(joints,ids.ball).sub(ankle),thigh=at(joints,ids.thigh).sub(knee)
  const q=rotations&&new Quaternion().fromArray(rotations,4*ids.calf)
  // Transport the rest heading with the shin, not the turning foot.
  const front=q&&bind?.q ? bind.front.clone().applyQuaternion(q.clone().multiply(bind.q.clone().invert())) : toe.clone()
  front.addScaledVector(up,-front.dot(up)).normalize()
  const out=up.clone().cross(front).multiplyScalar(sign)
  // Turning the foot in the transverse plane must not look like a raise.
  const pitch=Math.atan2(-toe.dot(up),Math.hypot(toe.dot(front),toe.dot(out)))
  const flexion=Math.atan2(-thigh.dot(front),thigh.dot(up))
  return {ankle,knee,up,front,out,length,q,pitch,flexion}
}

// Relative visual drivers, not forces or EMG. Only gastrocnemius crosses
// the knee. Under a bent-knee heel raise, shift work towards soleus. Do
// not use heel height alone: a translated or airborne leg isn't a load.
export function lowerLegDrive(bind,frame,load){
  const pitch=frame.pitch-bind.pitch
  const flex=unit((frame.flexion-bind.flexion)/1.45)
  const lift=unit(pitch/.52),reach=unit(-pitch/.48)
  const weight=clamp(load,0,2),transfer=weight-1
  const effort=lift*(.36+.64*Math.min(1.35,weight))
  const gastro=unit(effort*(1-.72*flex)+.23*transfer+.08*flex*lift)
  const soleus=unit(effort*(.72+.5*flex)+.26*transfer+.14*flex*weight)
  const anterior=unit(reach*(1-.3*Math.min(weight,1)))
  const lateral=unit(.45*effort+.38*transfer+.16*reach)
  const achilles=unit(.49*gastro+.51*soleus)
  return {gastro,soleus,anterior,lateral,achilles,flex,lift,reach}
}

// In the fitted rest pose collect radial extents in overlapping sections.
// The surfaces in the main renderer never depend on an anatomy asset.
function bindLeg(body,rest,index){
  const sign=index?-1:1
  const ids={}
  for(const key of ['thigh','calf','foot','ball']){
    ids[key]=body.jointNames.indexOf(key+(index?'_r':'_l'))
    if(ids[key]<0)return
  }
  const basis=axes(rest,ids,sign),{ankle,up,front,out,length}=basis
  if(!(length>.01&&out.lengthSq()>.9))return
  const points=[],map=[],samples=[],v=new Vector3()
  const {anchor}=body,p=rest.positions
  for(let k=0;k<anchor.length;k+=3){
    if(anchor[k]*sign<=0||anchor[k+1]>.6)continue
    v.fromArray(p,k).sub(ankle)
    const t=v.dot(up)/length
    if(t>1.03)continue
    map.push(k/3)
    if(t<.015||t>1)continue
    const x=v.dot(out),z=v.dot(front)
    if(Math.abs(z)>.31*length)continue
    samples.push({k,t,x,z})
  }
  if(samples.length<40)return
  const rows=[]
  for(let i=0;i<=stations;i++){
    const t=clamp(i/stations,.09,.94)
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(const q of samples){
      if(Math.abs(q.t-t)>.042)continue
      x0=Math.min(x0,q.x);x1=Math.max(x1,q.x)
      z0=Math.min(z0,q.z);z1=Math.max(z1,q.z)
    }
    if(!(x1>x0&&z1>z0))return
    rows.push([(x1+x0)/2,(z1+z0)/2,(x1-x0)/2,(z1-z0)/2])
  }
  const sections=rows.map((r,i)=>r.map((a,j)=>.5*a+.25*((rows[i-1]??r)[j]+(rows[i+1]??r)[j])))
  function section(t){
    const f=clamp(t,0,1)*stations,i=Math.min(stations-1,Math.floor(f))
    return sections[i].map((a,k)=>a+(sections[i+1][k]-a)*(f-i))
  }
  for(const {k,t,x,z} of samples){
    if(t<=.085||t>=.94)continue
    const [cx,cz,rx,rz]=section(t)
    const u=(x-cx)/rx,w=(z-cz)/rz,r=Math.hypot(u,w)
    if(r<.2)continue
    const a=u/r,b=w/r
    const edge=smooth(.085,.24,t)*smooth(.94,.8,t)*smooth(.145,.19,anchor[k+1])
    // Distinct medial and lateral peaks, a lower flanking soleus, a
    // narrow tendon and a separate front-lateral dorsiflexor. Keep the
    // tibial crest quiet. Profiles are in fractions of this leg's radius.
    const medial=bell((a+.43)/.44)*bell((t-calfPeaks.medial)/.16)
    const lateral=bell((a-.45)/.41)*bell((t-calfPeaks.lateral)/.144)
    const back=smooth(.1,-.68,b)
    const gast=back*(1.05*medial+.92*lateral-.39*bell((t-.396)/.15))
    const sole=bell((t-calfPeaks.soleus)/.152)*smooth(.35,-.42,b)*(.4+.6*Math.abs(a))
    const tibial=bell((a-.42)/.34)*smooth(.08,.64,b)*bell((t-calfPeaks.anterior)/.25)
    const outer=bell((b+.04)/.45)*smooth(.4,.85,a)*bell((t-calfPeaks.lateralShin)/.21)
    const tendon=back*bell((t-.245)/.136)*(bell(a/.22)-.58*bell((Math.abs(a)-.44)/.22))
    const size=edge*Math.min(rx,rz)
    points.push({k,a,b,weights:[gast*.144,sole*.086,tibial*.084,outer*.072,tendon*.08].map(x=>x*size),
      balance:size*smooth(.82,-.18,b)*(.26+.74*bell((t-.38)/.24))})
  }
  // Subtract each mode's first-order volume change in the character's
  // actual mesh, not by vertex count (ankle samples are much denser).
  const fields=new Map(points.map(pt=>[pt.k,pt]))
  const sum=[0,0,0,0,0],tri=body.triangles,d=new Vector3(),e=new Vector3(),n=new Vector3()
  let area=0
  for(let i=0;i<tri.length;i+=3){
    const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2]
    if(!fields.has(a)&&!fields.has(b)&&!fields.has(c))continue
    v.fromArray(p,a)
    n.crossVectors(d.fromArray(p,b).sub(v),e.fromArray(p,c).sub(v))
    const nx=n.dot(out),nz=n.dot(front)
    for(const k of [a,b,c]){
      const pt=fields.get(k)
      if(!pt)continue
      const weight=nx*pt.a+nz*pt.b
      area+=weight*pt.balance
      for(let j=0;j<sum.length;j++)sum[j]+=weight*pt.weights[j]
    }
  }
  if(Math.abs(area)<1e-10)return
  for(const pt of points)for(let j=0;j<sum.length;j++)pt.weights[j]-=pt.balance*sum[j]/area

  function sample(frame,loads){
    const space=axes(frame,ids,sign,basis)
    let load=loads?.[index]
    if(!Number.isFinite(load)){
      let floor=Infinity
      for(const i of map)if(anchor[3*i+1]<.145)floor=Math.min(floor,frame.positions[3*i+1])
      load=smooth(.027,.003,floor)
    }
    return {space,drive:lowerLegDrive(basis,space,load)}
  }
  return {ids,basis,map,points,section,sample}
}

export function lowerLeg(body,rest,index){
  if(!rest?.positions||!rest.joints||!body?.anchor||!body.jointNames||!body.triangles)return
  let fit=cache.get(rest.positions)
  if(!fit||fit.anchor!==body.anchor||fit.joints!==rest.joints||fit.rotations!==rest.rotations){
    fit={anchor:body.anchor,joints:rest.joints,rotations:rest.rotations,legs:[]}
    cache.set(rest.positions,fit)
  }
  return fit.legs[index]??=bindLeg(body,rest,index)
}

function strength(digits,side){
  const gain=digits?.[side]?.calfResponse??digits?.calfResponse
  return Number.isFinite(gain)?unit(gain*.01):0
}

export function motionLegInputs(digits,base){
  let result=base
  for(const side of sides)if(strength(digits,side)){
    if(result===base)result={left:{...base?.left},right:{...base?.right}}
    result[side].calfResponse=digits?.[side]?.calfResponse??digits.calfResponse
  }
  return result
}

// Dynamics skins a second time. Remove the posed response before blending
// joint matrices, then evaluate it once in the solved frame. Never mutate
// a stored pose or copy the skin for characters with the response off.
export function beforeLegIK(body,rest,frame,digits,scratch){
  if(!rest?.joints||frame.positions===rest.positions||!sides.some(side=>strength(digits,side)))return frame.positions
  scratch.set(frame.positions)
  applyLowerLeg(body,rest,{...frame,positions:scratch},digits,frame.dynamics?.loads??frame.footLoads,-1)
  return scratch
}

export function applyLowerLeg(body,rest,frame,digits,loads,scale=1){
  for(let i=0;i<2;i++){
    const gain=strength(digits,sides[i])
    if(!gain||!rest?.joints||frame.positions===rest.positions)continue
    const leg=lowerLeg(body,rest,i)
    if(!leg)continue
    const {space:{out,front},drive}=leg.sample(frame,loads)
    const mix=['gastro','soleus','anterior','lateral','achilles'].map(k=>scale*gain*drive[k])
    const p=frame.positions
    for(const {k,a,b,weights:w} of leg.points){
      const r=mix[0]*w[0]+mix[1]*w[1]+mix[2]*w[2]+mix[3]*w[3]+mix[4]*w[4]
      p[k]+=r*(out.x*a+front.x*b)
      p[k+1]+=r*(out.y*a+front.y*b)
      p[k+2]+=r*(out.z*a+front.z*b)
    }
  }
}
