# Humanoit 简体中文界面

界面默认是英文。在**设置 → 常规 → 编辑器**里选择语言，切换不会重新加载项目，浏览器会记住选择。

## 本地运行

在包含此改动的源码目录中，使用 Node.js 22.12 或更高版本运行以下命令。

```sh
npm ci
npm start
```

用桌面版 Chrome 或 Edge 打开[简体中文编辑器](http://localhost:5848/editor?lang=zh-CN)。启动命令会同时运行编辑器与 Humanoit Companion。若已有本地助手运行，改用 `npm run dev` 单独启动编辑器。点击**连接**，核对弹窗中的地址，确认是自己启动的编辑器后再点击 **Allow connection**。查看[角色资源及使用条款](packages.md)，按需下载。项目文件和本地资源由你保管。

## 快速试用

1. 在**身体 → 参数**里搜索“身高”或“Height”，点击数值输入目标。固定身高后可继续调整其他尺寸。
2. 在**面部 → 表情**里尝试微笑。按 **F** 让全身适应视口。
3. 在**设置 → 常规 → 编辑器**中选择测量单位。导出前先保存可编辑项目。

当前翻译覆盖常用面板、操作提示、设置与导出选项。独立的 Companion 授权页、部分专业工具、第三方说明和错误消息仍会显示英文。请以原始许可文本为准。

## 贡献翻译

界面词条位于 [zh-CN.json](../src/app/i18n/zh-CN.json)，含数值的动态文案由 [zh-CN.js](../src/app/i18n/zh-CN.js) 里的规则合成，[engine.js](../src/app/i18n/engine.js) 只负责按当前语言合成。新增一种语言：复制 `zh-CN.js` 改译，再在 [locales.js](../src/app/i18n/locales.js) 登记一行，设置里的语言列表会自动多出这一项。新增面向用户的文本时，保留程序标识、快捷键、单位和文件扩展名。可在显示项目名等原始内容的元素上设置 `translate="no"`。

运行 `npm run test:public` 检查词条。安装桌面版 Chrome 后，可运行 `npm run build:web` 和 `node scripts/qa/editor-locale.mjs` 检查语言切换、偏好保存和动态控件。
