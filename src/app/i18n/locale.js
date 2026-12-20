import zh from './zh-CN.json' with {type:'json'}

export function localeFor(saved,languages=[]){
  if(saved==='zh-CN'||saved==='en')return saved
  return /^zh(?:$|-(?:Hans|CN|SG)(?:-|$))/i.test(languages[0]||'')?'zh-CN':'en'
}

const prefixes={
  'joint ':'关节 · ','Pin ':'固定','Release ':'取消固定','Reset ':'重置',
  'Increase ':'增加','Decrease ':'减少','Add ':'添加','Hide ':'隐藏','Show ':'显示',
  'Edit ':'编辑','Remove ':'移除','Select ':'选择','Save ':'保存','Focus ':'聚焦',
  'Mirror ':'镜像','Clear ':'清除','Left ':'左侧','Right ':'右侧'
}
const qualifiers=['Proportions','Brows','Brow muscles','Eye shape','Nose','Cheeks','Mouth','Jaw and chin','Ears']
const templates=[
  [/^Mode (\d+)$/, '模式 $1'],
  [/^Export (.+)$/, '导出 $1'],
  [/^Save changes to “(.+)” before continuing\?$/, '继续之前是否保存对“$1”的更改？'],
  [/^Peak stretch　(.+)$/, '最大拉伸　$1'],
  [/^Contact　(.+)$/, '接触　$1'],
  [/^Sole samples (.+) · Finger contacts (\d+)$/, '足底采样 $1 · 手指接触点 $2'],
  [/^(\d+) pinned$/, '$1 项已固定'],
  [/^Preset (\d+)$/, '预设 $1'],
  [/^Frame (\d+) \/ (\d+)$/, '第 $1 帧，共 $2 帧'],
  [/^With sculpt ([-.\d]+ .+)$/, '雕刻后 $1'],
  [/^([.\d]+) MB installer \+ up to (\d+) MB of editor files after approval$/, '安装程序 $1 MB，授权后最多再下载 $2 MB 编辑器文件'],
  [/^([.\d]+) MB installer · keeps existing packages$/, '安装程序 $1 MB，保留现有资源包']
]

// Only compose known UI labels. Unknown terms, model IDs and file names stay intact.
export function chinese(text){
  if(typeof text!=='string'||!/[a-zA-Z]/.test(text))return text
  const key=text.trim()
  if(!key||key.length>600)return text
  const result=translate(key)
  return result===key?text:text.replace(key,()=>result)
}
function translate(key){
  if(Object.hasOwn(zh,key))return zh[key]
  // Already localized text (a rendered value, a typed project name) must survive untouched.
  if(/\p{Script=Han}/u.test(key))return key
  for(const [pattern,replacement] of templates)if(pattern.test(key))return key.replace(pattern,replacement)
  if(key.includes(' · '))return key.split(' · ').map(translate).join(' · ')
  const hotkey=key.match(/^(.+) (\([^()]+\))$/)
  if(hotkey)return translate(hotkey[1])+' '+hotkey[2]
  const reset=key.match(/^Restore (.+) to starting point$/)
  if(reset&&Object.hasOwn(zh,reset[1]))return '将'+zh[reset[1]]+'恢复到初始状态'
  for(const [suffix,end] of [[' to starting point','至初始状态'],[' group','组'],[' tools','工具'],[' value','数值']]){
    if(key.endsWith(suffix)){
      const base=key.slice(0,-suffix.length)
      const label=translate(base)
      if(label!==base)return label+end
    }
  }
  for(const [prefix,start] of Object.entries(prefixes)){
    if(key.startsWith(prefix)){
      const base=key.slice(prefix.length)
      const label=translate(base)
      if(label!==base)return start+label
    }
  }
  for(const group of qualifiers){
    if(!key.startsWith(group+' '))continue
    const field=key.slice(group.length+1)
    if(Object.hasOwn(zh,field))return zh[group]+' · '+zh[field]
  }
  return key
}
