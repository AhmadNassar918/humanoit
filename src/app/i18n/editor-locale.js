import {translate,useLocale} from './engine.js'
import {base,findLocale,loadLocale,preferredLocale} from './locales.js'
import './locale.css'

export function sourceText(element){
  const text=element.firstChild
  const entry=text&&translations.get(text)?.get('text')
  return entry&&text.data===entry.rendered?entry.source:element.textContent
}

const preference='humanoit.editor.language'
const attributes=['title','placeholder','aria-label','alt']
const skip='script,style,code,pre,textarea,svg,canvas,[contenteditable],[translate=no],.pg-project-tab-name,.pg-project-option,.pg-welcome-project-copy,.pg-welcome-project-icon'
const translations=new WeakMap()
let language=base,observer,pending=0

// Retain the original string per node, including when a live status is replaced.
// Values, event handlers, shortcut keys and project state are never rebound.
function localize(node,key,raw,set){
  const saved=translations.get(node)
  const last=saved?.get(key)
  // A node still showing an earlier translation is rendered again from its source.
  const source=last&&raw===last.rendered?last.source:raw
  const rendered=source?(language===base?source:translate(source)):''
  if(rendered===raw||!rendered){
    // Never write an identical value: the observer would fire again and loop.
    // Keep the mapping while the node still shows a translation of its source.
    if(last&&raw!==last.rendered)saved.delete(key)
    return
  }
  const record=saved||new Map()
  record.set(key,{source,rendered})
  translations.set(node,record)
  set(rendered)
}
function attribute(el,name){
  // Legacy controls also use these labels as selectors.
  const raw=el.getAttribute(name)
  if(name==='aria-label'&&['Eyes tools','Seam break length percent'].includes(raw))return
  localize(el,name,raw,value=>el.setAttribute(name,value))
}
function walk(node){
  if(node.nodeType===3){
    localize(node,'text',node.data,value=>{node.data=value})
    return
  }
  if(node.nodeType!==1||node.matches(skip))return
  if(node.matches('option:not([value])'))return
  for(const name of attributes)if(node.hasAttribute(name))attribute(node,name)
  for(let child=node.firstChild;child;child=child.nextSibling)walk(child)
}
function update(records){
  for(const record of records){
    const el=record.target.nodeType===3?record.target.parentElement:record.target
    if(!el?.isConnected||el.closest(skip)||el.matches('option:not([value])'))continue
    if(record.type==='attributes')attribute(el,record.attributeName)
    else if(record.type==='characterData')walk(record.target)
    else for(const node of record.addedNodes)if(node.isConnected)walk(node)
  }
}
async function apply(id){
  // A slower language file must not overwrite a newer choice.
  const token=++pending
  const definition=await loadLocale(id)
  if(token!==pending)return
  observer?.disconnect()
  useLocale(definition)
  language=definition.id
  document.documentElement.lang=definition.id
  walk(document.body)
  if(language!==base){
    observer??=new MutationObserver(update)
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attributes})
  }
}
export async function initLocale(){
  let saved
  try{saved=localStorage.getItem(preference)}catch{}
  const requested=new URLSearchParams(location.search).get('lang')
  await apply(preferredLocale(requested,saved))
}
export function currentLanguage(){return language}
export async function setLanguage(next){
  if(!findLocale(next)||next===language)return
  await apply(next)
  try{localStorage.setItem(preference,language)}catch{}
  // A saved choice must win over a stale ?lang= link on the next reload.
  const url=new URL(location.href)
  if(url.searchParams.has('lang')){
    url.searchParams.delete('lang')
    history.replaceState(history.state,'',url)
  }
}
