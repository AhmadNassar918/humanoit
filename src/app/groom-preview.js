import {attr,button,choose,div,h,info,pressed,span,tool} from './ui.js'
import {textureSizes} from './preferences.js'
import './groom-preview.css'

const paint=()=>new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)))
const groups={all:'All hair',beard:'Beard',mustache:'Mustache',vellus:'Peach fuzz',brows:'Brows',lashes:'Lashes'}

function canvas(size){
  const el=h('canvas')
  el.width=el.height=size
  return el
}

function image(data){
  const el=canvas(data.width)
  el.getContext('2d').putImageData(data,0,0)
  return el
}

function mask(data){
  const size=Math.sqrt(data.length),el=canvas(size)
  const ctx=el.getContext('2d',{alpha:false}),strip=ctx.createImageData(size,32)
  const scale=data.BYTES_PER_ELEMENT===2?257:1
  strip.data.fill(255)
  for(let y=0;y<size;y+=strip.height){
    for(let i=0,j=y*size;i<strip.data.length;i+=4,j++){
      strip.data[i]=strip.data[i+1]=strip.data[i+2]=Math.round(data[j]/scale)
    }
    ctx.putImageData(strip,0,y)
  }
  return el
}

function comparison({live,baked},{coverage,roots},descriptor){
  const {size,rootSize,group,footprintPx,layers,warnings}=descriptor
  const total=key=>Object.values(layers).reduce((sum,row)=>sum+row[key],0)
  const photos=[image(live),image(baked)]
  const views=[canvas(1024),canvas(1024)]
  const captions=[h('figcaption'),h('figcaption')]
  const pair=div('groom-pair',views.map((el,i)=>h('figure','',div('groom-image',el),captions[i])))
  const help=info(''),values=span('groom-values'),hint=span('')
  let maps,uv=false,zoom=1,x=.5,y=.5
  function show(){
    const sources=uv?(maps??=[mask(coverage),mask(roots)]):photos
    const labels=uv?['Shaft coverage · '+size+' px','Root influence · '+rootSize+' px']:
      ['Live groom · all layers','Skin projection · '+groups[group]]
    for(const [i,el] of views.entries()){
      captions[i].textContent=labels[i]
      const g=el.getContext('2d'),src=sources[i],length=src.width/zoom
      g.imageSmoothingEnabled=!uv||zoom===1
      g.imageSmoothingQuality='high'
      g.drawImage(src,x*src.width-length*.5,y*src.height-length*.5,length,length,0,0,el.width,el.height)
    }
    values.textContent=''
    pair.classList.remove('sampling')
    hint.textContent=zoom===1?'Click either image to zoom':'Click either image to fit both'
    help.textContent=uv?
      'Move over either map to read both pixels from the upper left. Roots combine selected channels by maximum, including shaved roots. Radius '+footprintPx+' px.':
      'Both views use the same camera, lights and standard skin shading. The face tile flattens raised hairs. The GLB keeps lash geometry.'
    pair.classList.toggle('magnified',zoom>1)
    for(const btn of mode.children)pressed(btn,btn.dataset.id===(uv?'uv':'face'))
    for(const btn of scale.children)pressed(btn,+btn.dataset.id===zoom)
  }
  function magnify(factor,cx=.5,cy=.5){
    const half=.5/factor
    x=Math.max(half,Math.min(1-half,cx))
    y=Math.max(half,Math.min(1-half,cy))
    zoom=factor
    show()
  }
  const mode=choose('Bake view',[['face','On face'],['uv','UV maps']],'face',id=>{
    uv=id==='uv';magnify(1)
  })
  const scale=choose('Bake zoom',[['1','Fit'],['3','3×'],['12','12×']],'1',id=>magnify(+id,x,y))
  for(const el of views){
    function point(event){
      const box=el.getBoundingClientRect()
      return [x+((event.clientX-box.left)/box.width-.5)/zoom,y+((event.clientY-box.top)/box.height-.5)/zoom]
    }
    el.title='Click to zoom in on the same point in both images. Click again to fit.'
    el.onclick=e=>magnify(zoom>1?1:uv?12:3,...point(e))
    el.onpointerleave=()=>pair.classList.remove('sampling')
    el.onpointermove=e=>{
      if(!uv)return
      const [u,v]=point(e)
      pair.style.setProperty('--sample-x',100*((u-x)*zoom+.5)+'%')
      pair.style.setProperty('--sample-y',100*((v-y)*zoom+.5)+'%')
      pair.classList.add('sampling')
      function sample(data,n,max){
        const index=t=>Math.max(0,Math.min(n-1,Math.floor(t*n)))
        const a=index(u),b=index(v)
        return '('+a+', '+b+') '+(100*data[b*n+a]/max).toFixed(2)+'%'
      }
      values.textContent='Coverage '+sample(coverage,size,65535)+' · Roots '+sample(roots,rootSize,255)
    }
  }
  const count=total('curves'),shaved=total('shaved')
  const note=!count?'Shaved roots have no shaft coverage.':!coverage.some(Boolean)?
    'No shafts reached the face. Check the projection side and reach.':''
  show()
  const content=[div('groom-tools',mode,span('',groups[group]+' · '+count.toLocaleString()+' strands · '+shaved.toLocaleString()+' shaved'),scale),
    pair,div('groom-readout',hint,values),help,
    note&&info(note),warnings.length?info(warnings.join(' ')):null].filter(Boolean)
  return {content,dispose(){
    for(const el of [...views,...photos,...(maps??[])])el.width=el.height=0
  }}
}

