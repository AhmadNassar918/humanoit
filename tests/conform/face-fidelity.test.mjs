import test from 'node:test'
import assert from 'node:assert/strict'
import {HEAD,LEFT,RIGHT,LIDS,JOINTS} from '../../src/head/archive.js'
import {neckBlend} from '../../src/head/neck.js'
import {applyPartOffsets,checkPartOffsets} from '../../src/head/part-offsets.js'
import {alignParts} from '../../src/conform/alignment.js'
import {replaceOptionalParts,fittedSettings} from '../../src/conform/face-settings.js'
import {scanDistance} from '../../src/conform/scan-error.js'

const field=Float32Array.from({length:3*(JOINTS+LIDS)},(_,i)=>Math.sin(i*.29))
const model={neutral(settings){
  const d=applyPartOffsets(field,settings.partOffsets)
  const part=(a,b)=>d.slice(3*(JOINTS+a),3*(JOINTS+b))
  return {joints:d.slice(0,JOINTS*3),head:part(0,HEAD),teeth:part(HEAD,LEFT),eyeLeft:part(LEFT,RIGHT),eyeRight:part(RIGHT,LIDS)}
}}
const original={preset:'synthetic',precision:{points:{7:[1,2,3,4]}},hfVariant:3,hfStrength:.42,
  values:{jawWidth:10},templateFit:[[2]],expression:{smile:.71},rawExpression:{blink:.22},neckFit:{width:2},neckInfluence:.3}
const exact={alignLoose:true,translation:false}
test('a loose part retains the live identity and replaces only its previous offsets',async()=>{
  const old=structuredClone(original)
  const base=model.neutral(old),eye=base.eyeLeft.slice(),teeth=base.teeth.slice()
  eye[20]+=.5
  teeth[0]-=.125
  const first=await replaceOptionalParts(model,old,{eyeLeft:eye},exact)
  const second=await replaceOptionalParts(model,first.head,{teeth},exact)
  const saved=JSON.parse(JSON.stringify(second.head))
  checkPartOffsets(saved.partOffsets)
  assert.deepEqual(model.neutral(saved),{...base,eyeLeft:eye,teeth})
  assert.deepEqual(await replaceOptionalParts(model,saved,{teeth},exact),second)
  const reset=await replaceOptionalParts(model,saved,{eyeLeft:base.eyeLeft},exact)
  assert.deepEqual(model.neutral(reset.head),{...base,teeth})
  assert.deepEqual(old,original)
  assert.deepEqual({...saved,partOffsets:undefined},{...old,partOffsets:undefined})
  await assert.rejects(replaceOptionalParts(model,saved,{eyeLeft:eye.slice(3)},exact),/Invalid/)
  await assert.rejects(replaceOptionalParts(model,saved,{teeth:teeth.map(()=>100)},exact),/alignment/)
  assert.deepEqual(saved,second.head)
})
test('reject malformed offsets, unsupported slots and nonfinite payloads',()=>{
  checkPartOffsets(undefined)
  for(const corrupt of [null,[],{head:''},{eyeRight:'BAD'},{teeth:'/'.repeat(16*(LEFT-HEAD))}]){
    assert.throws(()=>checkPartOffsets(corrupt))
  }
  assert.equal(applyPartOffsets(field),field)
})
test('one template alignment carries optional eyes and teeth, with independent scale and rotation switches',async()=>{
  const original={head:Float32Array.of(0,0,0, 2,0,0, 0,3,0, 0,0,4),teeth:Float32Array.of(1,1,0,1,2,1,2,1,2),eyeRight:Float32Array.of(2,2,1)}
  const input=Object.fromEntries(Object.entries(original).map(([k,p])=>[k,p.map((x,i)=>i%3===0?7-p[i+1]*2:i%3===1?9+p[i-1]*2:x*2-1)]))
  const result=await alignParts(input,original)
  assert.deepEqual(Object.keys(result.transforms),['head'])
  for(const k in original)assert.ok(result.parts[k].every((x,i)=>Math.abs(x-original[k][i])<1e-5))
  const exact=await alignParts(input,original,{translation:false})
  assert.deepEqual(exact.parts,input)
  const locked=await alignParts({teeth:input.teeth},original,{alignLoose:true,scale:false,rotation:false})
  assert.equal(locked.transforms.teeth.scale,1)
  assert.equal(locked.transforms.teeth.matrix[0],1)
})
test('measured heads start with full fit correction and no added relief, neck choice is reversible',()=>{
  const face=fittedSettings(original,{preset:'head'},0)
  assert.equal(face.detailScale,1)
  assert.equal(face.hfVariant,0)
  assert.equal(face.hfStrength,.42)
  assert.deepEqual(face.expression,original.expression)
  assert.deepEqual(face.rawExpression,original.rawExpression)
  assert.deepEqual(face.neckFit,original.neckFit)
  assert.equal(face.neckInfluence,0)
  assert.equal(fittedSettings(original,{}).neckInfluence,.3)
  assert.throws(()=>fittedSettings(original,{},2))
  const anchor=new Float32Array(3*HEAD).fill(2)
  anchor.set([0,1.4,0, 0,1.5,-.1, 0,1.58,.1])
  const blend=neckBlend(anchor),delta=new Float32Array(field.length).fill(1),k=JOINTS*3
  const out=blend(delta,face.neckInfluence)
  assert.equal(out[k],0)
  assert.ok(out[k+3]>0&&out[k+3]<1)
  assert.equal(out[k+6],1)
  assert.equal(blend(delta,1),delta)
  assert.equal(delta[k],1)
})
test('reverse head distance ignores the body and reveals a missed scan surface',()=>{
  const fit=new Float32Array(3*(HEAD+3))
  fit.set([0,0,0, 1,0,0, 0,1,0])
  fit.set([0,0,2, 1,0,2, 0,1,2],3*HEAD)
  const target={variant:'head',positionsCm:new Float32Array([...fit.slice(0,9),...fit.slice(-9)]),
    triangles:Uint32Array.of(0,1,2,3,4,5)}
  const q=scanDistance(fit,target,Uint32Array.of(0,1,2,HEAD,HEAD+1,HEAD+2))
  assert.equal(q.rms,0)
  assert.equal(q.count,HEAD)
  assert.equal(q.reverseGaps.samples,6)
  assert.equal(q.reverseGaps.maxMm,20)
  assert.equal(q.worstScanIndex,3)
})

