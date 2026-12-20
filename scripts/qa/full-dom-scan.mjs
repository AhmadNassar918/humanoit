// Full DOM text scan: collect all text nodes, filter against catalog in Node
import {chromium} from 'playwright-core'
import {webServer} from '../../deploy/web.mjs'
import {readFileSync,writeFileSync} from 'node:fs'

const CAT=JSON.parse(readFileSync('src/app/i18n/zh-CN.json','utf8'))

const browser=await chromium.launch({channel:'chrome',headless:true})
const server=webServer()
try{
  server.listen(0,'127.0.0.1')
  await new Promise(r=>server.once('listening',r))
  const origin='http://127.0.0.1:'+server.address().port
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:800}})
  page.setDefaultTimeout(10000)
  await page.goto(origin+'/?lang=zh-CN')
  await page.waitForFunction(()=>document.documentElement.lang==='zh-CN')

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
      if(node.closest('[data-no-translate]'))return
      for(let c=node.firstChild;c;c=c.nextSibling)walk(c)
    }
    walk(document.body)
    return [...new Set(out)].sort()
  })

  // Filter in Node
  const filtered=allText.filter(t=>{
    if(t in CAT)return false
    if(t===t.toUpperCase())return false
    if(/^https?:/.test(t))return false
    if(/^[\u4e00-\u9fff\s\d]+$/.test(t))return false
    return true
  })
  console.log('Untranslated UI strings in live DOM:',filtered.length)
  for(const s of filtered)console.log(s)
  writeFileSync('missing-ui.txt',filtered.join('\n'),'utf8')
  console.log('\n--- saved to missing-ui.txt ---')
}finally{
  await browser.close()
  server.close()
}
