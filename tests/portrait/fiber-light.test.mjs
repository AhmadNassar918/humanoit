import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fiberColor,lightFibers,updateFiberFrame,fiberLOD} from '../../src/portrait/fiber-light.js'
import {groomVisibility} from '../../src/portrait/fiber-visibility.js'
import {fiberShadows,fiberBlend} from '../../src/portrait/fiber-shadow.js'

function strip(layer='beard',look={}){
  const g=new T.BufferGeometry()
  const p=[],n=[],uv=[],colors=[],ids=[]
  for(let i=0;i<12;i++){
    for(let k=0;k<=2;k++){
      const v=p.length/3
      if(k)ids.push(v-2,v-1,v,v-1,v+1,v)
      for(const s of [0,1]){
        p.push(i*.00008+(s-.5)*.00009,1.57+k*.001,.09+k*.00025)
        n.push(0,0,1)
        uv.push(s,k/2)
        colors.push(.25,.09,.04,1)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.setIndex(ids)
  return updateFiberFrame(lightFibers(new T.Mesh(g,null),look,layer))
}
function compile(material){
  const shader={...T.ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  return shader
}
function setup(){
  const scene=new T.Scene(),face=new T.Group()
  const body=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial())
  const light=new T.DirectionalLight()
  light.position.set(-1,1,1)
  const mesh=strip(),long=strip('mustache',{mustacheLengthMm:20})
  face.add(mesh,long)
  scene.add(body,face,light)
  fiberShadows(body,{face,group:face})
  const renderer={info:{render:{frame:0}},getCurrentViewport:v=>v.set(0,0,512,512)}
  const camera=new T.OrthographicCamera(-.5,.5,.5,-.5)
  function prepare(zoom){
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    scene.updateMatrixWorld()
    renderer.info.render.frame++
    body.onBeforeRender(renderer,scene,camera,body.geometry,body.material)
  }
  return {body,mesh,long,face,renderer,scene,camera,prepare,light}
}

test('fiber pigment remains deterministic across whitening, melanin, tint and linked layers',()=>{
  const options={beardVariation:0,mustacheVariation:0,beardColor:'#583725',mustacheColor:'#ffddee'}
  const seed=.71,c=new T.Color()
  const plain=fiberColor(options,'beard',seed)
  assert.deepEqual(plain,new T.Color(options.beardColor))
  const darker=fiberColor({...options,beardMelanin:45},'beard',seed)
  assert.ok(darker.r<plain.r&&darker.b<plain.b)
  const warmer=fiberColor({...options,beardRedness:100},'beard',seed)
  assert.ok(warmer.r/warmer.g>plain.r/plain.g)
  const gray=fiberColor({...options,beardGray:100},'beard',seed)
  assert.equal(fiberColor(options,'beard',seed,0,c,1),c)
  assert.deepEqual(gray,c)
  const dye={...options,beardDye:100,beardDyeColor:'#007fab'}
  assert.deepEqual(fiberColor(dye,'mustache',seed),new T.Color(dye.beardDyeColor))
  assert.deepEqual(fiberColor({...dye,mustacheLinked:false},'mustache',seed),new T.Color(dye.mustacheColor))
  assert.deepEqual(fiberColor(options,'beard',seed),plain)
})

test('tangent and clearance follow a reused position buffer and reset at every root',()=>{
  const mesh=strip()
  const {position,fiberTangent:axis,fiberOffset:offset}=mesh.geometry.attributes
  const original=position.array.slice()
  assert.ok(axis.getY(4)>.95&&axis.getY(6)>.95)
  assert.ok(Math.abs(axis.getW(4)-.0005)<1e-7)
  assert.equal(axis.getW(6),0)
  assert.equal(offset.getX(0),-offset.getX(1))
  updateFiberFrame(mesh)
  assert.deepEqual(position.array,original)
  const v=axis.version
  position.setY(5,1.566)
  position.setY(4,1.566)
  updateFiberFrame(mesh)
  assert.ok(axis.version>v)
  assert.ok(axis.getY(4)<-.9&&axis.getY(6)>.9)
  position.array.fill(0)
  updateFiberFrame(mesh)
  assert.ok(axis.array.every(Number.isFinite))
})

test('active skin and fibers share the same optical field across camera and lighting changes',()=>{
  const {body,mesh,long,prepare,light}=setup()
  const inactive=compile(body.material)
  assert.doesNotMatch(inactive.vertexShader,/sampler3D fiberField/)
  prepare(4)
  const shader=compile(body.material),fiber=compile(mesh.material)
  assert.match(shader.vertexShader,/sampler3D fiberField/)
  assert.doesNotMatch(shader.fragmentShader,/sampler3D fiberField/)
  assert.equal(shader.uniforms.fiberField,inactive.uniforms.fiberField)
  const near=shader.uniforms.fiberField.value
  assert.equal(fiber.uniforms.fiberField.value,near)
  assert.equal(near.format,T.RedFormat)
  const nearVersion=near.version
  assert.ok(fiber.uniforms.fiberKeyVS.value.x<0)
  light.position.x=1
  prepare(3)
  assert.equal(near.version,nearVersion)
  assert.ok(fiber.uniforms.fiberKeyVS.value.x>0)
  prepare(1)
  const tex=shader.uniforms.fiberField.value
  assert.equal(fiber.uniforms.fiberField.value,tex)
  const bytes=tex.image.data,mid=bytes.length/2
  assert.ok(bytes.subarray(0,mid).some(v=>v>0))
  assert.ok(bytes.subarray(mid).some(v=>v>0))
  assert.ok(near.image.data.every((x,i)=>x===bytes[mid+4*i]),'both paths give identical extinction')
  const first=tex.version
  mesh.visible=false
  prepare(1)
  assert.ok(tex.version>first)
  assert.ok(bytes.subarray(0,mid).every(v=>!v),'long overhangs do not imprint on distant skin')
  assert.ok(bytes.subarray(mid).some(v=>v>0),'they still cast light-dependent shadows')
  long.visible=false
  prepare(1)
  assert.doesNotMatch(compile(body.material).fragmentShader,/fiberFilm/)
  mesh.visible=true
  lightFibers(mesh,{beardRootShadow:0},'beard')
  prepare(1)
  assert.ok(bytes.subarray(mid).every(v=>!v))
  assert.ok(bytes.subarray(0,mid).some(v=>v>0))
  let disposed=false
  tex.addEventListener('dispose',()=>disposed=true)
  body.material.dispose()
  assert.ok(disposed)
})

test('film and geometry crossfade smoothly and omit only the current camera draw',()=>{
  const {mesh,renderer,scene,camera,prepare,long}=setup()
  prepare(5)
  assert.equal(fiberLOD(mesh),0)
  prepare(1.55)
  assert.ok(fiberLOD(mesh)>0&&fiberLOD(mesh)<1)
  prepare(.4)
  assert.equal(fiberLOD(mesh),1)
  assert.equal(fiberLOD(long),0)
  const g=mesh.geometry,n=g.drawRange.count
  mesh.material.onBeforeRender(renderer,scene,camera,g)
  assert.equal(g.drawRange.count,0)
  mesh.onAfterRender(renderer,scene,camera,g,mesh.material)
  assert.equal(g.drawRange.count,n)
  mesh.material.onBeforeRender(renderer,scene,camera.clone(),g)
  assert.equal(g.drawRange.count,n)
  assert.equal(fiberLOD(mesh),0)
  assert.equal(fiberBlend('high',.1),0)
  assert.ok(fiberBlend('low',1.1)>fiberBlend('auto',1.1))
  lightFibers(mesh,{fiberDebug:'roots'},'beard')
  prepare(.4)
  assert.equal(fiberLOD(mesh),0)
})

test('transient isolation separates local shadows and distant pigment, and restores both',()=>{
  const {body,mesh,long,prepare}=setup()
  long.visible=false
  const set=flags=>{
    lightFibers(mesh,{[groomVisibility]:flags},'beard')
    prepare(.3)
  }
  set({beard:false})
  assert.equal(mesh.material.visible,false)
  assert.doesNotMatch(compile(body.material).fragmentShader,/fiberFilm/)
  set({beard:false,shadowOnly:true})
  assert.equal(compile(mesh.material).uniforms.fiberShadowOnly.value,true)
  assert.equal(fiberLOD(mesh),0)
  const field=compile(body.material).uniforms.fiberField.value.image.data
  assert.ok(field.subarray(0,field.length/2).every(x=>!x))
  assert.ok(field.subarray(field.length/2).some(x=>x))
  set({shadow:false})
  assert.equal(fiberLOD(mesh),1)
  assert.ok(field.subarray(0,field.length/2).some(x=>x))
  assert.ok(field.subarray(field.length/2).every(x=>!x))
  set()
  assert.equal(mesh.material.visible,true)
  assert.ok(field.subarray(field.length/2).some(x=>x))
})

test('the film follows local motion and clears old cells through near and distant transitions',()=>{
  const {body,mesh,face,prepare,long}=setup()
  long.visible=false
  prepare(.5)
  const {fiberField}=compile(body.material).uniforms
  const tex=fiberField.value,bytes=tex.image.data,original=bytes.slice(),first=tex.version
  face.position.z=.3
  prepare(.5)
  assert.equal(first,tex.version,'rigid motion stays in follower space')
  mesh.position.x=.04
  prepare(.5)
  assert.ok(tex.version>first)
  assert.ok(bytes.every((v,i)=>!v||!original[i]),'no coverage left at old location')
  prepare(5)
  assert.equal(fiberField.value.format,T.RedFormat)
  mesh.position.x=0
  prepare(.5)
  assert.equal(fiberField.value,tex)
  assert.deepEqual(bytes,original)
})
