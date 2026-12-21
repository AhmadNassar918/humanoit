import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fiberState,lightFibers,updateFiberFrame} from '../../src/portrait/fiber-light.js'
import {fiberShadows} from '../../src/portrait/fiber-shadow.js'
import {fiberInView,previewFiberCulling} from '../../src/portrait/fiber-culling.js'

function setup(){
  const scene=new T.Scene(),face=new T.Group()
  const material=new T.MeshStandardMaterial(),body=new T.Mesh(new T.PlaneGeometry(1,1),material)
  body.position.y=1.57
  const figure={mesh:body,surface:{material},group:scene,portrait:{face,group:face}}
  fiberShadows(body,figure.portrait)
  const geometry=new T.PlaneGeometry(.0001,.004).translate(0,1.57,.09)
  geometry.setAttribute('color',new T.Float32BufferAttribute(Array(16).fill(1),4))
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2))
  const mesh=updateFiberFrame(lightFibers(new T.Mesh(geometry),{},'beard'))
  mesh.layers.enable(3)
  face.add(mesh)
  scene.add(face,body)
  const renderer={info:{render:{frame:1}},getCurrentViewport:v=>v.set(0,0,512,512)}
  const camera=new T.OrthographicCamera(-1,1,1,-1)
  camera.position.set(0,1.57,2)
  camera.userData.studioViewport=true
  const pass=previewFiberCulling()
  function prepare(){
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    pass.prepare(renderer,camera,figure)
    return camera.layers.test(mesh.layers)
  }
  return {mesh,body,prepare,scene,renderer,camera,pass,state:fiberState(mesh)}
}

test('fully transferred ribbons skip render-list collection but supply both shadow and pigment',()=>{
  const {mesh,body,prepare,scene,renderer,camera,pass,state}=setup()
  const mask=mesh.layers.mask
  assert.equal(prepare(),false)
  assert.equal(fiberInView(camera,mesh),true)
  assert.equal(fiberInView(camera.clone(),mesh),false)
  body.onBeforeRender(renderer,scene,camera,body.geometry,body.material)
  assert.equal(state.fiberFade.value,1)
  const bytes=state.fiberField.value.image.data
  assert.ok(bytes.subarray(0,bytes.length/2).some(Boolean))
  assert.ok(bytes.subarray(bytes.length/2).some(Boolean))
  pass.restore()
  assert.equal(mesh.layers.mask,mask)
  assert.equal(mesh.geometry.drawRange.count,Infinity)
  camera.zoom=3
  assert.equal(prepare(),true)
})

test('keep long tips, inspection, shadow-only, fidelity and non-studio passes, or missing receivers',()=>{
  const {mesh,body,prepare,camera,state}=setup()
  for(const [obj,key,value] of [[state,'reach',.009],[state,'quality','high'],[state.fiberDebug,'value',1],
    [state.fiberShadowOnly,'value',true],[mesh.userData,'fiberLayer','lash'],[mesh,'castShadow',true],
    [body,'visible',false],[body,'material',new T.MeshBasicMaterial()],[body.position,'x',4],
    [camera.userData,'studioViewport',false]]){
    const before=obj[key]
    obj[key]=value
    assert.equal(prepare(),true,key)
    obj[key]=before
  }
  mesh.layers.set(3)
  assert.equal(prepare(),false)
  assert.equal(fiberInView(camera,mesh),false)
})

test('reject only known live bounds outside the lens, leaving room for the filter at the edge',()=>{
  const {mesh,prepare,state,pass}=setup()
  state.quality='high'
  state.pose={}
  Object.defineProperty(state,'points',{get(){assert.fail('Do not materialize CPU stations for culling')}})
  mesh.position.x=2
  assert.equal(prepare(),true)
  state.bounds=new T.Sphere(new T.Vector3(0,1.57,.09),.05)
  assert.equal(prepare(),false)
  pass.restore()
  mesh.position.x=1.051
  assert.equal(prepare(),true)
})
