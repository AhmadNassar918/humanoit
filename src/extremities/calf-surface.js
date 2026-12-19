import {Vector3} from 'three'
import {enclosedVolume} from './calf-layers.js'

// The contact solve transports an irregular cloud. In a tight fold several
// material samples can share a contact point. Do not render the old triangle
// connectivity there. Intersect the deformed envelope with ordered stations,
// then reconstruct paired depth graphs over exactly the same triangulation.
// At each station x strictly increases and at each vertex near < far. Linear
// interpolation preserves both inequalities *inside* each triangle, not just
// at the sampled points. Stitch the four boundaries to close the surface.
const steps=120,cols=24,stride=cols+1,plane=(steps+1)*stride
const lerp=(a,b,f)=>a+(b-a)*f

function topology(right){
  const triangles=[]
  function quad(a,b,c,d){triangles.push(a,b,c,a,c,d)}
  for(let i=0;i<steps;i++)for(let j=0;j<cols;j++){
    const a=i*stride+j,b=a+1,c=b+stride,d=a+stride
    quad(a,b,c,d)
    quad(a+plane,d+plane,c+plane,b+plane)
  }
  function seam(a,b){quad(b,a,a+plane,b+plane)}
  for(let i=0;i<steps;i++){
    const a=i*stride,b=a+stride
    seam(b,a)
    seam(a+cols,b+cols)
  }
  for(let i=0;i<cols;i++){
    seam(i,i+1)
    seam(steps*stride+i+1,steps*stride+i)
  }
  return Uint16Array.from(right?triangles.reverse():triangles)
}

export function calfSurface(part,right){
  const {positions:source,indices:faces}=part
  const positions=new Float32Array(6*plane),contact=new Float32Array(2*plane)
  const uv=new Float32Array(4*plane),indices=topology(right)
  const local=new Float32Array(source.length),q=new Vector3()
  const output={...part,positions,indices,uv,contact}
  const near=new Float32Array(plane),far=near.slice()
  const left=new Float32Array(steps+1),rightEdge=left.slice()
  const s0=new Float32Array(steps+1),s1=s0.slice()
  let segments=new Float32Array(faces.length*4)
  let neutral
  for(let j=0;j<plane;j++){
    // Leave a UV margin for the side walls and caps. Collapsing both
    // faces onto the same four UV edges turns fibres into horizontal bars.
    const u=(j%stride)/cols,v=Math.floor(j/stride)/steps
    uv[j*2]=.12+.76*u;uv[j*2+1]=.025+.95*v
    uv[j*2+2*plane]=u;uv[j*2+1+2*plane]=v
  }
  function update(space){
    const {ankle,out,up,front}=space
    let low=Infinity,high=-Infinity
    for(let i=0;i<source.length;i+=3){
      q.fromArray(source,i).sub(ankle)
      local[i]=q.dot(out);local[i+1]=q.dot(up);local[i+2]=-q.dot(front)
      low=Math.min(low,local[i+1]);high=Math.max(high,local[i+1])
    }
    const dy=(high-low)/(steps+.7),start=low+.35*dy
    left.fill(Infinity);rightEdge.fill(-Infinity)
    near.fill(Infinity);far.fill(-Infinity)
    let n=0
    for(let i=0;i<faces.length;i+=3){
      let a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
      if(local[a+1]>local[b+1]){const t=a;a=b;b=t}
      if(local[b+1]>local[c+1]){const t=c;c=b;b=t}
      if(local[a+1]>local[b+1]){const t=a;a=b;b=t}
      const y0=local[a+1],y1=local[b+1],y2=local[c+1]
      const end=Math.min(steps,Math.floor((y2-start)/dy))
      for(let j=Math.max(0,Math.ceil((y0-start)/dy));j<=end;j++){
        const y=start+j*dy
        if(y0===y2)continue
        const k=y<y1?a:b,l=y<y1?b:c
        const t=(y-y0)/(y2-y0),u=local[l+1]===local[k+1]?0:(y-local[k+1])/(local[l+1]-local[k+1])
        const x=lerp(local[a],local[c],t),v=lerp(local[k],local[l],u)
        const z=lerp(local[a+2],local[c+2],t),w=lerp(local[k+2],local[l+2],u)
        left[j]=Math.min(left[j],x,v);rightEdge[j]=Math.max(rightEdge[j],x,v)
        s0[j]=z;s1[j]=w
        if(n+5>segments.length){
          const next=new Float32Array(segments.length*2)
          next.set(segments);segments=next
        }
        segments[n++]=j;segments[n++]=x;segments[n++]=z;segments[n++]=v;segments[n++]=w
      }
    }
    for(let i=0;i<n;i+=5){
      const row=segments[i],x=segments[i+1],z=segments[i+2],v=segments[i+3],w=segments[i+4]
      if(x===v)continue
      const dx=(rightEdge[row]-left[row])/(cols+.5),x0=left[row]+.25*dx
      const stop=Math.min(cols,Math.floor((Math.max(x,v)-x0)/dx))
      for(let j=Math.max(0,Math.ceil((Math.min(x,v)-x0)/dx));j<=stop;j++){
        const d=lerp(z,w,(x0+j*dx-x)/(v-x)),k=row*stride+j
        near[k]=Math.min(near[k],d);far[k]=Math.max(far[k],d)
      }
    }
    let floor=Infinity
    for(let j=0;j<=steps;j++){
      const dx=(rightEdge[j]-left[j])/(cols+.5),y=start+j*dy
      for(let k=0;k<=cols;k++){
        const i=j*stride+k,x=left[j]+(k+.25)*dx
        const a=near[i],b=far[i],mid=Number.isFinite(a)?(a+b)/2:(s0[j]+s1[j])/2
        const r=Math.max(.000085,.5*(b-a)-.000085)
        for(let h=0;h<2;h++){
          const at=i+h*plane,z=mid+(h?1:-1)*r
          q.copy(ankle).addScaledVector(up,y).addScaledVector(out,x).addScaledVector(front,-z)
          q.toArray(positions,3*at)
          floor=Math.min(floor,q.y)
          contact[at]=z
        }
      }
    }
    const volume=enclosedVolume(positions,indices)
    neutral??={volume,depth:contact.slice()}
    for(let j=0;j<contact.length;j++)contact[j]=Math.abs(contact[j]-neutral.depth[j])
    output.volumeRatio=volume/neutral.volume
    output.ground=floor*1000
    output.slide=part.slide
    output.excursion=part.excursion
    output.activation=part.activation
    output.thickness=part.thickness
  }
  return {output,update}
}
