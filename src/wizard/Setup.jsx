import React,{useEffect,useRef,useState} from 'react'
import {Box,ChevronRight,Copy,Images,Link2} from 'lucide-react'
import {getIntegrationStatus} from '../app/api-keys.js'
import {ensureCompanion} from '../platform/companion.js'
import './setup.css'

function useKeys(){
  const [keys,setKeys]=useState()
  useEffect(()=>{
    let version=0
    async function refresh(){
      const current=++version
      const result=await getIntegrationStatus().catch(()=>null)
      if(current===version)setKeys(result)
    }
    const controller=new AbortController()
    for(const name of ['humanoit-keys-changed','humanoit-companion-changed','focus'])
      window.addEventListener(name,refresh,{signal:controller.signal})
    refresh()
    return ()=>{version++;controller.abort()}
  },[])
  return keys
}

function Provider({id,name,icon:Icon,keys,allowed,requesting,toggle,settings,children}){
  const disabled=keys?.[id+'Enabled']===false||(id==='tripo'&&keys?.tripoMulti===false)
  const status=keys===undefined?'Checking…':!keys?'Check settings':!keys[id]?'Add API key':
    disabled?'Enable in settings':'Key saved'
  const ready=keys?.[id]&&!disabled
  const label=id==='gemini'?'Allow the assistant to send references to Gemini for paid image generation for this wizard, including after reload':
    'Allow paid Tripo scans for this wizard. Approving the ten views starts a detailed head scan with the paired assistant.'
  return <div className="hw-provider">
    <button type="button" className="hw-provider-link" onClick={()=>settings(id)}
      title={'Open Settings → Integrations → '+name+' to manage your API key'}>
      <Icon size={16}/>
      <span><strong>{name}<em data-ready={!!ready}>{status}<ChevronRight size={12}/></em></strong>
        <small>{children}</small></span>
    </button>
    <button type="button" className="hw-allow" role="switch" aria-checked={allowed}
      aria-label={label} title={label} disabled={!allowed&&(!ready||requesting)}
      onClick={()=>toggle(id,!allowed)}><span/></button>
  </div>
}

function Pairing({assistant,settings}){
  const paired=assistant.paired,ready=paired&&assistant.control&&assistant.capture
  const waiting=assistant.linked&&!paired
  const detail=waiting?'Reconnecting…':!assistant.enabled?'Enable MCP':!paired?'Pair assistant':!ready?'Allow control and captures':'Connected'
  const hint=waiting?'Start the same assistant. If it reports no saved pairing, open settings and choose Renew pairing and copy.':
    'In Settings, enable MCP and copy the one-time pairing instructions to a trusted assistant. Allow control and viewport captures. Allow project files for Tripo scans and saving the project.'
  return <button type="button" className="hw-provider-link hw-pair" onClick={()=>settings('mcp')}
    title={hint}>
    <Link2 size={16}/>
    <span><strong>MCP<em data-ready={ready}>{detail}<ChevronRight size={12}/></em></strong>
      <small>{ready?'Chats and images accessible.':waiting?'Open settings to reconnect or renew.':'Pair to share chats and images.'}</small></span>
  </button>
}

export function Setup({state,act,assistant,handoff,onSettings,notify,allowGeneration,setAllowGeneration}){
  const [,refresh]=useState(0)
  useEffect(()=>{
    const update=()=>refresh(n=>n+1)
    assistant.changes.addEventListener('change',update)
    return ()=>assistant.changes.removeEventListener('change',update)
  },[assistant])
  const pairing=assistant.enabled&&!assistant.linked&&!assistant.paired
  const keys=useKeys()
  const [pending,setPending]=useState(false)
  const manual=useRef(null)
  const request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[state.id])
  async function toggle(id,enabled){
    if(enabled){
      const controller=new AbortController()
      request.current=controller
      setPending(true)
      try{
        const available=await ensureCompanion('wizard',{signal:controller.signal}).catch(()=>false)
        if(controller.signal.aborted)return
        if(!available)return notify('Connect Humanoit Companion to allow generation.')
      }finally{setPending(false)}
    }
    if(id==='gemini')setAllowGeneration(enabled)
    else await act({type:'tripo',enabled}).catch(()=>{}) // act displays failures
  }
  function copied(){
    handoff.copied()
    notify('Instructions copied. Paste them into your trusted local assistant to start or resume the build.')
  }
  async function copy(){
    let text
    try{text=await handoff.text()}catch(error){return notify(error.message)}
    try{
      await navigator.clipboard.writeText(text)
      copied()
    }catch{
      if(!manual.current)return
      const area=manual.current.querySelector('textarea')
      area.value=text
      manual.current.showModal()
      area.select()
    }
  }
  return <section className="hw-setup" aria-label="Wizard integrations">
    <Provider id="gemini" name="Nano Banana" icon={Images} keys={keys} settings={onSettings}
      allowed={allowGeneration} toggle={toggle} requesting={pending}>
      Paid previews · Saved for this wizard
    </Provider>
    <Provider id="tripo" name="Tripo" icon={Box} keys={keys} settings={onSettings}
      allowed={state.tripo} toggle={toggle} requesting={pending}>
      Detailed head scan on approval · Paid
    </Provider>
    <Pairing assistant={assistant} settings={onSettings}/>
    <button type="button" className="hw-copy" onClick={copy} aria-label="Copy LLM instructions"
      aria-describedby={pairing?'hw-pair-code':undefined}
      data-next={state.started&&!state.instructionsCopied&&state.nodes.ideation.status==='ready'}
      title={pairing?'Includes your one-time pairing code. Paste only into a trusted local assistant.':
        'Share this wizard’s chats and images with your trusted local assistant.'}>
      <Copy size={14}/><span>Copy LLM instructions
        {pairing&&<small id="hw-pair-code">Includes one-time MCP code</small>}</span>
    </button>
    <dialog key={state.id} ref={manual} className="hw-copy-manual" aria-label="Copy LLM instructions"
      onClose={e=>{e.currentTarget.querySelector('textarea').value=''}}>
      <h3>Copy the selected text into your trusted local assistant.</h3>
      <textarea readOnly aria-label="LLM instructions" onCopy={e=>{
        const area=e.currentTarget
        if(area.value&&area.selectionStart===0&&area.selectionEnd===area.value.length)copied()
      }}/>
      <button type="button" className="hw-copy" onClick={()=>manual.current.close()}>Done</button>
    </dialog>
  </section>
}
