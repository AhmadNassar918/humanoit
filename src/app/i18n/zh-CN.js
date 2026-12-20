import catalog from './zh-CN.json' with {type:'json'}

// Simplified Chinese. Another language is a file like this one: a catalog of
// whole phrases plus the rules that compose the dynamic ones.
export default {
  id:'zh-CN',
  label:'简体中文',
  catalog,
  rules:{
    // Text that already contains Han characters is a rendered value or a name.
    guard:/\p{Script=Han}/u,
    joiner:' · ',
    prefixes:{
      'joint ':'关节 · ','Pin ':'固定','Release ':'取消固定','Reset ':'重置',
      'Increase ':'增加','Decrease ':'减少','Add ':'添加','Hide ':'隐藏','Show ':'显示',
      'Edit ':'编辑','Remove ':'移除','Select ':'选择','Save ':'保存','Focus ':'聚焦',
      'Mirror ':'镜像','Clear ':'清除','Left ':'左侧','Right ':'右侧'
    },
    suffixes:{' to starting point':'至初始状态',' group':'组',' tools':'工具',' value':'数值'},
    qualifiers:['Proportions','Brows','Brow muscles','Eye shape','Nose','Cheeks','Mouth','Jaw and chin','Ears'],
    restore:{pattern:/^Restore (.+) to starting point$/,render:label=>'将'+label+'恢复到初始状态'},
    templates:[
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
  }
}
