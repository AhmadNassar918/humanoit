import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chinese,localeFor} from '../../src/app/i18n/locale.js'
import labels from '../../src/app/i18n/zh-CN.json' with {type:'json'}

test('explicit editor language takes precedence over browser preferences',()=>{
  for(const lang of ['zh','zh-Hans','zh-Hans-CN','zh-CN','zh-SG']){
    assert.equal(localeFor(null,[lang]),'zh-CN')
    assert.equal(localeFor('en',[lang]),'en')
  }
  assert.equal(localeFor('zh-CN',['en-US']),'zh-CN')
  assert.equal(localeFor('unsupported',['zh-TW']),'en')
  assert.equal(localeFor(null,['en-US','zh-CN']),'en')
  assert.equal(localeFor(null),'en')
})

test('navigation and translated phrases preserve values, units and shortcuts',()=>{
  for(const tab of ['Presets','Body','Face','Eyes','Hair','Hands','Feet','Style','Clothing','Pose','Dynamics','Animation']){
    assert.match(chinese(tab),/\p{Script=Han}/u)
  }
  assert.equal(chinese('  Height '),'  身高 ')
  assert.equal(chinese('Save project (⌘S)'),'保存项目 (⌘S)')
  assert.equal(chinese('Pin Upper Torso group'),'固定上躯干组')
  assert.equal(chinese('Frame 3 / 25'),'第 3 帧，共 25 帧')
  assert.equal(chinese('With sculpt 168.49 cm'),'雕刻后 168.49 cm')
  assert.equal(chinese('Export Body · Test'),'导出 Body · Test')
})

test('unknown phrases and translated text survive repeated rendering',()=>{
  for(const text of ['Example.model.glb','https://example.org/Body','pose_01','constructor','__proto__','Body.humanoit','123.4 cm','#ABCDEF','']){
    assert.equal(chinese(text),text)
  }
  for(const [key,value] of Object.entries(labels)){
    assert.ok(value.trim(),key)
    assert.equal(chinese(key),value)
    assert.equal(chinese(value),value)
  }
})
