// Small, editable groom fields in follicle space. No pixels, image locations
// or detector landmarks travel with a preset. Each half stores row-major
// triples of relative density and confidence-weighted tangent, in percent.
// x points outward on either side, y up. Brow coordinates follow the arch.
// Lower face coordinates are in neutral head millimetres relative to 1.6 m.
export const photoGrids={
  brow:{width:25,height:3,x0:0,x1:1,y0:-.7,y1:.7},
  mustache:{width:11,height:5,x0:0,x1:28,y0:-61,y1:-43},
  beard:{width:13,height:13,x0:0,x1:66,y0:-97,y1:-25}
}

export function normalizeGroomPhoto(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null
  const fields={}
  for(const [key,{width,height}] of Object.entries(photoGrids)){
    const halves=value[key]
    if(halves===undefined)continue
    if(!Array.isArray(halves)||halves.length!==2)return null
    const pair=Array.from(halves,side=>{
      if(!Array.isArray(side)||side.length!==3*width*height)return null
      for(let i=0;i<side.length;i++){
        const n=side[i]
        if(!Number.isInteger(n)||(i%3?Math.abs(n)>100:n<0||n>200))return null
      }
      return side.slice()
    })
    if(!pair.some(Boolean)||pair.some((v,i)=>!v&&halves[i]!==null))return null
    fields[key]=pair
  }
  return Object.keys(fields).length?fields:null
}

export function samplePhoto(look,region,side,x,y){
  if(look.faceFidelity!==true)return
  const a=look.faceGroomPhoto?.[region]?.[+(side>0)]
  if(!a||!Number.isFinite(x)||!Number.isFinite(y))return
  const {width,height,x0,x1,y0,y1}=photoGrids[region]
  const u=Math.max(0,Math.min(width-1,(x-x0)/(x1-x0)*(width-1)))
  const v=Math.max(0,Math.min(height-1,(y-y0)/(y1-y0)*(height-1)))
  const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v))
  const s=u-i,t=v-j,b=3*(j*width+i),r=width*3
  const interp=k=>.01*((1-t)*((1-s)*a[b+k]+s*a[b+3+k])+t*((1-s)*a[b+r+k]+s*a[b+r+3+k]))
  const density=interp(0),dx=interp(1),dy=interp(2),w=Math.hypot(dx,dy)
  // Interpolate vectors before normalization. Opposing evidence cancels
  // rather than flipping a stroke halfway across a cell.
  if(w<.001)return {density,dx:1,dy:0,confidence:0}
  return {density,dx:dx/w,dy:dy/w,confidence:Math.min(1,w)}
}
