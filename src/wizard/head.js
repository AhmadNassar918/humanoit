// Head has its own order even while Body, Hair and Clothing are independent.
// Both the live graph and the MCP poll use the same decision about what is next.
export const faceViews=['triptych','eyes','lips']
// Previously a Head render with three angles was stored under "comparison".
// Keep that evidence on resume, but never present it as a matched sheet.
const missingViews=node=>faceViews.filter(slot=>!node.outputs[slot]&&!(slot==='triptych'&&node.outputs.comparison))
const compare='For a comparison call humanoit_wizard_publish with nodeId "head", slot "fit-preview", capture:{}. The editor pairs approved face-front and face-side with the fitted front and left profile. Keep original photos for detail checks only.'

export function headStep(state){
  const head=state.nodes.head
  if(!head||state.paused||!['ready','working','error'].includes(head.status))return
  if(head.job)return {label:head.job==='scan'?'Tripo scan':head.job==='fitPortrait'?'Portrait fit':'Photo fit',
    action:'Poll until the Head job clears. Never submit a second job while one is running.'}
  if(state.tripo&&!head.scanFile)return {label:head.status==='error'?'Resume Tripo scan':'Tripo scan first',
    action:'Use scan on head with the same approved views. This reuses a saved task. If you already have a private head mesh use humanoit_head_overview with wizardId and its file instead. Never restart the node to retry a download.'}
  if(head.scanFile&&!head.surface)return {label:'Fit the 3D surface',
    action:'Use humanoit_head_overview with wizardId and head.scanFile. Mark seven landmarks, then run humanoit_fit_head with guardMotion and refine. Keep the editor unchanged until the decision.'}
  if(head.surface?.decision==='preview'&&head.surface.safetyFlags?.length)return {label:'Check the flagged fit',
    action:'The measured candidate failed safety checks. Inspect '+head.surface.safetyFlags.join(', ')+'. Recheck the seven marks with the same scan, or use retainHead with the measured reason. Do not apply an unsafe fit.'}
  if(head.surface?.decision==='preview')return {label:'Review the surface fit',
    action:'Review the held-out distances, regressions and motion. Apply a safe improvement via humanoit_apply_head_fit, or use retainHead with the specific reason for keeping the original. Refresh an expired preview from the same file.'}
  const missing=missingViews(head)
  if(missing.length)return {label:'Eyes, lips and skin',
    action:'Use fitPortrait for appearance and check the eyes, lips, skin, lighting and neck. Publish supporting Head captures in slots '+missing.join(', ')+'. '+compare}
  return {label:'Check likeness and motion',
    action:compare+' Check expression and neck join. Request review for a fresh review-sheet.'}
}

export function checkHeadEvidence(node,tripo){
  if(!tripo&&!node.scanFile)return
  if(!node.scanFile)throw Error('Tripo is enabled. Complete or recover the Head scan first. Use the approved previews without restarting.')
  if(!['applied','retained'].includes(node.surface?.decision))
    throw Error('Review the 3D surface first. Use humanoit_head_overview with wizardId, then humanoit_fit_head and apply the reviewed fit or explain why the original is better with retainHead.')
  const missing=missingViews(node)
  if(missing.length)throw Error('Publish the fitted Head views first in slots '+missing.join(', ')+'.')
}

export function checkHeadOrder(state,event){
  const head=state.nodes.head
  if(event.nodeId!=='head')return
  if(event.type==='scan'){
    if(head.scanFile)throw Error('A Head scan is already available. Reuse head.scanFile with humanoit_head_overview and wizardId.')
    return
  }
  if(!state.tripo&&!head.scanFile)return
  if(!head.scanFile)throw Error('Start the Tripo head scan first. Send scan on head, then poll for head.scanFile.')
  if(event.type==='fitPhotos')throw Error('Fit the 3D Head with humanoit_head_overview and humanoit_fit_head. Use fitPortrait for appearance after the surface review.')
  if(event.type==='fitPortrait'&&!['applied','retained'].includes(head.surface?.decision))
    throw Error('Review the 3D head fit before fitting portrait details.')
}
