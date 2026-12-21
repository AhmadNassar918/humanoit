// Keep only neutral shape controls. A source is a snapshot, so renaming or
// removing a personal preset cannot change a previously blended character.
const shapeKeys=['preset','values','symmetry','transforms','edits','added','removed','pairedLayout','pins',
  'bounds','threshold','regularization','stabilize','anatomy','precision','smoothing','localSmoothing',
  'detailScale','globalDelta','neckInfluence']
const stepKeys=['symmetry','blendMode','blendModes','blendSides','creatorBlend','regionEdits','strokes','resetNeck']
const pick=(value,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(value,k)).map(k=>[k,structuredClone(value[k])]))
export const maxDonorLayers=64

// References always point to an earlier entry. This also bounds document
// nesting for a saved face which itself contains an applied blend.
export function faceDonor({id,name,head},weight=.4){
  const recipe=[],entries=new Map()
  function append(settings,parents=[]){
    if(!settings?.preset||settings.preset.startsWith('dna:'))throw Error('Choose a face preset without external attachments.')
    function source(item){
      const row=pick(item,['preset','weight','volumeWeight'])
      if(item.recipe){
        if(!Array.isArray(item.recipe)||!item.recipe.length)throw Error('Invalid face donor.')
        const indices=[]
        for(const child of item.recipe)indices.push(append(child,indices))
        row.sourceIndex=indices.at(-1)
      }else if(item.sourceIndex!=null){
        row.sourceIndex=parents[item.sourceIndex]
        if(row.sourceIndex==null)throw Error('Invalid face donor reference.')
      }else if(item.settings){
        row.sourceIndex=append({preset:'neutral',...item.settings})
      }else if(item.preset?.startsWith('dna:')){
        throw Error('Choose a face preset without external attachments.')
      }
      return row
    }
    function step(op){
      const result=pick(op,stepKeys)
      if(op.blend)result.blend=Object.fromEntries(Object.entries(op.blend).map(([region,values])=>
        [region,(Array.isArray(values)?values:[values]).map(source)]))
      return result
    }
    const row={...pick(settings,shapeKeys),...step(settings)}
    if(settings.appliedBlends?.length)row.appliedBlends=settings.appliedBlends.map(step)
    // The same saved source may have been used in many different regions.
    const key=JSON.stringify(row)
    if(entries.has(key))return entries.get(key)
    if(recipe.length>=maxDonorLayers)throw Error('This face combines too many nested sources. Choose a simpler preset.')
    entries.set(key,recipe.length)
    recipe.push(row)
    return recipe.length-1
  }
  append(head)
  return {preset:'saved:'+id,label:name,weight,recipe}
}
