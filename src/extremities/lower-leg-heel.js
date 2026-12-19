import {Quaternion,SphereGeometry,Vector3} from 'three'

// Two small rigid landmarks join the calf study to the native foot joint.
// Fit their dimensions in the neutral heel, not from the posed floor height.
// These are not a replacement for the detailed foot study.
export function heelAttachment(leg,rest){
  const {basis,map,section,ids}=leg
  const v=new Vector3(),rot=new Quaternion(),inv=new Quaternion()
  if(rest.rotations)inv.fromArray(rest.rotations,4*ids.foot).invert()
  let depth=0,height=0
  for(const i of map){
    v.fromArray(rest.positions,3*i).sub(basis.ankle)
    if(v.dot(basis.front)>.015||v.dot(basis.up)>0)continue
    height=Math.max(height,-v.dot(basis.up))
    depth=Math.max(depth,-v.dot(basis.front))
  }
  if(height<.02||depth<.012)return
  const [x,,width]=section(0)
  function local(xOffset,y,z){
    return new Vector3().addScaledVector(basis.out,x+xOffset*width)
      .addScaledVector(basis.up,y*height).addScaledVector(basis.front,z*depth)
  }
  function bone(label,transform){
    const g=new SphereGeometry(1,24,14)
    const bind=g.attributes.position.array
    for(let i=0;i<bind.length;i+=3)transform(bind[i],bind[i+1],bind[i+2]).toArray(bind,i)
    const part={kind:'bone',label,positions:bind.slice(),indices:g.index.array}
    g.dispose()
    return {part,bind}
  }
  const bones=[
    bone('Talus · ankle landmark',(x,y,z)=>local(.51*x,.175*y-.225,.302*z-.017)),
    bone('Calcaneus · heel landmark',(x,y,z)=>local(.55*x*(1-.13*z),.194*y-.61+.049*z,.56*z-.255))
  ]
  const bindPoint=local(0,-.659,-.815)
  const insertion=new Vector3(),rear=new Vector3(),across=new Vector3()
  function update(frame,space){
    if(frame.rotations&&rest.rotations)rot.fromArray(frame.rotations,4*ids.foot).multiply(inv)
    else rot.setFromUnitVectors(basis.up,space.up)
    for(const {bind,part} of bones){
      for(let i=0;i<bind.length;i+=3){
        v.fromArray(bind,i).applyQuaternion(rot).add(space.ankle).toArray(part.positions,i)
        part.ground=Math.min(part.ground,v.y*1000)
      }
    }
    insertion.copy(bindPoint).applyQuaternion(rot).add(space.ankle)
    rear.copy(basis.front).negate().applyQuaternion(rot)
    across.copy(basis.out).applyQuaternion(rot)
  }
  // Fan the insertion over the posterior surface, not through the heel.
  // The distal cap centre is the contact point on the calcaneus.
  function attach(target,ankleRing,offset,t,x,z){
    return target.fromArray(ankleRing,offset).lerp(insertion,t)
      .addScaledVector(across,t*x).addScaledVector(rear,t*(.0016-z*.3+depth*.085*(1-t)))
  }
  return {parts:bones.map(b=>b.part),update,attach,insertion}
}
