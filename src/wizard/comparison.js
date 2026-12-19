// The caller supplies the approved views and fresh editor captures. Preserve
// the entire frame, including the silhouette and any visible fitting errors.
const angles=['front','side']
const roles=['reference','result']
const limit=12*1024*1024

function label(ctx,text,x,y,size,color){
  ctx.font='600 '+size+'px system-ui, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillStyle=color
  ctx.fillText(text,x,y)
}

function pair(ctx,index,reference,result,portrait){
  const width=portrait?2400:1600,height=portrait?1200:1600
  const x=portrait?0:index*width,y=portrait?index*height:0
  const outer=portrait?40:32,gap=16
  const panel=(width-outer*2-gap)/2
  const top=portrait?100:160,bottom=portrait?100:150
  const available=height-top-bottom
  const angle=index?'LEFT PROFILE':'FRONT'
  label(ctx,angle,x+width/2,y+top/2,portrait?54:68,'#e6e9ed')
  const mid=y+top+available/2
  // Match the height of both frames where possible, even if the reference
  // and viewport have slightly different aspect ratios.
  const ratio=Math.max(reference.width/reference.height,result.width/result.height)
  const h=Math.min(available,panel/ratio)
  for(const [i,image] of [reference,result].entries()){
    const left=x+outer+i*(panel+gap)
    const w=h*image.width/image.height
    const center=left+panel/2
    ctx.fillStyle='#34373b'
    ctx.fillRect(left,y+top,panel,available)
    ctx.drawImage(image,center-w/2,mid-h/2,w,h)
    label(ctx,i?'Fitted result':'Approved view',center,y+height-bottom/2,portrait?56:68,i?'#a7e0cb':'#eff1f3')
  }
}

async function encode(canvas,type,quality){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,quality))
  if(!blob)throw Error('Could not encode the comparison sheet.')
  return blob
}

export async function comparisonSheet({nodeId,reference,result,signal}){
  signal?.throwIfAborted()
  if(!['body','head','hair','clothing'].includes(nodeId))throw Error('Choose a fitting branch to compare.')
  const portrait=nodeId==='head'||nodeId==='hair'
  const canvas=document.createElement('canvas')
  canvas.width=portrait?2400:3200
  canvas.height=portrait?2400:1600
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.imageSmoothingQuality='high'
  ctx.fillStyle='#1b1e22'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#505358'
  if(portrait)ctx.fillRect(40,1198,2320,4)
  else ctx.fillRect(1598,32,4,1536)
  for(const [index,angle] of angles.entries()){
    const frames=[]
    try{
      for(const role of roles){
        const file=(role==='reference'?reference:result)?.[angle]
        if(!(file instanceof Blob)||file.type&&!/^image\/(png|jpeg|webp)$/.test(file.type))
          throw Error('Missing '+angle+' '+role+' image.')
        frames.push(await createImageBitmap(file))
        signal?.throwIfAborted()
      }
      pair(ctx,index,...frames,portrait)
    }finally{
      for(const frame of frames)frame.close()
    }
  }
  const png=await encode(canvas,'image/png')
  signal?.throwIfAborted()
  if(png.size<limit)return new File([png],nodeId+'-review.png',{type:png.type})
  // Detailed renders can exceed the wizard's transfer limit as PNG.
  for(const quality of [0.97,0.92]){
    const jpeg=await encode(canvas,'image/jpeg',quality)
    signal?.throwIfAborted()
    if(jpeg.size<limit)return new File([jpeg],nodeId+'-review.jpg',{type:jpeg.type})
  }
  throw Error('Comparison sheet exceeds the 12 MiB image limit.')
}
