import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,ShaderLib,Vector3} from 'three'
import {checkedPair,defaultEyes,editedPair,eyeMatches} from '../../src/portrait/creator-eyes.js'
import {materialPreset,readMaterialPreset,applyMaterialPreset} from '../../src/portrait/eye-settings.js'
import {cornea,portableEye,lids} from '../../src/portrait/cornea.js'
import {scleraTint} from '../../src/portrait/sclera.js'
import {eyeChannels} from '../../src/portrait/eye-motion.js'

test('automatic sclera tint follows linear and UI skin colors without modifying the stored custom color',()=>{
  const s={bUseCustomTint:false,Tint:[.2,.4,.6,1]}
  const tint=skin=>scleraTint(s,{skin,faceFidelity:true})
  const fair=tint('#ffe9db'),deep=tint('#44251d')
  assert.deepEqual(tint(new Color('#ffe9db')),fair)
  assert.ok(deep.every((v,i)=>v>0&&v<fair[i]&&fair[i]<=1))
  assert.ok(deep[0]>deep[2])
  assert.deepEqual(scleraTint(s,{skin:'#44251d'}),[1,1,1])
  assert.deepEqual(tint(undefined),[1,1,1])
  s.bUseCustomTint=true
  for(const skin of ['#ffe9db','#44251d'])assert.deepEqual(tint(skin),[.2,.4,.6])
  assert.deepEqual(s.Tint,[.2,.4,.6,1])
})

test('shared fidelity edits change only the specified fields and survive asymmetric preset transfer',()=>{
  const old=structuredClone(defaultEyes)
  for(const eye of Object.values(old))delete eye.Iris.Relief
  const original=checkedPair(old)
  assert.equal(original.EyeRight.Iris.Relief,1)
  const a=editedPair(original,'right','Iris',{Relief:0,IrisPattern:'Iris004'})
  const b=editedPair(a,'left','Iris',{Relief:2})
  const c=editedPair(b,'right','Sclera',{bUseCustomTint:true,Tint:[.21,.37,.76,1]})
  const d=editedPair(c,'both','Pupil',{Feather:.76},true)
  const target={}
  applyMaterialPreset(target,readMaterialPreset(JSON.stringify(materialPreset({eyeSource:'creator',creatorEyes:d},'Pair'))))
  assert.deepEqual(target.creatorEyes,d)
  const {EyeLeft:left,EyeRight:right}=target.creatorEyes
  assert.equal(left.Pupil.Feather,.76)
  assert.equal(right.Pupil.Feather,.76)
  assert.deepEqual(right.Iris,a.EyeRight.Iris)
  assert.deepEqual(right.Sclera,c.EyeRight.Sclera)
  assert.equal(left.Iris.Relief,2)
  assert.equal(eyeMatches(original,editedPair(original,'left','Iris',{Relief:0})),false)
  assert.throws(()=>editedPair(original,'left','Iris',{Relief:-1}))
  assert.deepEqual(original,defaultEyes)
})

test('blink sampling follows an in-place pose and portable normals preserve the live eye textures',()=>{
  const anchor=new Float32Array(3*24049)
  for(const [index,id] of lids[1][0].entries())anchor.set([.015+index*.0014,1.615,.11],3*id)
  const {material,update}=cornea({anchor},1,new Vector3(.032,1.60983,.0948))
  const shader={...ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  let portable
  try{
    update({})
    assert.equal(portableEye(material),null)
    const options={faceFidelity:true}
    update(options)
    const lid=shader.uniforms.eyeLids.value
    const first=lid[32]
    for(const id of lids[1][0])anchor[3*id+1]-=.008
    update(options)
    assert.ok(Math.abs(first-lid[32]-8)<.001)
    const pixels=material.map.image.data.slice()
    portable=portableEye(material)
    const {mat}=portable
    assert.notEqual(mat,material)
    assert.notEqual(mat.map,material.map)
    assert.ok(mat.map.image.data.every((v,i)=>i%4===3?v===255:v===pixels[i]))
    assert.ok(mat.normalMap.image.data.some((v,i)=>i%4===0&&Math.abs(v-128)>5))
    assert.deepEqual(material.map.image.data,pixels)
    update({})
    assert.equal(portableEye(material),null)
  }finally{portable?.dispose();material.map.dispose();material.dispose()}
})

test('a partial rig keeps a usable glance and blink without writing missing channels',()=>{
  const base=[.2,.1,.3,.6]
  const step=eyeChannels(['eyeLookLeftL','eyeLookRightL','eyeBlinkL','other'],base)
  const frame=step({x:.5,y:0,blink:.4})
  assert.ok(Math.abs(frame[1]-.25)<1e-6)
  assert.ok(Math.abs(frame[2]-.58)<1e-6)
  assert.equal(frame[3],.6)
  assert.equal(Object.hasOwn(frame,-1),false)
  assert.deepEqual(base,[.2,.1,.3,.6])
})

test('globe UVs keep front placement, spread grazing samples and hide the second iris on the back',async()=>{
  const {globeUV,diameter}=await import('../../src/portrait/iris.js')
  const origin=new Vector3(.03,1.61,.093)
  const xyz=[]
  const radius=diameter/2000
  for(let i=0;i<=160;i++){
    const a=i*Math.PI/180
    xyz.push(origin.x+radius*Math.sin(a),origin.y,origin.z+radius*Math.cos(a))
  }
  const uv=globeUV(xyz,origin,true)
  const projected=globeUV(xyz,origin,false)
  assert.deepEqual(uv.slice(0,80),projected.slice(0,80))
  assert.ok(uv[180]-uv[178]>.0005)
  assert.ok(uv.every(v=>v>=0&&v<=1))
  assert.ok(projected[320]<.75&&uv[320]>.93)
})

test('the corneal waterline uses projected lower margins after the weld and pose',async()=>{
  const {lidRims,projectEyeMargins}=await import('../../src/portrait/cornea.js')
  const anchor=new Float32Array(3*24049)
  for(const [j,id] of lidRims[1].entries())anchor.set([.015+j*.0016,1.603,.11],3*id)
  const {material,update}=cornea({anchor},1,new Vector3(.032,1.60983,.0948))
  const shader={...ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  try{
    update({faceFidelity:true})
    const line=shader.uniforms.eyeLids.value
    const before=line[33]
    const visible=anchor.slice()
    for(const id of lidRims[1])visible[3*id+1]+=.0018
    projectEyeMargins(material,visible)
    assert.ok(Math.abs(line[33]-before-1.8)<.001)
    update({faceFidelity:true,eyeWetness:44})
    assert.ok(Math.abs(line[33]-before-1.8)<.001)
    update({})
    assert.equal(line[33],before)
  }finally{material.map.dispose();material.dispose()}
})
