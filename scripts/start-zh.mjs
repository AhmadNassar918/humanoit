// Local start for the Simplified Chinese distribution. Both listeners share
// this process, so Ctrl+C stops only the services started by this command.
import {once} from 'node:events'
import {companionServer} from '../companion/main.mjs'
import {startEditor} from './start-editor.mjs'

process.env.HUMANOIT_EDITOR_ORIGIN=''
const companion=companionServer()
try{
  companion.listen(5868,'127.0.0.1')
  await once(companion,'listening')
  console.log('本地助手已启动，正在构建中文版编辑器…')
  await startEditor(process.argv.slice(2))
  console.log('请在 Chrome 或 Edge 中打开上方地址。按 Ctrl+C 停止运行。')
}catch(error){
  companion.close()
  if(error.code==='EADDRINUSE'){
    console.error('本地助手端口 5868 已被占用。若已启动 Humanoit Companion，请使用 npm run dev 单独启动编辑器。')
  }else console.error(error.message)
  process.exitCode=1
}
