// Full DOM + attribute scan for untranslated strings
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'

const CAT=JSON.parse(readFileSync('src/app/i18n/zh-CN.json','utf8'))

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:800}})
  page.setDefaultTimeout(15000)
  await page.goto('http://127.0.0.1:5848/editor?lang=zh-CN')
  await page.waitForFunction(()=>document.documentElement.lang==='zh-CN')

  // 1. Text nodes
  const allText=await page.evaluate(()=>{
    const skipSel='script,style,code,pre,textarea,svg,canvas,[contenteditable],[translate=no],.pg-project-tab-name,.pg-project-option,.pg-welcome-project-copy,.pg-welcome-project-icon,.pg-brand-name span'
    const out=[]
    function walk(node){
      if(node.nodeType===3){
        const t=node.data.trim()
        if(t.length>=2&&t.length<=60) out.push(t)
        return
      }
      if(node.nodeType!==1)return
      if(node.matches(skipSel))return
      for(let c=node.firstChild;c;c=c.nextSibling)walk(c)
    }
    walk(document.body)
    return [...new Set(out)].sort()
  })

  const textFiltered=allText.filter(t=>{
    if(t in CAT)return false
    if(t===t.toUpperCase())return false
    if(/^https?:/.test(t))return false
    if(/^[\u4e00-\u9fff\s\d]+$/.test(t))return false
    return true
  })

  console.log('=== Untranslated text nodes:',textFiltered.length)
  for(const s of textFiltered)console.log(s)

  // 2. Attributes
  const attrPairs=await page.evaluate(()=>{
    const skipSel='script,style,code,pre,textarea,svg,canvas,[contenteditable],[translate=no]'
    const out=[]
    document.querySelectorAll('*').forEach(el=>{
      if(el.matches(skipSel))return
      for(const a of ['title','placeholder','aria-label','alt']){
        const v=el.getAttribute(a)
        if(v&&v.trim().length>=2) out.push(`${a}="${v}"`)
      }
    })
    return [...new Set(out)].sort()
  })
  const attrFiltered=attrPairs.filter(t=>{
    const val=t.match(/="([^"]+)"/)?.[1]||''
    if(val in CAT)return false
    if(val===val.toUpperCase())return false
    if(/^https?:/.test(val))return false
    return true
  })
  console.log('\n=== Untranslated attributes:',attrFiltered.length)
  for(const s of attrFiltered)console.log(s)

  console.log('\n=== Summary ===')
  console.log('Text nodes missing:',textFiltered.length)
  console.log('Attributes missing:',attrFiltered.length)
}finally{
  await browser.close()
}