test('assembled check preserves scale and pose, reports local gaps and restores live work buffers on failure',async()=>{
  const {assembledHead,assemblyReport}=await import('../../src/conform/assembled-check.js')
  const triangle=Float32Array.of(-1,0,0, 1,0,0, 0,2,0)
  const pose={head:original,pose:'test',angles:{head:6},look:{faceFidelity:true}}
  const fit={face:{snapshot:{},templateFit:[]},reconstructedPositionsCm:triangle.map((x,i)=>i%3===0?x+4:x)}
  let restores=0
  const ctx={runtime:{root:{head:{withTemporaryNeutral:(snapshot,render)=>render('dna:temporary')}}},
    draw:()=>restores++,snapshot:()=>structuredClone(pose),fitIdentity:(_,s)=>{
      assert.equal(s.head.preset,'dna:temporary')
      assert.equal(s.head.neckInfluence,.5)
      assert.deepEqual(s.head.expression,{})
      return {restPositions:triangle.map(x=>x*s.head.scale*.01)}
    }}
  const frame=assembledHead(ctx,fit,.5,1.2)
  assert.equal(restores,1)
  assert.ok(Math.abs(frame.positionsCm[3]-frame.positionsCm[0]-2.4)<1e-5)
  assert.equal(pose.head,original)
  const indices=Uint32Array.of(0,1,2)
  const distances=scanDistance(frame.positionsCm,{variant:'head',positionsCm:fit.reconstructedPositionsCm,triangles:indices},indices)
  const report=assemblyReport(frame,distances,[{region:'head',name:'P6',index:0},{region:'head',name:'P36',index:2}])
  assert.equal(report.local.Eyes.samples,1)
  assert.equal(report.local.Neck.samples,1)
  assert.ok(report.forward.rmsMm>0)
  assert.equal(report.reverse.samples,3)
  ctx.fitIdentity=()=>{throw Error('unavailable')}
  assert.throws(()=>assembledHead(ctx,fit,.5,1),/unavailable/)
  assert.equal(restores,2)
})

test('without a Worker the browser can parse, measure and cancel a local scan',async()=>{
  const {readScan,measureScan}=await import('../../src/conform/read-scan.js')
  const file=new File(['v 0 0 0\nv 0 1 0\nv 1 0 0\nf 1 2 3\n'],'triangle.obj')
  const mesh=await readScan(file)
  const target={positionsCm:mesh.positions,triangles:mesh.triangles,variant:'head'}
  const check=await measureScan(mesh.positions,target,null,mesh.triangles)
  assert.equal(check.rms,0)
  assert.equal(check.reverseGaps.rmsMm,0)
  const stop=new AbortController()
  const pending=readScan(file,{signal:stop.signal})
  stop.abort()
  await assert.rejects(pending,{name:'AbortError'})
})

test('moving a seven-point registration mark is one reversible edit, unrelated marks survive',async()=>{
  const {markHistory}=await import('../../src/precision/solve/marks.js')
  const h=markHistory()
  h.place(3,[25,38]);h.place(5,[39,50])
  h.place(3,[50,88]);h.place(3,[50,88])
  assert.throws(()=>h.place(5,[50,88]),/distinct/)
  h.undo()
  assert.deepEqual(h.value,{3:[25,38],5:[39,50]})
  h.replace({1:[42,18]})
  h.undo()
  assert.deepEqual(h.value,{3:[25,38],5:[39,50]})
  h.undo();h.undo()
  assert.deepEqual(h.value,{})
  assert.equal(h.canUndo,false)
})
