import {clamp,smooth} from '../math/mesh.js'

// Superficial sections in ankle-to-knee percent, then local centre and
// half-widths as fractions of the fitted section. The skin and inspector
// share these paths; the renderer does not need to construct organ meshes.
export const insertionSteps=9
export const calfPeaks={medial:.67,lateral:.72,soleus:.47,anterior:.57,lateralShin:.56}
export const paths={
  soleus:[
    [18,0,-.6,.09,.065],[29,.01,-.471,.41,.203],[47,.025,-.365,.723,.263],
    [62,.002,-.267,.76,.197],[78,0,-.195,.638,.148],[88,.086,-.135,.37,.065]],
  medial:[
    [34,-.26,-.693,.05,.061],[48,-.35,-.621,.268,.16],[66,-.369,-.58,.402,.313],
    [75,-.371,-.547,.396,.333],[88,-.399,-.437,.286,.304],[95,-.387,-.36,.16,.145],[98,-.35,-.31,.074,.07]],
  lateral:[
    [42,.22,-.703,.05,.058],[53,.337,-.618,.24,.16],[71,.346,-.568,.349,.302],
    [82,.346,-.499,.339,.325],[91,.377,-.414,.246,.241],[96,.403,-.343,.135,.124],[98,.396,-.31,.065,.061]],
  anterior:[
    [16,.02,.774,.035,.05],[35,.195,.601,.15,.211],[63,.231,.543,.217,.312],
    [78,.246,.524,.208,.277],[91,.402,.402,.11,.131]],
  outer:[
    [24,.747,-.092,.04,.043],[52,.762,.019,.131,.23],[73,.702,.079,.18,.256],
    [86,.74,.137,.121,.194],[93,.68,.241,.04,.06]],
  achilles:[
    [-insertionSteps,.02,-.69,.183,.097],[5,.005,-.794,.147,.117],[16,0,-.819,.142,.096],
    [29,0,-.75,.239,.079],[42,-.02,-.72,.256,.064],[59,0,-.6,.111,.035],[68,0,-.54,.062,.018]]
}

const mix=(a,b,w)=>a+(b-a)*w
const bell=x=>Math.exp(-x*x)
export function profile(rows,t){
  let j=1
  while(rows[j][0]<t)j++
  const a=rows[j-1],b=rows[j],prev=rows[j-2]??a,next=rows[j+1]??b
  const dt=b[0]-a[0],u=(t-a[0])/dt
  return a.slice(1).map((v,k)=>{
    const i=k+1
    const left=(b[i]-prev[i])/(b[0]-prev[0]),right=(next[i]-v)/(next[0]-a[0])
    return mix(v,b[i],u*u*(3-2*u))+dt*u*(1-u)*((1-u)*left-u*right)
  })
}

// Project each compartment onto the skin in the fitted, elliptical section.
// Width changes with the underlying part. Only the flanks of soleus show
// through; its middle is covered by the two heads and their aponeurosis.
export function surfaceModes(t,a,b){
  const slice=rows=>profile(rows,clamp(100*t,rows[0][0],rows.at(-1)[0]))
  const medial=slice(paths.medial),lateral=slice(paths.lateral),soleus=slice(paths.soleus)
  const cord=slice(paths.achilles),anterior=slice(paths.anterior),outer=slice(paths.outer)
  const back=smooth(.12,-.53,b)
  function head([x,z,w,d],peak){
    const u=x/Math.hypot(x,z)
    return back*bell((a-u)/(.205+.66*w))*bell((t-peak)/.173)*d/.32
  }
  const inner=head(medial,calfPeaks.medial)
  const outerHead=head(lateral,calfPeaks.lateral)
  const cleft=back*bell((a+.024)/.205)*bell((t-.753)/.125)
  const waist=back*bell((t-.411)/.139)
  const heads=1.07*inner+.93*outerHead-.14*cleft-.37*waist
  const flank=bell((b+.54)/.38)*smooth(.39,.86,Math.abs(a))
  const sole=flank*bell((t-calfPeaks.soleus)/.157)*soleus[2]/.72
  const crest=anterior[0]/Math.hypot(anterior[0],anterior[1])
  const front=smooth(.09,.69,b)*bell((t-calfPeaks.anterior)/.25)
  const tibial=front*bell((a-crest)/(.184+.74*anterior[2]))
  const ridge=outer[1]/Math.hypot(outer[0],outer[1])
  const fibular=smooth(.38,.88,a)*bell((b-ridge)/(.24+.8*outer[3]))*bell((t-.557)/.211)
  // The narrow cord fans out at the aponeurosis. Two shallow gutters
  // join it to the flanking soleus, fading where foot relief takes over.
  const x=(a-cord[0])/(cord[2]+.078)
  const tendon=back*bell((t-.256)/.153)*(bell(x)-.57*bell((Math.abs(x)-1.69)/.86))
  const calfRelief=.063*inner+.056*outerHead-.022*cleft+.033*sole-.025*waist
  const shinRelief=.039*tibial+.029*fibular-.023*front*bell((a-crest+.35)/.174)
    -.019*smooth(.4,.9,a)*bell((b-.53)/.204)*bell((t-.563)/.216)
  // Slide the visual belly towards the knee on shortening and back under
  // stretch. This mode redistributes tissue rather than inflating it.
  const slide=.056*((inner*(t-calfPeaks.medial)+outerHead*(t-calfPeaks.lateral))/.12)
  return [.118*heads,.082*sole,.078*tibial,.068*fibular,.048*tendon,slide,
    calfRelief,shinRelief,.068*tendon]
}
