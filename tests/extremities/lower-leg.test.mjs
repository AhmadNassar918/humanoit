import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {applyLowerLeg,beforeLegIK,lowerLeg,lowerLegDrive,motionLegInputs} from '../../src/extremities/lower-leg.js'
import {createLowerLegAnatomy} from '../../src/extremities/lower-leg-anatomy.js'

// Mirrored tapered tubes. No character, foot pack or pose assets.
function fixture(){
  const jointNames=[],joints=[],rotations=[],p=[],triangles=[]
  const count=24
  for(const sign of [1,-1]){
    for(const [name,y,z] of [['thigh',.87,0],['calf',.48,0],['foot',.08,0],['ball',.04,.14]]){
      jointNames.push(name+(sign>0?'_l':'_r'))
      joints.push(.09*sign,y,z);rotations.push(0,0,0,1)
    }
    for(let k=0;k<=54;k++){
      const row=p.length/3
      const r=.035+.02*Math.exp(-(((k-35)/13)**2))
      for(let i=0;i<count;i++){
        const t=i*2*Math.PI/count
        p.push(sign*(.09+r*Math.cos(t)),k*.01,1.18*r*Math.sin(t))
        if(!k)continue
        const a=row+i,b=row+(i+1)%count
        const pair=[a-count,a,b-count,b-count,a,b]
        triangles.push(...(sign>0?pair:pair.reverse()))
      }
    }
  }
  const rest={positions:Float32Array.from(p),joints:Float32Array.from(joints),rotations:Float32Array.from(rotations)}
  const body={jointNames,anchor:rest.positions.slice(),triangles:Uint32Array.from(triangles)}
  const frame=structuredClone(rest)
  for(const i of [3,7]){
    frame.joints[3*i+1]=-.015
    frame.joints[3*i+2]=.105
    new Quaternion().setFromAxisAngle(new Vector3(1,0,0),.46).toArray(frame.rotations,4*(i-1))
  }
  return {body,rest,frame}
}

test('load, knee flexion and ankle pitch drive different compartments',()=>{
  const rest={pitch:.37,flexion:.02}
  const raised={...rest,pitch:.81}
  const straight=lowerLegDrive(rest,raised,1)
  const flexed=lowerLegDrive(rest,{...raised,flexion:1.5},1)
  assert.ok(straight.gastro>flexed.gastro&&flexed.soleus>straight.soleus)
  assert.ok(lowerLegDrive(rest,raised,0).achilles<straight.achilles)
  assert.ok(lowerLegDrive(rest,{...rest,pitch:0},1).anterior>straight.anterior)
  assert.equal(lowerLegDrive(rest,rest,1).gastro,0)
})

test('a unilateral raise preserves the rig, foot, knee and opposite leg, without duplicating the IK correction',()=>{
  const {body,rest,frame}=fixture()
  const initial=structuredClone(frame)
  applyLowerLeg(body,rest,frame,{})
  assert.deepEqual(frame,initial)
  const digits={calfResponse:100,right:{calfResponse:0}}
  applyLowerLeg(body,rest,frame,digits,[1,1])
  assert.deepEqual(frame.joints,initial.joints)
  assert.deepEqual(frame.rotations,initial.rotations)
  assert.deepEqual(body.anchor,rest.positions)
  let peak=0
  const a=body.anchor,b=frame.positions
  for(let i=0;i<a.length;i+=3){
    const d=Math.hypot(b[i]-a[i],b[i+1]-a[i+1],b[i+2]-a[i+2])
    if(a[i]<0||a[i+1]<=.145||a[i+1]>=.46)assert.equal(d,0)
    peak=Math.max(peak,d)
  }
  assert.ok(peak>.002&&peak<.009)
  const once=b.slice()
  const raw=beforeLegIK(body,rest,{...frame,footLoads:[1,1]},digits,new Float32Array(b.length))
  assert.ok(raw.every((v,i)=>Math.abs(v-a[i])<1e-7))
  assert.deepEqual(b,once)
  applyLowerLeg(body,rest,{...frame,positions:raw},digits,[1,1])
  assert.ok(raw.every((v,i)=>Math.abs(v-once[i])<1e-7))
  const base={left:{padResponse:50},right:{}}
  assert.equal(motionLegInputs({},base),base)
  assert.deepEqual(motionLegInputs(digits,base),{left:{padResponse:50,calfResponse:100},right:{}})
  assert.equal(base.left.calfResponse,undefined)
})

test('the surface fields conserve first-order volume and rotate with the shin',()=>{
  const {body,rest,frame}=fixture()
  const fit=lowerLeg(body,rest,0)
  const {drive}=fit.sample(frame,[1,1])
  const q=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),1.2),v=new Vector3()
  const turned=structuredClone(frame)
  for(const p of [turned.positions,turned.joints])for(let i=0;i<p.length;i+=3)v.fromArray(p,i).applyQuaternion(q).toArray(p,i)
  for(let i=0;i<turned.rotations.length;i+=4)new Quaternion().fromArray(frame.rotations,i).premultiply(q).toArray(turned.rotations,i)
  assert.ok(Math.abs(fit.sample(turned,[1,1]).drive.gastro-drive.gastro)<1e-5)
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
  const tri=body.triangles,p=rest.positions
  const fields=new Map(fit.points.map(pt=>[pt.k,pt]))
  const flux=[0,0,0,0,0]
  for(let i=0;i<tri.length;i+=3){
    const ids=[3*tri[i],3*tri[i+1],3*tri[i+2]]
    a.fromArray(p,ids[0])
    n.crossVectors(b.fromArray(p,ids[1]).sub(a),c.fromArray(p,ids[2]).sub(a))
    for(const k of ids){
      const pt=fields.get(k)
      if(pt)pt.weights.forEach((w,j)=>flux[j]+=w*(pt.a*n.x+pt.b*n.z))
    }
  }
  for(const f of flux)assert.ok(Math.abs(f)<1e-10)
})

test('both inspectors track the same pose without altering it or accumulating strain across seeks',()=>{
  const {body,rest,frame}=fixture()
  const before=structuredClone(frame)
  const models=['left','right'].map(side=>createLowerLegAnatomy(body,side,rest))
  for(const model of models){
    model.update(frame)
    assert.equal(model.parts.filter(p=>p.kind==='muscle').length,10)
    const tendon=model.parts.find(p=>p.label.startsWith('Achilles'))
    const heel=model.parts.find(p=>p.label.startsWith('Calcaneus'))
    assert.ok(tendon.activation>0)
    const end=new Vector3().fromArray(tendon.positions,tendon.positions.length-6)
    let gap=Infinity
    for(let i=0;i<heel.positions.length;i+=3)gap=Math.min(gap,end.distanceTo(new Vector3().fromArray(heel.positions,i)))
    assert.ok(gap<.001)
    const first=tendon.positions.slice()
    model.update(rest)
    assert.notDeepEqual(tendon.positions,first)
    model.update(frame)
    assert.deepEqual(tendon.positions,first)
    for(const part of model.parts)assert.ok(part.positions.every(Number.isFinite))
  }
  for(const [i,a] of models[0].parts.entries()){
    const b=models[1].parts[i]
    assert.equal(a.label,b.label)
    for(let k=0;k<a.positions.length;k++)assert.ok(Math.abs(a.positions[k]-(k%3?1:-1)*b.positions[k])<1e-5)
  }
  assert.deepEqual(frame,before)
})
