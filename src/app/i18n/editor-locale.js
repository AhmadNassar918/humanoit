import {chinese,localeFor} from './locale.js'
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
let language='en',observer

// Retain the original string per node, including when a live status is replaced.
// Values, event handlers, shortcut keys and project state are never rebound.
function localize(node,key,raw,set){
  const saved=translations.get(node)
  const last=saved?.get(key)
  if(last&&raw===last.rendered){
    if(language==='en'){set(last.source);saved.delete(key)}
    return
  }
  if(last)saved.delete(key)
  if(!raw||language==='en')return
  const rendered=chinese(raw)
  if(rendered===raw)return
  const record=saved||new Map()
  record.set(key,{source:raw,rendered})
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
function apply(next){
  observer?.disconnect()
  language=next
  document.documentElement.lang=next
  for(const button of document.querySelectorAll('.editor-language'))paint(button)
  if(next!=='en'||observer)walk(document.body)
  if(language==='zh-CN'){
    observer??=new MutationObserver(update)
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attributes})
  }
}
export function initLocale(){
  let saved
  try{saved=localStorage.getItem(preference)}catch{}
  const requested=new URLSearchParams(location.search).get('lang')
  apply(localeFor(['en','zh-CN'].includes(requested)?requested:saved,navigator.languages))
}
function paint(button){
  const zh=language==='zh-CN'
  button.textContent=zh?'EN':'中文'
  button.lang=zh?'en':'zh-CN'
  button.title=zh?'Switch to English':'切换到简体中文'
  button.setAttribute('aria-label',button.title)
}
export function languageButton(){
  const element=document.createElement('button')
  element.className='editor-language'
  element.type='button'
  element.translate=false
  paint(element)
  element.onclick=()=>{
    apply(language==='zh-CN'?'en':'zh-CN')
    try{localStorage.setItem(preference,language)}catch{}
    const url=new URL(location.href)
    if(url.searchParams.has('lang')){
      url.searchParams.delete('lang')
      history.replaceState(history.state,'',url)
    }
  }
  return element
}
