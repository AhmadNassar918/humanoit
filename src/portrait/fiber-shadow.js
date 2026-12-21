import * as T from 'three'
import {atlasSampler,fiberAtlas,supportsFiberAtlas} from './fiber-atlas.js'
import {fiberBlend,fiberInView,fiberTransfer,fiberPixels} from './fiber-culling.js'
export {fiberBlend} from './fiber-culling.js'
import {materialSource} from '../studio/material-variants.js'
import {fiberState} from './fiber-light.js'

// Fixed grid in the portrait follower's local metres. During articulation
// the skin and ribbons sample the same lattice. Camera motion never causes
// a rebin. One cell is 2.5 mm, small enough to separate brows and lids.
const w=88,h=108,d=68,plane=w*h,count=plane*d,scale=400
const origin=new T.Vector3(-.11,1.424,-.015)
const extent=new T.Vector3(w,h,d)

function lattice(packed){
  const bytes=new Uint8Array(count*(packed?8:1))
  const field=new T.Data3DTexture(bytes,w,h,packed?2*d:d)
  if(!packed)field.format=T.RedFormat
  field.minFilter=field.magFilter=T.LinearFilter
  return field
}

// At close range the skin needs only extinction, an eighth of the
// bandwidth of the combined field. The distant pass adds premultiplied
// pigment in the front half. Single sampler even on a fully mapped skin.
function fiberVolume(){
  const shadow=lattice(false),depth=new Float32Array(count),dirty=new Uint32Array(count)
  let packed,film,previous,used=0
  function block(i,amount){
    if(!depth[i])dirty[used++]=i
    depth[i]+=amount
  }
  function paint(i,weight,extinction,mass,r,g,b){
    const j=4*i
    if(!depth[i]&&!film[j+3])dirty[used++]=i
    const alpha=weight*mass
    depth[i]+=weight*extinction
    film[j]+=alpha*r
    film[j+1]+=alpha*g
    film[j+2]+=alpha*b
    film[j+3]+=alpha
  }
  function add(mesh,withFilm){
    const state=fiberState(mesh)
    state.pose?.sync()
    const {points:p,widths}=state
    const {uv,color}=mesh.geometry.attributes,tex=uv.array,col=color.array
    const strength=state.fiberRoot.value,transfer=withFilm?state.transfer:0
    if(!(strength||transfer))return
    // The built-in grooms already share the skull follower. Only an
    // independently transformed child needs a change of basis.
    const m=state.local?.elements
    const modelScale=(m?state.local.getMaxScaleOnAxis():1)*scale*mesh.material.opacity
    const ox=origin.x,oy=origin.y,oz=origin.z
    let x=0,y=0,z=0,width=0
    for(let i=0,j=0;i<widths.length;i++,j+=3){
      const px=p[j],py=p[j+1],pz=p[j+2]
      const X=((m?m[0]*px+m[4]*py+m[8]*pz+m[12]:px)-ox)*scale
      const Y=((m?m[1]*px+m[5]*py+m[9]*pz+m[13]:py)-oy)*scale
      const Z=((m?m[2]*px+m[6]*py+m[10]*pz+m[14]:pz)-oz)*scale
      const size=widths[i]*modelScale*col[8*i+3]
      if(tex[4*i+1]>0){
        const dx=X-x,dy=Y-y,dz=Z-z
        const length=Math.sqrt(dx*dx+dy*dy+dz*dz)
        const steps=Math.max(1,Math.min(48,Math.ceil(length)))
        const area=.5*(size+width)*length/steps
        const r=col[8*i],g=col[8*i+1],b=col[8*i+2]
        const extinction=area*strength*Math.max(.28,1-.22*r-.43*g-.07*b)
        const mass=area*transfer
        if(area>0)for(let j=0;j<steps;j++){
          const t=(j+.5)/steps
          const a=x+dx*t,bx=y+dy*t,c=z+dz*t
          if(a<1||bx<1||c<1||a>=w-2||bx>=h-2||c>=d-2)continue
          const u=a-(a|0),v=bx-(bx|0),f=c-(c|0)
          const k=(a|0)+w*(bx|0)+plane*(c|0)
          const a0=(1-u)*(1-v),a1=u*(1-v),a2=(1-u)*v,a3=u*v
          for(let side=0;side<2;side++){
            const q=side?f:1-f
            if(!q)continue
            const index=k+plane*side
            if(withFilm){
              paint(index,q*a0,extinction,mass,r,g,b)
              if(a1)paint(index+1,q*a1,extinction,mass,r,g,b)
              if(a2)paint(index+w,q*a2,extinction,mass,r,g,b)
              if(a3)paint(index+w+1,q*a3,extinction,mass,r,g,b)
            }else{
              const amount=extinction*q
              block(index,amount*a0)
              if(a1)block(index+1,amount*a1)
              if(a2)block(index+w,amount*a2)
              if(a3)block(index+w+1,amount*a3)
            }
          }
        }
      }
      x=X;y=Y;z=Z;width=size
    }
  }
  function update(meshes,withFilm){
    if(withFilm&&!packed){
      packed=lattice(true)
      film=new Float32Array(count*4)
    }
    const field=withFilm?packed:shadow,bytes=field.image.data
    // Clear only touched voxels. On a mode switch the other texture
    // may be several poses old, so reset the entire destination once.
    if(previous!==field)bytes.fill(0)
    for(let j=0;j<used;j++){
      const i=dirty[j]
      depth[i]=0
      if(previous===packed){
        const b=4*i
        film[b]=film[b+1]=film[b+2]=film[b+3]=0
        if(withFilm){
          bytes[4*count+b]=0
          bytes[b]=bytes[b+1]=bytes[b+2]=bytes[b+3]=0
        }
      }else if(!withFilm)bytes[i]=0
    }
    used=0
    for(const mesh of meshes)add(mesh,withFilm)
    for(let j=0;j<used;j++){
      const i=dirty[j],b=4*i
      bytes[withFilm?4*count+b:i]=Math.min(255,Math.round(255*depth[i]))
      if(!withFilm||!film[b+3])continue
      const mass=film[b+3],alpha=Math.min(255,Math.round(192*mass))
      bytes[b+3]=alpha
      for(let k=0;k<3;k++)bytes[b+k]=Math.round(alpha*Math.sqrt(Math.min(1,film[b+k]/mass)))
    }
    previous=field
    field.needsUpdate=true
    return field
  }
  return {update,dispose(){shadow.dispose();packed?.dispose()}}
}

