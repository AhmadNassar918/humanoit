// Run after npm run build:web. Uses a temporary browser context and no character data.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {webServer} from '../../deploy/web.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true})
const server=webServer()
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:800}})
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.goto(origin)
  await button('新建项目').waitFor()
  await button('浏览模板').click()
  const search=page.getByRole('textbox')
  await search.fill('Body')
  await button('Switch to English').click()
  await button('New Project').waitFor()
  assert.equal(await search.inputValue(),'Body')
  await page.reload()
  await button('New Project').waitFor()
  await button('切换到简体中文').click()
  await button('新建项目').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN')
  // Verify the same rendering path for mounted, updated and protected content.
  await page.evaluate(()=>{
    const probe=document.createElement('div')
    probe.id='locale-probe'
    probe.innerHTML='<span>Height</span><code>Body</code><span translate="no">Face</span><select><option value="Body">Body</option></select>'
    document.body.append(probe)
  })
  const probe=page.locator('#locale-probe')
  const label=probe.locator('span').first()
  assert.equal(await label.textContent(),'身高')
  assert.equal(await probe.locator('code').textContent(),'Body')
  assert.equal(await probe.locator('span').last().textContent(),'Face')
  assert.equal(await probe.locator('select').inputValue(),'Body')
  assert.equal(await probe.locator('option').textContent(),'身体')
  await label.evaluate(node=>node.textContent='Frame 3 / 25')
  assert.equal(await label.textContent(),'第 3 帧，共 25 帧')
  await button('Switch to English').click()
  assert.equal(await label.textContent(),'Frame 3 / 25')
  assert.equal(await probe.locator('option').textContent(),'Body')
  assert.deepEqual(errors,[])
  console.log('Editor locale checks passed')
}finally{
  await browser.close()
  server.close()
}
