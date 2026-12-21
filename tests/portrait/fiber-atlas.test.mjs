import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fiberShadows} from '../../src/portrait/fiber-shadow.js'
import {fiberState,lightFibers,updateFiberFrame} from '../../src/portrait/fiber-light.js'
import {ribbonGeometry} from '../../src/portrait/fiber-ribbon.js'

test('atlas follows pose versions, reuses both channels across zoom and restores the active attachment',()=>{
  const scene=new T.Scene(),face=new T.Group(),body=new T.Mesh(undefined,new T.MeshStandardMaterial())
  const hair=lightFibers(new T.Mesh(ribbonGeometry(1,1)),{},'beard')
  const g=hair.geometry
  g.attributes.position.array.set([0,1.57,.09,.0001,1.57,.09,0,1.574,.09,.0001,1.574,.09])
  g.attributes.color.array.fill(1)
  updateFiberFrame(hair)
  scene.add(body,face)
  face.add(hair)
  fiberShadows(body,{face,group:face})
  const state=fiberState(hair)
  let syncs=0
  state.pose={uniforms:{},version:1,maxStep:.004,sync(){syncs++}}
  const camera=new T.OrthographicCamera(-.5,.5,.5,-.5)
  const target=new T.WebGLCubeRenderTarget(64),draws=[],clears=[]
  let active,complete=true
  const gl={getParameter:()=>[1,64],FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>+complete,
    clearBufferfv:(type,i)=>clears.push(i)}
  const renderer={
    isWebGLRenderer:true,capabilities:{maxVertexTextures:16,maxTextureSize:4096},extensions:{has:()=>true},
    info:{render:{frame:0}},getCurrentViewport:v=>v.set(0,0,512,512),
    getRenderTarget:()=>target,getActiveCubeFace:()=>3,getActiveMipmapLevel:()=>1,
    setRenderTarget:(...args)=>active=args,getContext:()=>gl,state:{buffers:{color:{setMask(){}}}},
    renderBufferDirect:(cam,s,geometry,material,obj)=>draws.push([obj.type,geometry.drawRange.count])
  }
  function render(zoom){
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    renderer.info.render.frame++
    body.onBeforeRender(renderer,scene,camera,body.geometry,body.material)
    assert.deepEqual(active,[target,3,1])
  }
  render(4)
  const field=state.fiberField.value
  assert.ok(field.isRenderTargetTexture)
  assert.deepEqual(clears,[0,1])
  assert.deepEqual(draws,[['Points',4],['Mesh',3]])
  render(.2)
  assert.equal(state.fiberFade.value,1)
  assert.equal(draws.length,2)
  state.pose.version++
  render(.2)
  assert.equal(draws.length,4)
  assert.equal(syncs,0)
  assert.equal(state.fiberField.value,field)
  let released=false
  field.renderTarget.addEventListener('dispose',()=>released=true)
  body.material.dispose()
  assert.ok(released)
  complete=false
  render(.2)
  assert.ok(state.fiberField.value.isData3DTexture)
  assert.equal(syncs,1)
  assert.equal(draws.length,4)
  assert.equal(body.material.defines.FIBER_ATLAS,undefined)
  assert.equal(hair.material.defines.FIBER_ATLAS,undefined)
})