const varyings=`
varying vec2 vFiberLight;
varying vec4 vFiberCoat;
`
const vertex=`
${atlasSampler}
uniform mat4 viewToFiber;
uniform vec3 fiberKey, fiberOrigin, fiberSize;
uniform float fiberBlend;
#ifdef FIBER_ATLAS
float fiberDepth(vec3 p){return fiberAtlas(p,1.).r;}
vec4 fiberSample(vec3 p){return fiberAtlas(p,0.);}
#else
float fiberDepth(vec3 p){
  if(fiberBlend>0.)p.z=.5+.5*clamp(p.z,0.,1.);
  return textureLod(fiberField,p,0.).r;
}
vec4 fiberSample(vec3 p){return textureLod(fiberField,vec3(p.xy,.5*clamp(p.z,0.,1.)),0.);}
#endif
void fiberVisibility(vec3 p,vec3 normal){
  vFiberLight=vec2(1.);
  vFiberCoat=vec4(0.);
  vec3 q=(((viewToFiber*vec4(p,1.)).xyz-fiberOrigin)*${scale}.+.5)/fiberSize;
  if(any(greaterThan(abs(q-.5),vec3(.5))))return;
  vec3 n=normalize(mat3(viewToFiber)*normal+vec3(1.e-8));
  vec3 a=n/fiberSize;
  vec3 b=fiberKey/fiberSize;
  float contact=fiberDepth(q);
  float sky=contact+1.4*fiberDepth(q+a)+1.8*fiberDepth(q+2.5*a);
  float key=.46*contact+fiberDepth(q+.84*b)+1.5*fiberDepth(q+2.1*b)
            +2.2*fiberDepth(q+4.*b)+2.8*fiberDepth(q+6.6*b);
  float facing=smoothstep(-.12,.35,dot(fiberKey,n));
  vFiberLight=.22+.78*exp(-vec2(mix(.54*sky,key,facing),.73*sky));
  if(fiberBlend>0.){
    vec4 film=fiberSample(q)+fiberSample(q+a)+fiberSample(q+2.*a)+fiberSample(q+3.*a);
    vFiberCoat=film*fiberBlend;
  }
}
`
function compile(shader){
  shader.vertexShader=varyings+vertex+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    fiberVisibility(mvPosition.xyz,transformedNormal);`)
  shader.fragmentShader=varyings+shader.fragmentShader
    .replace('#include <lights_physical_fragment>',`
      float fiberFilm=1.-exp(-1.37*vFiberCoat.a);
      vec3 fiberTint=vFiberCoat.rgb/max(.00001,vFiberCoat.a);
      diffuseColor.rgb=mix(diffuseColor.rgb,fiberTint*fiberTint+.016,fiberFilm);
      roughnessFactor=mix(roughnessFactor,.65,fiberFilm);
      #include <lights_physical_fragment>`)
    .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=vFiberLight.y;
      reflectedLight.indirectSpecular*=vFiberLight.y;
      reflectedLight.directDiffuse*=vFiberLight.x;
      reflectedLight.directSpecular*=vFiberLight.x;`)
}

export function fiberShadows(mesh,portrait){
  const source=mesh.material,before=mesh.onBeforeRender,base=source.onBeforeCompile
  const inverse=new T.Matrix4(),viewport=new T.Vector4(),target=new T.Vector3()
  const uniforms={
    fiberField:{value:null},viewToFiber:{value:new T.Matrix4()},
    fiberKey:{value:new T.Vector3()},fiberOrigin:{value:origin},fiberSize:{value:extent},fiberBlend:{value:0}
  }
  let volume,atlas,owner,previous=''
  function release(){
    volume?.dispose()
    atlas?.dispose()
    previous=''
    volume=atlas=owner=null
  }
  function setAtlas(material,active){
    if(!!material.defines.FIBER_ATLAS===active)return
    if(active)material.defines.FIBER_ATLAS=1
    else delete material.defines.FIBER_ATLAS
    material.needsUpdate=true
    const original=materialSource(material)
    if(original!==material)original.needsUpdate=true
  }
  const meshes=[]
  source.onBeforeCompile=function(shader,renderer){
    base.call(this,shader,renderer)
    // Three can reactivate an earlier program with the last uniform
    // dictionary. Keep sampler references even on the disabled variant.
    Object.assign(shader.uniforms,uniforms)
    if(source.defines.FACIAL_FIBERS)compile(shader)
  }
  source.addEventListener('dispose',release)

  mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    before.call(this,renderer,scene,camera,geometry,material,group)
    if(materialSource(material)!==source)return
    meshes.length=0
    const face=portrait.face
    if(portrait.group.visible&&face.visible)face.traverseVisible(obj=>{
      const u=fiberState(obj)
      if(!(u?.pose||u?.points)||!obj.material.visible||!fiberInView(camera,obj)||!obj.geometry.drawRange.count)return
      u.fiberFade.value=0
      if(!u.fiberDebug.value&&obj.userData.fiberLayer!=='lash')meshes.push(obj)
    })
    const enabled=meshes.length>0
    if(enabled!==!!source.defines.FACIAL_FIBERS){
      if(enabled)source.defines.FACIAL_FIBERS=1
      else delete source.defines.FACIAL_FIBERS
      source.needsUpdate=true
      if(source!==material)material.needsUpdate=true
    }
    if(!enabled)return

    inverse.copy(face.matrixWorld).invert()
    uniforms.viewToFiber.value.multiplyMatrices(inverse,camera.matrixWorld)
    renderer.getCurrentViewport(viewport)
    const px=fiberPixels(face,camera,viewport)
    const fade=fiberBlend(fiberState(meshes[0]).quality,px)
    uniforms.fiberBlend.value=fade
    if(owner!==renderer){
      release()
      owner=renderer
      if(supportsFiberAtlas(renderer))atlas=fiberAtlas(renderer,extent,origin,scale,fiberState)
    }
    let key=atlas?'atlas':fade>0?'film':'shadow'
    for(const obj of meshes){
      const state=fiberState(obj)
      state.transfer=fiberTransfer(state)
      state.fiberFade.value=state.transfer*fade
      state.renderer=renderer
      state.frame=renderer.info.render.frame
      state.camera=camera
      const g=obj.geometry
      key+=[g.id,state.pose?.version??g.attributes.fiberTangent.version,g.attributes.color.version,obj.material.opacity,
        state.fiberRoot.value,state.transfer].join(':')+'/'
      if(obj.matrixWorld.equals(face.matrixWorld))state.local=null
      else{
        state.local??=new T.Matrix4()
        state.local.multiplyMatrices(inverse,obj.matrixWorld)
        key+=state.local.elements.join(':')+'/'
      }
    }
    if(key!==previous){
      let field=atlas?.update(meshes,camera)
      if(!field){
        atlas?.dispose()
        atlas=null
        volume??=fiberVolume()
        field=volume.update(meshes,fade>0)
      }
      uniforms.fiberField.value=field
      previous=key
    }
    setAtlas(material,!!atlas)
    const dir=uniforms.fiberKey.value
    let keyLight
    scene.traverseVisible(light=>{
      if(!(light.isDirectionalLight||light.isSpotLight)||!light.intensity)return
      if(!keyLight||light.castShadow&&!keyLight.castShadow)keyLight=light
    })
    if(keyLight){
      dir.setFromMatrixPosition(keyLight.matrixWorld).sub(target.setFromMatrixPosition(keyLight.target.matrixWorld))
      dir.transformDirection(inverse)
    }else dir.set(0,0,1)
    for(const obj of meshes){
      const state=fiberState(obj)
      setAtlas(obj.material,!!atlas)
      state.fiberField.value=uniforms.fiberField.value
      state.fiberCellSize.value.copy(extent)
      state.fiberGrid.value.set(origin.x,origin.y,origin.z,scale)
      state.viewToFiber.value.copy(uniforms.viewToFiber.value)
      state.fiberKeyVS.value.copy(dir).transformDirection(face.matrixWorld).transformDirection(camera.matrixWorldInverse)
    }
  }
}
