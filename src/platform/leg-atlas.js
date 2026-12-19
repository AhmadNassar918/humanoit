import {inflateSync} from 'fflate'
import {conversions} from '../../services/package-catalog.mjs'
import files from '../../services/pack-files.json' with {type:'json'}
import {hasPackageFile,packFetch} from './pack-reader.js'

const {key}=conversions.lowerLeg
const node=typeof window==='undefined'&&globalThis.process?.versions?.node

// Only read through a verified local mount. No download when opening Feet.
async function read(){
  if(node){
    const path='../../services/package-store.mjs'
    const {readMountedFile}=await import(/* @vite-ignore */ path)
    return new Uint8Array(await readMountedFile(key))
  }
  const response=await packFetch(key.slice('Addons'.length),{
    mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store'
  })
  if(!response.ok)throw Error('No leg atlas mounted.')
  const bytes=new Uint8Array(await response.arrayBuffer())
  if(bytes.length!==files[key].bytes)throw Error('Incomplete lower leg package.')
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
  if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==files[key].sha256)
    throw Error('Unexpected lower leg package.')
  return bytes
}

// Keep unposed geometry shareable. Never hand an atlas buffer to the renderer.
export function decodeLegAtlas(bytes){
  const data=inflateSync(bytes),view=new DataView(data.buffer,data.byteOffset,data.byteLength)
  const parts=new Map(),decoder=new TextDecoder()
  if(view.getUint32(0)!==0x4c454731)throw Error('Unknown leg atlas format.')
  let offset=4
  while(offset<data.length){
    const end=data.indexOf(0,offset)
    if(end<=offset||end+9>data.length)throw Error('Bad leg atlas header.')
    const name=decoder.decode(data.subarray(offset,end))
    const n=3*view.getUint32(end+1,true),m=view.getUint32(end+5,true)
    offset=end+9
    if(!n||!m||m%3||offset+2*(n+m)>data.length||parts.has(name))throw Error('Bad leg atlas surface.')
    const points=new Float32Array(n),indices=new Uint16Array(m)
    for(let i=0;i<n;i++,offset+=2)points[i]=view.getInt16(offset,true)/32
    for(let i=0;i<m;i++,offset+=2){
      const index=view.getUint16(offset,true)
      if(index*3>=n)throw Error('Bad leg atlas index.')
      indices[i]=index
    }
    parts.set(name,{points,indices})
  }
  return parts
}

let pending
export function legAtlas(){
  if(!hasPackageFile(key))return
  return pending??=read().then(decodeLegAtlas).catch(()=>{pending=undefined})
}