export function previewBake(ctx){
  const {stage,origin}=ctx
  const dialog=attr(h('dialog','window groom-preview'),{'aria-label':'Preview bake'})
  const body=div('modal-main')
  const close=tool('X','Close bake preview',()=>dialog.close())
  const size=choose('Preview texture size',textureSizes,ctx.resolution,n=>run(n))
  dialog.append(div('modal-top',h('h2','','Preview bake'),size,close),body)
  let preview
  dialog.onclose=()=>{preview?.dispose();preview=null;dialog.remove()}
  document.body.append(dialog)
  dialog.showModal()
  run(ctx.resolution)

  async function run(n){
    preview?.dispose();preview=null
    const status=attr(span('','Preparing face textures…'),{role:'status'})
    body.replaceChildren(div('groom-tools',status,button('Cancel',()=>dialog.close(),'','secondary small')))
    for(const el of size.children){el.disabled=true;pressed(el,+el.dataset.id===n)}
    function check(){
      if(ctx.origin!==origin||ctx.stage!==stage)throw Error('The project changed. Open a new preview.')
      if(stage.reference||ctx.dom?.references?.active||ctx.motion?.active||ctx.view.spin)
        throw Error('Pause motion and turntable, then close References and Compare.')
      if(!stage.figure.portrait?.face.visible||stage.look.shade!=='studio')
        throw Error('Use the shaded fitted face to preview a bake.')
      if(ctx.groomInspection?.hidden.size||stage.look.fiberDebug&&stage.look.fiberDebug!=='off')
        throw Error('Choose Shaded under Inspect and restore all facial hair layers.')
    }
    let geometry
    try{
      check()
      const {previewTile,groomPortraits,groomMasks}=await import('../studio/groom-preview.js')
      if(!dialog.open)return
      await stage.figure.surface.library.ready()
      status.textContent='Projecting strands onto the '+n+' px face tile…'
      await paint()
      if(!dialog.open)return
      check()
      const pose=stage.figure.geometry.attributes.position.version
      const result=previewTile(stage,n)
      geometry=result.geometry
      status.textContent='Rendering the matched pair…'
      await paint()
      if(!dialog.open)return
      check()
      if(stage.figure.geometry.attributes.position.version!==pose)
        throw Error('The pose moved during projection. Pause playback and eye motion, then retry.')
      const portraits=groomPortraits(stage,geometry,result.tile)
      status.textContent='Reading coverage and root masks…'
      await paint()
      if(!dialog.open)return
      check()
      const {groom}=result.tile
      preview=comparison(portraits,groomMasks(groom),groom.descriptor)
      body.replaceChildren(...preview.content)
    }catch(error){
      if(dialog.open)body.replaceChildren(attr(info(error.message),{role:'alert'}))
    }finally{
      geometry?.dispose()
      for(const el of size.children)el.disabled=false
    }
  }
}
