// A local, native-UV field. RGB is signed relative pigmentation, A is
// signed microrelief. Only the verified package reader provides bytes.
export const complexionSize=1024
let pixels
export function installFootComplexion(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==4*complexionSize**2)
    throw Error('Invalid fitted complexion. Reinstall the foot profile from Packages.')
  pixels=new Uint8Array(buffer)
}
export function footComplexion(detail){
  return detail?.left?.studySkin>0||detail?.right?.studySkin>0?pixels:undefined
}
