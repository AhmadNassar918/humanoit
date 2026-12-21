import {attr,button,choose,div,h,info,pressed,toggle} from '../ui.js'
import {selectedHair} from './lower-hair-fit.js'
import './photo-review.css'

function panel(title,rect,reverse){
  const image=attr(h('canvas'),{width:rect.width,height:rect.height,'aria-label':title})
  if(reverse)image.style.transform='scaleX(-1)'
  let pixels,left,top
  function show(view){
    rect=view
    image.width=rect.width
    image.height=rect.height
    if(pixels)image.getContext('2d').putImageData(pixels,left-rect.x,top-rect.y)
  }
  function draw({data,width,height,x=0,y=0}){
    pixels=new ImageData(data,width,height)
    left=x;top=y
    show(rect)
  }
  return {element:div('photo-fit-panel',h('b','',title),image),draw,show}
}

export async function reviewHair(ctx,base,sampler,{layers,views,photo}){
  const rect=views.Face
  const selected=new Set(Object.keys(layers))
  const render=state=>sampler.render(state,{rect})
  const before=await render(base)
  const source=panel('Reference',rect,photo.reverse),current=panel('Current',rect,photo.reverse)
  const next=panel('Proposed',rect,photo.reverse)
  source.draw(photo)
  current.draw(before)
  const {dialog,main,close}=ctx.modal('Fit facial hair',{cls:'photo-fit-window'})
  let revision=0,candidate,result
  const apply=button('Apply fit',()=>{result=candidate;close()},'Check','primary')
  const status=attr(info(''),{'aria-live':'polite'})
  async function preview(){
    const id=++revision
    apply.disabled=true
    status.textContent='Updating preview…'
    const state=selectedHair(base,layers,selected)
    try{
      const image=selected.size?await render(state):before
      if(id!==revision||!dialog.open)return
      next.draw(image)
      candidate=state
      apply.disabled=!selected.size
      status.textContent=selected.size?'Apply the selected regions together. Refine local gaps and direction with the grooming brush.':
        'Select at least one region to apply.'
    }catch(error){
      if(id===revision)status.textContent='Preview failed. '+error.message
    }
  }
  const choices=div('photo-fit-layers')
  for(const [region,label] of [['brow','Brows'],['mustache','Mustache'],['beard','Beard']]){
    if(!layers[region]){
      choices.append(info(label+' unchanged'))
      continue
    }
    const {info:details}=layers[region]
    const confidence=details.photo?.lighting??details.lighting
    const warning=details.obscured?' · '+details.obscured+' obscured':confidence<.72?' · uneven light':''
    const fill=region==='brow'&&base.look.browFill&&!layers.brow.state.look.browFill?' · fill off':''
    choices.append(toggle(label+fill+warning,true,on=>{
      if(on)selected.add(region)
      else selected.delete(region)
      preview()
    }))
  }
  const zoom=choose('Compare region',Object.keys(views),'Face',key=>{
    for(const image of [source,current,next])image.show(views[key])
    for(const button of zoom.children)pressed(button,button.dataset.id===key)
  },'photo-fit-zoom')
  main.append(zoom,div('photo-fit-grid',source.element,current.element,next.element),choices,status,
    div('modal-bottom',button('Cancel',close,null,'secondary'),apply))
  preview()
  await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}))
  return result
}
